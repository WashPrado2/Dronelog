// Impressão / PDF: abre uma página limpa (fundo branco) e chama a impressão do navegador.
// No celular, "Imprimir" permite "Salvar como PDF" e compartilhar.
import { addDias, fmtBRL, fmtCompetencia, fmtData } from './utils.js'
import { categoriaLabel, formaLabel } from './constants.js'

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const ESTILO = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #14201f; margin: 0; padding: 28px; font-size: 13px; line-height: 1.45; }
  h1 { font-size: 20px; margin: 0; }
  h2 { font-size: 14px; margin: 22px 0 8px; text-transform: uppercase; letter-spacing: .06em; color: #4a5a58; }
  .topo { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #14201f; padding-bottom: 12px; margin-bottom: 16px; }
  .sub { color: #5b6b69; font-size: 12px; }
  .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #dfe5e4; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #5b6b69; }
  td.v, th.v { text-align: right; }
  .tot td { font-weight: 700; border-top: 2px solid #14201f; border-bottom: none; }
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .card { border: 1px solid #dfe5e4; border-radius: 8px; padding: 10px 12px; }
  .card b { display: block; font-size: 16px; margin-top: 2px; }
  .pos { color: #0b7a55; } .neg { color: #b3261e; }
  .recibo { max-width: 560px; margin: 0 auto; border: 1px solid #c9d3d1; border-radius: 10px; padding: 24px; }
  .valor { font-size: 28px; font-weight: 800; margin: 14px 0; }
  .linha { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid #eef2f1; }
  .linha span:first-child { color: #5b6b69; }
  .assin { margin-top: 48px; text-align: center; color: #5b6b69; font-size: 12px; }
  .assin div { border-top: 1px solid #14201f; width: 260px; margin: 0 auto 4px; }
  .rodape { margin-top: 24px; color: #8a9896; font-size: 11px; text-align: center; }
  @page { margin: 14mm; }
  @media print { body { padding: 0; } }
`

/** Abre a janela de impressão com o conteúdo. Devolve false se o navegador bloqueou. */
export function imprimirDocumento(titulo, corpo) {
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titulo)}</title><style>${ESTILO}</style></head><body>${corpo}<script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>`)
  w.document.close()
  return true
}

function cabecalhoArena(config, direita = '') {
  const info = [config.documento && `CNPJ/CPF ${config.documento}`, config.endereco, config.telefoneArena].filter(Boolean).map(esc).join(' · ')
  return `<div class="topo"><div><h1>${esc(config.nomeArena)}</h1>${info ? `<div class="sub">${info}</div>` : ''}</div><div style="text-align:right">${direita}</div></div>`
}

export function htmlRecibo(config, l, pagador) {
  const linha = (k, v) => `<div class="linha"><span>${esc(k)}</span><span><b>${esc(v)}</b></span></div>`
  const ref = l.ref?.tipo === 'mensalidade' ? 'Mensalidade' : l.descricao || categoriaLabel(l.categoria)
  return `<div class="recibo">
    ${cabecalhoArena(config, `<div class="sub">Recibo</div><div class="num" style="font-size:18px;font-weight:800">Nº ${String(l.recibo || '—').padStart(5, '0')}</div>`)}
    <div class="valor num">${esc(fmtBRL(l.valor))}</div>
    ${pagador ? linha('Recebido de', pagador) : ''}
    ${linha('Referente a', ref)}
    ${l.ref?.tipo === 'mensalidade' ? linha('Período', `${fmtData(l.ref.de)} a ${fmtData(addDias(l.ref.ate, -1))}`) + linha('Próximo vencimento', fmtData(l.ref.ate)) : ''}
    ${linha('Pago em', fmtData(l.data))}
    ${linha('Forma de pagamento', formaLabel(l.forma))}
    ${l.obs ? linha('Obs.', l.obs) : ''}
    <div class="assin"><div></div>${esc(config.nomeArena)}</div>
  </div>`
}

/** Relatório financeiro do mês para o contador / sócio. */
export function htmlRelatorioMes(config, comp, r, contas, lancamentos) {
  const brl = (v) => esc(fmtBRL(v))
  const tabelaCat = (itens) =>
    itens.length
      ? `<table><thead><tr><th>Tipo</th><th class="v">Valor</th></tr></thead><tbody>${itens.map((c) => `<tr><td>${esc(categoriaLabel(c.id))}</td><td class="v num">${brl(c.total)}</td></tr>`).join('')}</tbody></table>`
      : '<div class="sub">Nada neste mês.</div>'
  const ordenados = [...lancamentos].sort((a, b) => a.data.localeCompare(b.data))
  return `${cabecalhoArena(config, `<div class="sub">Relatório financeiro</div><div style="font-size:16px;font-weight:800">${esc(fmtCompetencia(comp))}</div><div class="sub">Emitido em ${esc(fmtData(new Date().toISOString().slice(0, 10)))}</div>`)}
    <div class="cards">
      <div class="card">Entradas<b class="num pos">${brl(r.entradas)}</b></div>
      <div class="card">Saídas<b class="num neg">${brl(r.saidas)}</b></div>
      <div class="card">Taxas (estimadas)<b class="num">${brl(r.taxas)}</b></div>
      <div class="card">Resultado<b class="num ${r.resultado < 0 ? 'neg' : 'pos'}">${brl(r.resultado)}</b></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div><h2>Entradas por tipo</h2>${tabelaCat(r.porCategoriaEntrada)}</div>
      <div><h2>Saídas por tipo</h2>${tabelaCat(r.porCategoriaSaida)}</div>
    </div>
    ${r.porForma.length ? `<h2>Recebido por forma de pagamento</h2><table><thead><tr><th>Forma</th><th class="v">Bruto</th><th class="v">Taxa</th><th class="v">Líquido</th></tr></thead><tbody>${r.porForma.map((f) => `<tr><td>${esc(formaLabel(f.id))}</td><td class="v num">${brl(f.total)}</td><td class="v num">${f.taxa ? brl(f.taxa) : '—'}</td><td class="v num">${brl(f.total - f.taxa)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${contas.length ? `<h2>Contas do mês</h2><table><thead><tr><th>Conta</th><th>Vencimento</th><th>Situação</th><th class="v">Valor</th></tr></thead><tbody>${contas.map((c) => `<tr><td>${esc(c.conta.descricao || categoriaLabel(c.conta.categoria))}</td><td class="num">${esc(fmtData(c.vencimento))}</td><td>${c.status === 'paga' ? `Paga em ${esc(fmtData(c.pagamento.data))}` : c.status === 'vencida' ? 'Vencida' : 'A pagar'}</td><td class="v num">${brl(c.pagamento?.valor ?? c.conta.valor)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h2>Lançamentos (${ordenados.length})</h2>
    <table><thead><tr><th>Data</th><th>Descrição</th><th>Tipo</th><th>Forma</th><th class="v">Valor</th></tr></thead><tbody>
    ${ordenados.map((l) => `<tr><td class="num">${esc(fmtData(l.data).slice(0, 5))}</td><td>${esc(l.descricao || categoriaLabel(l.categoria))}${l.recibo ? ` <span class="sub">· rec. ${String(l.recibo).padStart(5, '0')}</span>` : ''}</td><td>${esc(categoriaLabel(l.categoria))}</td><td>${esc(formaLabel(l.forma))}</td><td class="v num ${l.tipo === 'saida' ? 'neg' : ''}">${l.tipo === 'saida' ? '−' : ''}${brl(l.valor)}</td></tr>`).join('')}
    <tr class="tot"><td colspan="4">Resultado do mês (já com taxas)</td><td class="v num">${brl(r.resultado)}</td></tr>
    </tbody></table>
    <div class="rodape">Gerado pelo app de gestão da ${esc(config.nomeArena)}</div>`
}
