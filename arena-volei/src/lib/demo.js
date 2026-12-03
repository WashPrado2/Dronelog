// Dados de exemplo, montados em volta da data de hoje, para conhecer o app.
import { DEFAULT_CONFIG } from './constants.js'
import { aplicarPresenca, descricaoAluguel, descricaoExtra, descricaoMensalidade, estadoInicial, precoSugeridoAluguel, proximasDatasDaTurma } from './domain.js'
import { addDias, addMeses, competenciaAtual, diaDaSemana, hoje, newId, vencimentoNaCompetencia } from './utils.js'

const FORMAS = ['pix', 'pix', 'pix', 'credito', 'pix', 'debito', 'dinheiro', 'pix', 'credito', 'pix']

export function dadosDeExemplo() {
  const h = hoje()
  const comp = competenciaAtual()
  let s = estadoInicial()
  s.config = structuredClone(DEFAULT_CONFIG)
  s.config.nomeArena = 'Arena Pé na Areia'
  s.config.taxas = { credito: 3.2, debito: 1.4, pix: 0 }
  s.config.pix = { chave: 'pix@arenapenaareia.com.br', nome: 'Arena Pe na Areia', cidade: 'Sao Paulo' }
  s.professores = [
    { id: 'p1', nome: 'Prof. Carla', telefone: '11977001100', modo: 'aula', valorAula: 60, valorHora: 0, fixoMensal: 0, chavePix: 'carla@email.com' },
    { id: 'p2', nome: 'Prof. Rafael', telefone: '11977002200', modo: 'hora', valorAula: 0, valorHora: 70, fixoMensal: 200, chavePix: '11977002200' },
    { id: 'p3', nome: 'Prof. Bia', telefone: '11977003300', modo: 'aula', valorAula: 50, valorHora: 0, fixoMensal: 0, chavePix: '' }
  ]
  const ciclo = s.config.mensalidade.cicloDias

  const turmas = [
    { id: 't1', nome: 'Iniciante manhã', nivel: 'iniciante', professor: 'Prof. Carla', quadraId: 'q1', dias: [2, 4], hora: '07:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't2', nome: 'Intermediário noite', nivel: 'intermediario', professor: 'Prof. Rafael', quadraId: 'q1', dias: [1, 3], hora: '19:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't3', nome: 'Iniciante noite', nivel: 'iniciante', professor: 'Prof. Carla', quadraId: 'q2', dias: [2, 4], hora: '19:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't4', nome: 'Avançado', nivel: 'avancado', professor: 'Prof. Rafael', quadraId: 'q2', dias: [1, 3, 5], hora: '20:00', duracao: 90, capacidade: 10, ativa: true },
    { id: 't5', nome: 'Kids', nivel: 'kids', professor: 'Prof. Bia', quadraId: 'q3', dias: [6], hora: '09:00', duracao: 60, capacidade: 14, ativa: true }
  ]
  s.turmas = turmas

  // [nome, turma, dias até o próximo vencimento (negativo = vencida)]
  const nomes = [
    ['Ana Beatriz Lima', 't1', 12], ['Bruno Costa', 't2', -6], ['Camila Rocha', 't3', 0], ['Diego Martins', 't4', 3], ['Eduarda Alves', 't3', 21],
    ['Felipe Souza', 't2', 8], ['Gabriela Nunes', 't1', -2], ['Henrique Dias', 't4', 1], ['Isabela Freitas', 't3', 17], ['João Pedro Ramos', 't2', 26],
    ['Larissa Teixeira', 't1', 5], ['Marcos Vinícius', 't4', -11], ['Natália Pires', 't3', 14], ['Otávio Barros', 't2', 0], ['Paula Mendes', 't1', 23],
    ['Rafaela Gomes', 't5', 9], ['Samuel Castro', 't5', 4], ['Tiago Moreira', 't4', 19]
  ]
  const valorPorDias = { 1: 180, 2: 280, 3: 360 }
  const lanc = []
  const entrada = (dados) => lanc.push({ id: newId(), tipo: 'entrada', ref: null, criadoEm: new Date().toISOString(), ...dados })
  const saida = (dados) => lanc.push({ id: newId(), tipo: 'saida', ref: null, criadoEm: new Date().toISOString(), ...dados })

  s.alunos = nomes.map(([nome, turmaId, diasVenc], i) => {
    const turma = turmas.find((t) => t.id === turmaId)
    const n = turma.dias.length
    const aluno = {
      id: `a${i + 1}`,
      nome,
      telefone: `1199${String(1000000 + i * 7919).slice(0, 7)}`,
      nascimento: i % 5 === 0 ? `${1988 + i}-${comp.slice(5, 7)}-${String(3 + i).padStart(2, '0')}` : i % 4 === 0 ? `199${i % 10}-0${(i % 9) + 1}-1${i % 9}` : '',
      planoId: `p${n}`,
      turmaIds: [turmaId],
      valorMensalidade: i === 4 ? valorPorDias[n] - 30 : valorPorDias[n],
      dataInicio: null,
      status: 'ativo',
      obs: i === 4 ? 'Desconto de irmã' : '',
      criadoEm: new Date().toISOString()
    }
    // gera os pagamentos de trás para frente até chegar no vencimento escolhido
    const ciclosPagos = 3 + (i % 3)
    let fim = addDias(h, diasVenc)
    for (let c = 0; c < ciclosPagos; c++) {
      const de = addDias(fim, -ciclo)
      const pagoEm = addDias(de, -((i + c) % 3))
      if (pagoEm <= h) {
        entrada({
          categoria: 'mensalidade',
          valor: aluno.valorMensalidade,
          forma: FORMAS[(i + c) % FORMAS.length],
          data: pagoEm,
          descricao: descricaoMensalidade(aluno, de, fim),
          ref: { tipo: 'mensalidade', alunoId: aluno.id, de, ate: fim, meses: 1 }
        })
      }
      fim = de
    }
    aluno.dataInicio = fim
    return aluno
  })
  // ficha completa de alguns alunos
  Object.assign(s.alunos[0], { cpf: '529.982.247-25', email: 'aluno1@exemplo.com', emergenciaNome: 'Mãe (Sônia)', emergenciaTel: '11987650001' })
  Object.assign(s.alunos[2], { email: 'aluno3@exemplo.com', emergenciaNome: 'Esposo', emergenciaTel: '11987650003', saude: 'Tendinite no ombro direito: evitar saque viagem.' })
  Object.assign(s.alunos[6], { saude: 'Asma leve, usa bombinha (fica na mochila).' })
  // um aluno com a matrícula trancada (viagem), volta prevista em 10 dias
  const tr = s.alunos[s.alunos.length - 1]
  tr.status = 'trancado'
  tr.trancamento = { desde: addDias(h, -12), ate: addDias(h, 10), motivo: 'Viagem', dias: 9 }
  s.alunos[1].ultimoLembrete = addDias(h, -2)
  s.alunos[1].lembretes = [{ data: addDias(h, -2), tipo: 'atrasado', vencimento: addDias(h, -6) }]
  s.alunos.push({ id: 'a99', nome: 'Vitor Hugo', telefone: '11988887777', planoId: 'p1', turmaIds: [], valorMensalidade: 180, dataInicio: addDias(h, -200), pagoAte: addDias(h, -80), status: 'inativo', inativadoEm: addDias(h, -80), obs: 'Mudou de cidade' })
  s.alunos.push({ id: 'a98', nome: 'Wesley Prado', telefone: '11988886666', planoId: 'p2', turmaIds: [], valorMensalidade: 280, dataInicio: addDias(h, -150), pagoAte: addDias(h, -20), status: 'inativo', inativadoEm: addDias(h, -1), obs: 'Parou por lesão' })

  // Aluguéis de quadra (registro financeiro): fins de semana dos últimos meses e o próximo
  const clientes = [
    ['Galera do Futevôlei', '11977776666'], ['Turma da Empresa X', '11966665555'], ['Lucas e amigos', '11955554444'],
    ['Fernanda Lopes', '11944443333'], ['Grupo Domingo Cedo', '11933332222'], ['Ricardo Alves', '11922221111'], ['Beatriz Antunes', '11981112222']
  ]
  let c = 0
  for (let i = -140; i <= 6; i++) {
    const data = addDias(h, i)
    const dow = diaDaSemana(data)
    const horarios = dow === 6 ? ['08:00', '10:00', '14:00', '16:00', '18:00'] : dow === 0 ? ['08:00', '09:00', '15:00', '17:00'] : dow === 3 ? ['21:30'] : []
    horarios.forEach((hora, j) => {
      const quadraId = ['q1', 'q2', 'q3', 'q4'][(((j + i) % 4) + 4) % 4]
      const duracao = j % 3 === 0 ? 120 : 60
      const [cliente, telefone] = clientes[c++ % clientes.length]
      const a = { id: newId(), quadraId, data, hora, duracao, cliente, telefone, valor: precoSugeridoAluguel(s.config, quadraId, data, duracao), status: 'ativo', obs: '', criadoEm: new Date().toISOString() }
      s.alugueis.push(a)
      if (data <= h) {
        if (i > -5 && j === 1) entrada({ categoria: 'aluguel', valor: Math.round(a.valor / 2), forma: 'pix', data, descricao: descricaoAluguel(a, s.config) + ' (sinal)', ref: { tipo: 'aluguel', id: a.id } })
        else entrada({ categoria: 'aluguel', valor: a.valor, forma: FORMAS[c % FORMAS.length], data, descricao: descricaoAluguel(a, s.config), ref: { tipo: 'aluguel', id: a.id } })
      } else if (j % 2 === 0) {
        entrada({ categoria: 'aluguel', valor: Math.round(a.valor / 2), forma: 'pix', data: addDias(h, -1), descricao: descricaoAluguel(a, s.config) + ' (sinal)', ref: { tipo: 'aluguel', id: a.id } })
      }
    })
  }

  // Aulas experimentais e avulsas
  const prox = (tid, n) => proximasDatasDaTurma(turmas.find((t) => t.id === tid), addDias(h, n), 1)[0]
  const passada = (tid) => proximasDatasDaTurma(turmas.find((t) => t.id === tid), addDias(h, -10), 1)[0]
  s.extras = [
    { id: 'e1', tipo: 'experimental', nome: 'Juliana Prado', telefone: '11912345678', turmaId: 't3', data: passada('t3'), valor: 0, status: 'compareceu', origem: 'instagram', obs: 'Gostou muito, pediu valores' },
    { id: 'e2', tipo: 'experimental', nome: 'Marcelo Tavares', telefone: '11923456789', turmaId: 't2', data: passada('t2'), valor: 0, status: 'faltou', origem: 'indicacao', obs: '' },
    { id: 'e3', tipo: 'experimental', nome: 'Patrícia Lemos', telefone: '11934567890', turmaId: 't1', data: prox('t1', 1), valor: 0, status: 'agendada', origem: 'google', obs: '' },
    { id: 'e4', tipo: 'avulsa', nome: 'Roberto Fonseca', telefone: '11945678901', turmaId: 't4', data: passada('t4'), valor: 50, status: 'compareceu', origem: '', obs: '' },
    { id: 'e5', tipo: 'avulsa', nome: 'Sofia Ribeiro', telefone: '11956789012', turmaId: 't3', data: passada('t3'), valor: 50, status: 'compareceu', origem: '', obs: '' }
  ].map((e) => ({ ...e, criadoEm: new Date().toISOString() }))
  entrada({ categoria: 'avulsa', valor: 50, forma: 'dinheiro', data: s.extras[3].data, descricao: descricaoExtra(s.extras[3]), ref: { tipo: 'extra', id: 'e4' } })

  // Contas a pagar fixas
  const inicio = addMeses(comp, -5)
  s.contas = [
    { id: 'c1', descricao: 'Aluguel do terreno', categoria: 'aluguel_imovel', valor: 4500, recorrente: true, diaVencimento: 5, inicio, ativa: true },
    { id: 'c3', descricao: 'Conta de luz', categoria: 'energia', valor: 980, recorrente: true, diaVencimento: 10, inicio, ativa: true },
    { id: 'c4', descricao: 'Conta de água', categoria: 'agua', valor: 210, recorrente: true, diaVencimento: 12, inicio, ativa: true },
    { id: 'c5', descricao: 'Internet', categoria: 'internet', valor: 150, recorrente: true, diaVencimento: 15, inicio, ativa: true },
    { id: 'c6', descricao: 'Contador', categoria: 'contador', valor: 400, recorrente: true, diaVencimento: 20, inicio, ativa: true },
    { id: 'c7', descricao: 'Troca das redes das quadras externas', categoria: 'manutencao', valor: 680, recorrente: false, vencimento: addDias(h, 2), ativa: true }
  ].map((x) => ({ ...x, criadoEm: new Date().toISOString() }))
  for (let k = -4; k <= 0; k++) {
    const mes = addMeses(comp, k)
    for (const conta of s.contas.filter((x) => x.recorrente)) {
      const venc = vencimentoNaCompetencia(mes, conta.diaVencimento)
      if (venc > h || (k === -1 && conta.id === 'c6')) continue // contador do mês passado ficou em aberto
      const valor = conta.id === 'c3' ? 860 + (((k + 5) * 37) % 180) : conta.valor
      saida({ categoria: conta.categoria, valor, forma: 'pix', data: addDias(venc, -1), descricao: `${conta.descricao} (${mes.slice(5)}/${mes.slice(2, 4)})`, ref: { tipo: 'conta', id: conta.id, competencia: mes } })
    }
  }
  // Pagamento dos professores nos meses anteriores (o mês passado fica para pagar)
  for (let k = -4; k <= -2; k++) {
    const mes = addMeses(comp, k)
    for (const p of s.professores) {
      const valor = p.id === 'p1' ? 960 + k * 60 : p.id === 'p2' ? 1880 + k * 35 : 200
      saida({ categoria: 'professores', valor, forma: 'pix', data: `${addMeses(mes, 1)}-05`, descricao: `${p.nome} — aulas de ${mes.slice(5)}/${mes.slice(2, 4)}`, ref: { tipo: 'professor', id: p.id, competencia: mes } })
    }
  }

  // Outras entradas e saídas
  for (let k = -4; k <= -1; k++) {
    const mes = addMeses(comp, k)
    entrada({ categoria: 'loja', valor: 380 + k * 20, forma: 'pix', data: `${mes}-15`, descricao: 'Água, isotônico e gelo' })
    saida({ categoria: 'material', valor: 420, forma: 'credito', data: `${mes}-18`, descricao: 'Bolas e antenas' })
  }
  entrada({ categoria: 'evento', valor: 1800, forma: 'pix', data: `${addMeses(comp, -2)}-22`, descricao: 'Torneio de duplas (inscrições)' })

  // numera os recibos em ordem de data
  lanc.sort((a, b) => a.data.localeCompare(b.data))
  let n = 1
  for (const l of lanc) if (l.tipo === 'entrada') l.recibo = n++
  s.lancamentos = lanc.reverse()
  s.seqRecibo = n
  s.ultimoBackup = addDias(h, -9)

  // lista de espera da turma mais cheia
  const cheia = turmas.reduce((m, t) => (s.alunos.filter((a) => a.status === 'ativo' && a.turmaIds.includes(t.id)).length / (t.capacidade || 1) > s.alunos.filter((a) => a.status === 'ativo' && a.turmaIds.includes(m.id)).length / (m.capacidade || 1) ? t : m), turmas[0])
  cheia.capacidade = Math.max(4, s.alunos.filter((a) => a.status === 'ativo' && a.turmaIds.includes(cheia.id)).length)
  s.espera = [
    { id: newId(), turmaId: cheia.id, nome: 'Letícia Moura', telefone: '11976543210', obs: 'Indicação da Camila', criadoEm: new Date(Date.now() - 9 * 86400000).toISOString() },
    { id: newId(), turmaId: cheia.id, nome: 'Caio Prates', telefone: '11965432109', obs: '', criadoEm: new Date(Date.now() - 3 * 86400000).toISOString() }
  ]

  // Chamadas das últimas duas semanas (algumas faltas geram reposição)
  // um aluno da turma avançada parou de vir (aparece em "alunos faltando")
  const sumidoId = s.alunos.find((a) => a.status === 'ativo' && a.turmaIds.includes('t4'))?.id
  for (let i = -14; i < 0; i++) {
    const data = addDias(h, i)
    for (const t of turmas) {
      if (!t.dias.includes(diaDaSemana(data))) continue
      s.alunos
        .filter((a) => a.status === 'ativo' && a.turmaIds.includes(t.id))
        .forEach((a, k) => {
          s = aplicarPresenca(s, t.id, data, a.id, (a.id === sumidoId && i >= -8) || (k + i + 30) % 7 === 0 ? 'F' : 'P')
        })
    }
  }
  const pend = s.reposicoes.find((r) => r.status === 'pendente')
  if (pend) {
    const destino = turmas.find((t) => t.nivel === turmas.find((x) => x.id === pend.faltaTurmaId)?.nivel && t.id !== pend.faltaTurmaId) || turmas[0]
    const data = proximasDatasDaTurma(destino, addDias(h, 1), 1)[0]
    s.reposicoes = s.reposicoes.map((r) => (r.id === pend.id ? { ...r, status: 'agendada', reposTurmaId: destino.id, reposData: data } : r))
  }
  return s
}
