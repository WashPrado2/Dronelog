// Cobrança: lembretes de vencimento (com Pix) e conferência do extrato do banco.
import { gerarPixCopiaECola } from './pix.js'
import { MODELOS_LEMBRETE } from './constants.js'
import { contasDoMes, indicePagamentos, situacaoAluno, situacaoPagamento } from './domain.js'
import { centavos, competenciaDe, diffDias, fmtBRL, fmtData, hoje, normalizar, primeiroNome } from './utils.js'

export const MODELOS_PADRAO = MODELOS_LEMBRETE

/** Tipo de lembrete adequado à situação do aluno. */
export function tipoLembrete(s) {
  return s.status === 'vencida' ? 'atrasado' : s.status === 'hoje' ? 'hoje' : 'antes'
}

export const TIPOS_LEMBRETE = {
  antes: 'Vai vencer',
  hoje: 'Vence hoje',
  atrasado: 'Atrasada'
}

/** Código Pix (copia e cola) da arena para um valor, ou null se a chave não estiver configurada. */
export function pixDaArena(config, valor, identificador) {
  const pix = config.pix || {}
  if (!pix.chave) return null
  return gerarPixCopiaECola({ chave: pix.chave, nome: pix.nome || config.nomeArena, cidade: pix.cidade || 'BRASIL', valor, txid: identificador })
}

/** Monta a mensagem trocando {nome}, {valor}, {vencimento}, {dias}, {arena} e anexando o Pix. */
export function montarMensagem(config, tipo, aluno, s) {
  const lb = config.lembretes || {}
  const modelo = (lb.modelos && lb.modelos[tipo]) || MODELOS_PADRAO[tipo]
  const valor = s.valorEmAberto > 0 ? s.valorEmAberto : Number(aluno.valorMensalidade) || 0
  let texto = modelo
    .replaceAll('{nome}', primeiroNome(aluno.nome))
    .replaceAll('{valor}', fmtBRL(valor))
    .replaceAll('{vencimento}', fmtData(s.vencimento))
    .replaceAll('{dias}', String(Math.abs(s.dias)))
    .replaceAll('{arena}', config.nomeArena)
  const codigo = lb.incluirPix !== false ? pixDaArena(config, valor, 'MENS' + aluno.id.replace(/[^A-Za-z0-9]/g, '').slice(-10)) : null
  if (codigo) texto += `\n\nPix copia e cola (${fmtBRL(valor)}):\n${codigo}`
  return texto
}

function jaEnviado(aluno, tipo, vencimento) {
  return (aluno.lembretes || []).filter((l) => l.tipo === tipo && l.vencimento === vencimento).sort((a, b) => b.data.localeCompare(a.data))[0] || null
}

/**
 * Lembretes que devem sair hoje:
 *  - "antes": uma vez, quando faltam até X dias para vencer;
 *  - "hoje": no dia do vencimento;
 *  - "atrasado": depois que venceu, repetindo a cada N dias.
 */
export function lembretesDoDia(state, hojeISO = hoje()) {
  const { config } = state
  const repetir = Math.max(1, Number(config.lembretes?.repetirAtrasadoDias) || 3)
  const out = []
  for (const aluno of state.alunos) {
    if (aluno.status !== 'ativo' || !aluno.telefone) continue
    if ((aluno.lembretes || []).some((l) => l.data === hojeISO)) continue
    const s = situacaoAluno(aluno, state.lancamentos, config, hojeISO)
    let tipo = null
    if (s.status === 'breve' && !jaEnviado(aluno, 'antes', s.vencimento)) tipo = 'antes'
    else if (s.status === 'hoje' && !jaEnviado(aluno, 'hoje', s.vencimento)) tipo = 'hoje'
    else if (s.status === 'vencida') {
      const ultimo = jaEnviado(aluno, 'atrasado', s.vencimento)
      if (!ultimo || diffDias(ultimo.data, hojeISO) >= repetir) tipo = 'atrasado'
    }
    if (tipo) out.push({ aluno, s, tipo, mensagem: montarMensagem(config, tipo, aluno, s) })
  }
  const ordem = { atrasado: 0, hoje: 1, antes: 2 }
  return out.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.s.dias - b.s.dias)
}

// ---------------------------------------------------------------------------
// Extrato do banco (OFX): todo banco brasileiro exporta neste formato.
// ---------------------------------------------------------------------------

function tag(bloco, nome) {
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'))
  return m ? m[1].trim() : ''
}

export function lerOFX(texto) {
  const out = []
  const blocos = String(texto || '').match(/<STMTTRN>[\s\S]*?(<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi) || []
  for (const b of blocos) {
    const data = tag(b, 'DTPOSTED').slice(0, 8)
    const valor = Number(tag(b, 'TRNAMT').replace(',', '.'))
    if (!/^\d{8}$/.test(data) || !Number.isFinite(valor) || valor === 0) continue
    const memo = [tag(b, 'NAME'), tag(b, 'MEMO')].filter(Boolean).join(' · ')
    out.push({
      id: tag(b, 'FITID') || `${data}-${valor}-${memo}`.slice(0, 80),
      data: `${data.slice(0, 4)}-${data.slice(4, 6)}-${data.slice(6, 8)}`,
      valor: centavos(valor),
      memo,
      forma: /pix/i.test(memo) ? 'pix' : /ted|doc|transf/i.test(memo) ? 'transferencia' : /deb|d[ée]bito/i.test(memo) ? 'debito' : 'pix'
    })
  }
  return out
}

/** Quantas palavras do nome aparecem na descrição do extrato (ex.: "PIX RECEBIDO MARCOS VINICIUS"). */
function nomeBate(nome, memo) {
  const m = normalizar(memo)
  return normalizar(nome)
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .reduce((n, p) => n + (m.includes(p) ? 1 : 0), 0)
}

/**
 * Para cada movimento do extrato ainda não lançado, sugere o que ele paga:
 * mensalidade (valor do aluno e nome no extrato), aluguel/aula com o mesmo valor em aberto,
 * ou conta a pagar do mês com o mesmo valor.
 */
export function sugerirConciliacao(state, transacoes, hojeISO = hoje()) {
  const jaLancados = new Set(state.lancamentos.map((l) => l.extratoId).filter(Boolean))
  const idx = indicePagamentos(state.lancamentos)
  const alunos = state.alunos
    .filter((a) => a.status === 'ativo')
    .map((a) => ({ a, s: situacaoAluno(a, state.lancamentos, state.config, hojeISO) }))
  const usados = new Set()
  return transacoes
    .filter((t) => !jaLancados.has(t.id))
    .map((t) => {
      const opcoes = []
      if (t.valor > 0) {
        for (const { a, s } of alunos) {
          const meses = [1, 2, 3, 6].find((k) => centavos(a.valorMensalidade * k) === t.valor)
          const nome = nomeBate(a.nome, t.memo)
          if (!meses && nome < 2) continue
          const devendo = ['vencida', 'hoje', 'breve'].includes(s.status)
          opcoes.push({ tipo: 'mensalidade', id: a.id, meses: meses || 1, rotulo: `Mensalidade · ${a.nome}`, pontos: (meses ? 2 : 0) + nome * 2 + (devendo ? 1 : 0) })
        }
        for (const a of state.alugueis) {
          if (a.status === 'cancelado') continue
          const sit = situacaoPagamento(a.valor, idx.get(a.id) || 0)
          if (sit.restante !== t.valor) continue
          opcoes.push({ tipo: 'aluguel', id: a.id, rotulo: `Aluguel · ${a.cliente || 'quadra'} (${fmtData(a.data).slice(0, 5)})`, pontos: 2 + nomeBate(a.cliente || '', t.memo) * 2 })
        }
        for (const e of state.extras) {
          if (e.status === 'cancelada') continue
          const sit = situacaoPagamento(e.valor, idx.get(e.id) || 0)
          if (sit.restante !== t.valor) continue
          opcoes.push({ tipo: 'extra', id: e.id, rotulo: `Aula avulsa · ${e.nome}`, pontos: 2 + nomeBate(e.nome, t.memo) * 2 })
        }
      } else {
        const comp = competenciaDe(t.data)
        for (const c of contasDoMes(state, comp, hojeISO)) {
          if (c.status === 'paga') continue
          const igual = centavos(c.conta.valor) === -t.valor
          const nome = nomeBate(c.conta.descricao, t.memo)
          if (!igual && !nome) continue
          opcoes.push({ tipo: 'conta', id: c.conta.id, competencia: comp, rotulo: `Conta · ${c.conta.descricao}`, pontos: (igual ? 2 : 0) + nome * 2 })
        }
      }
      opcoes.sort((a, b) => b.pontos - a.pontos)
      // não sugere a mesma coisa para dois movimentos
      const sugestao = opcoes.find((o) => o.pontos >= 2 && !usados.has(o.tipo + o.id)) || null
      if (sugestao) usados.add(sugestao.tipo + sugestao.id)
      return { t, opcoes, sugestao }
    })
}
