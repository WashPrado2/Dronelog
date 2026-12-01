// Dados de exemplo, montados em volta da data de hoje, para conhecer o app.
import { DEFAULT_CONFIG } from './constants.js'
import { aplicarPresenca, conflitosQuadra, descricaoAluguel, descricaoExtra, descricaoMensalidade, estadoInicial, mensalidadesAGerar, precoSugeridoAluguel, proximasDatasDaTurma } from './domain.js'
import { addDias, addMeses, competenciaAtual, diaDaSemana, hoje, horaParaMin, newId } from './utils.js'

export function dadosDeExemplo() {
  const h = hoje()
  const comp = competenciaAtual()
  let s = estadoInicial()
  s.config = structuredClone(DEFAULT_CONFIG)
  s.config.nomeArena = 'Arena Pé na Areia'
  s.config.contato = { whatsapp: '11999990000', endereco: 'Rua das Gaivotas, 120 · São Paulo', instagram: '@arenapenaareia' }
  s.config.reservaOnline = { ...s.config.reservaOnline, pixNome: 'Arena Pe na Areia', pixCidade: 'Sao Paulo' }

  const turmas = [
    { id: 't1', nome: 'Iniciante manhã', nivel: 'iniciante', professor: 'Prof. Carla', quadraId: 'q1', dias: [2, 4], hora: '07:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't2', nome: 'Intermediário noite', nivel: 'intermediario', professor: 'Prof. Rafael', quadraId: 'q1', dias: [1, 3], hora: '19:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't3', nome: 'Iniciante noite', nivel: 'iniciante', professor: 'Prof. Carla', quadraId: 'q2', dias: [2, 4], hora: '19:00', duracao: 60, capacidade: 12, ativa: true },
    { id: 't4', nome: 'Avançado', nivel: 'avancado', professor: 'Prof. Rafael', quadraId: 'q2', dias: [1, 3, 5], hora: '20:00', duracao: 90, capacidade: 10, ativa: true },
    { id: 't5', nome: 'Kids', nivel: 'kids', professor: 'Prof. Bia', quadraId: 'q3', dias: [6], hora: '09:00', duracao: 60, capacidade: 14, ativa: true }
  ]
  s.turmas = turmas

  const nomes = [
    ['Ana Beatriz Lima', 't1'], ['Bruno Costa', 't2'], ['Camila Rocha', 't3'], ['Diego Martins', 't4'], ['Eduarda Alves', 't3'],
    ['Felipe Souza', 't2'], ['Gabriela Nunes', 't1'], ['Henrique Dias', 't4'], ['Isabela Freitas', 't3'], ['João Pedro Ramos', 't2'],
    ['Larissa Teixeira', 't1'], ['Marcos Vinícius', 't4'], ['Natália Pires', 't3'], ['Otávio Barros', 't2'], ['Paula Mendes', 't1'],
    ['Rafaela Gomes', 't5'], ['Samuel Castro', 't5'], ['Tiago Moreira', 't4']
  ]
  const valorPorDias = { 1: 180, 2: 280, 3: 360 }
  s.alunos = nomes.map(([nome, turmaId], i) => {
    const turma = turmas.find((t) => t.id === turmaId)
    const n = turma.dias.length
    return {
      id: `a${i + 1}`,
      nome,
      telefone: `1199${String(1000000 + i * 7919).slice(0, 7)}`,
      nascimento: '',
      planoId: `p${n}`,
      turmaIds: [turmaId],
      valorMensalidade: i === 4 ? valorPorDias[n] - 30 : valorPorDias[n],
      diaVencimento: i % 3 === 0 ? 5 : 10,
      dataInicio: addDias(h, -120 + i),
      status: 'ativo',
      obs: i === 4 ? 'Desconto de irmã' : '',
      criadoEm: new Date().toISOString()
    }
  })
  s.alunos.push({ id: 'a99', nome: 'Vitor Hugo', telefone: '11988887777', planoId: 'p1', turmaIds: [], valorMensalidade: 180, diaVencimento: 10, dataInicio: addDias(h, -200), status: 'inativo', obs: 'Mudou de cidade' })

  // Mensalidades dos últimos 4 meses (quase todas pagas) e deste mês (pagas as já vencidas, uma sim outra não)
  const pagar = (ref, categoria, valor, data, descricao, forma = 'pix') =>
    s.lancamentos.push({ id: newId(), tipo: 'entrada', categoria, valor, forma, data, descricao, ref, criadoEm: new Date().toISOString() })
  const nomeAluno = (id) => s.alunos.find((a) => a.id === id)
  for (let k = -4; k <= 0; k++) {
    const mc = addMeses(comp, k)
    const novas = mensalidadesAGerar(s, mc)
    s.mensalidades = [...novas, ...s.mensalidades]
    novas.forEach((m, i) => {
      if (k === 0) {
        if (i % 2 === 1 || m.vencimento > h) return
        return pagar({ tipo: 'mensalidade', id: m.id }, 'mensalidade', m.valor, m.vencimento, descricaoMensalidade(m, nomeAluno(m.alunoId)))
      }
      if (k === -1 && (i === 2 || i === 7)) return // duas atrasadas
      const data = addDias(m.vencimento, (i % 4) - 2)
      pagar({ tipo: 'mensalidade', id: m.id }, 'mensalidade', m.valor, data > h ? h : data, descricaoMensalidade(m, nomeAluno(m.alunoId)), i % 5 === 0 ? 'dinheiro' : 'pix')
    })
  }

  // Aluguéis: fins de semana dos últimos meses até 2 semanas à frente
  const clientes = [
    ['Galera do Futevôlei', '11977776666'], ['Turma da Empresa X', '11966665555'], ['Lucas e amigos', '11955554444'],
    ['Fernanda Lopes', '11944443333'], ['Grupo Domingo Cedo', '11933332222'], ['Ricardo Alves', '11922221111']
  ]
  let c = 0
  for (let i = -140; i <= 14; i++) {
    const data = addDias(h, i)
    const dow = diaDaSemana(data)
    if (i < -21 && dow !== 0 && dow !== 6) continue
    const horarios = dow === 6 ? ['08:00', '10:00', '14:00', '16:00', '18:00'] : dow === 0 ? ['08:00', '09:00', '15:00', '17:00'] : dow === 3 || dow === 5 ? ['21:30'] : []
    horarios.forEach((hora, j) => {
      const quadraId = ['q1', 'q2', 'q3', 'q4'][(((j + i) % 4) + 4) % 4]
      if (dow === 6 && hora === '08:00' && quadraId === 'q3') return
      const duracao = j % 3 === 0 ? 120 : 60
      const [cliente, telefone] = clientes[c++ % clientes.length]
      const valor = precoSugeridoAluguel(s.config, quadraId, data, duracao)
      const a = { id: newId(), quadraId, data, hora, duracao, cliente, telefone, valor, status: 'ativo', obs: '', criadoEm: new Date().toISOString() }
      if (dow === 3 || dow === 5) {
        // durante a semana, só nas quadras externas e depois das aulas
        a.quadraId = 'q3'
        a.valor = precoSugeridoAluguel(s.config, 'q3', data, duracao)
      }
      s.alugueis.push(a)
      if (data < h) pagar({ tipo: 'aluguel', id: a.id }, 'aluguel', a.valor, data, descricaoAluguel(a, s.config), j % 2 ? 'dinheiro' : 'pix')
      else if (j % 2 === 0) pagar({ tipo: 'aluguel', id: a.id }, 'aluguel', Math.round(a.valor / 2), addDias(h, -1), descricaoAluguel(a, s.config) + ' (sinal)')
    })
  }

  // Reservas feitas pelos clientes na página pública
  const sab = addDias(h, ((6 - diaDaSemana(h)) % 7) || 7)
  const online = [
    { cliente: 'Beatriz Antunes', telefone: '11981112222', data: sab, hora: '12:00', quadraId: 'q4', pago: true },
    { cliente: 'Pedro Lacerda', telefone: '11983334444', data: addDias(sab, 1), hora: '11:00', quadraId: 'q2', pago: false }
  ]
  for (const o of online) {
    const valor = precoSugeridoAluguel(s.config, o.quadraId, o.data, 60)
    const a = {
      id: newId(), quadraId: o.quadraId, data: o.data, hora: o.hora, duracao: 60, cliente: o.cliente, telefone: o.telefone, valor,
      status: o.pago ? 'ativo' : 'aguardando', origem: 'online', obs: '', criadoEm: new Date().toISOString(),
      online: { metodo: 'pix', valorCobrado: valor, expiraEm: Date.now() + 2 * 3600000, txid: 'RES' + newId().toUpperCase().slice(-10), informouPagamento: !o.pago }
    }
    if (conflitosQuadra(s, { quadraId: a.quadraId, data: a.data, inicio: horaParaMin(a.hora), fim: horaParaMin(a.hora) + 60 }).length) continue
    s.alugueis.push(a)
    if (o.pago) pagar({ tipo: 'aluguel', id: a.id }, 'aluguel', valor, h, descricaoAluguel(a, s.config) + ' (online)', 'pix')
  }

  // Aulas experimentais e avulsas
  const prox = (tid, n) => proximasDatasDaTurma(turmas.find((t) => t.id === tid), addDias(h, n), 1)[0]
  const passada = (tid) => proximasDatasDaTurma(turmas.find((t) => t.id === tid), addDias(h, -10), 1)[0]
  s.extras = [
    { id: 'e1', tipo: 'experimental', nome: 'Juliana Prado', telefone: '11912345678', turmaId: 't3', data: passada('t3'), valor: 0, status: 'compareceu', origem: 'instagram', obs: 'Gostou muito, pediu valores' },
    { id: 'e2', tipo: 'experimental', nome: 'Marcelo Tavares', telefone: '11923456789', turmaId: 't2', data: passada('t2'), valor: 0, status: 'faltou', origem: 'indicacao', obs: '' },
    { id: 'e3', tipo: 'experimental', nome: 'Patrícia Lemos', telefone: '11934567890', turmaId: 't1', data: prox('t1', 0), valor: 0, status: 'agendada', origem: 'google', obs: '' },
    { id: 'e4', tipo: 'avulsa', nome: 'Roberto Fonseca', telefone: '11945678901', turmaId: 't4', data: passada('t4'), valor: 50, status: 'compareceu', origem: '', obs: '' },
    { id: 'e5', tipo: 'avulsa', nome: 'Sofia Ribeiro', telefone: '11956789012', turmaId: 't3', data: prox('t3', 1), valor: 50, status: 'agendada', origem: '', obs: '' }
  ].map((e) => ({ ...e, criadoEm: new Date().toISOString() }))
  pagar({ tipo: 'extra', id: 'e4' }, 'avulsa', 50, s.extras[3].data, descricaoExtra(s.extras[3]), 'dinheiro')

  // Chamadas das últimas duas semanas (algumas faltas geram reposição)
  for (let i = -14; i < 0; i++) {
    const data = addDias(h, i)
    for (const t of turmas) {
      if (!t.dias.includes(diaDaSemana(data))) continue
      s.alunos
        .filter((a) => a.status === 'ativo' && a.turmaIds.includes(t.id))
        .forEach((a, k) => {
          const falta = (k + i + 30) % 7 === 0
          s = aplicarPresenca(s, t.id, data, a.id, falta ? 'F' : 'P')
        })
    }
  }
  // Agenda uma das reposições geradas numa aula futura
  const pend = s.reposicoes.find((r) => r.status === 'pendente')
  if (pend) {
    const destino = turmas.find((t) => t.nivel === turmas.find((x) => x.id === pend.faltaTurmaId)?.nivel && t.id !== pend.faltaTurmaId) || turmas[0]
    const data = proximasDatasDaTurma(destino, addDias(h, 1), 1)[0]
    s.reposicoes = s.reposicoes.map((r) => (r.id === pend.id ? { ...r, status: 'agendada', reposTurmaId: destino.id, reposData: data } : r))
  }

  // Despesas do mês
  const despesas = [
    ['aluguel_imovel', 4500, 5, 'Aluguel do terreno'],
    ['energia', 980, 8, 'Conta de luz (iluminação das quadras)'],
    ['agua', 210, 8, 'Conta de água'],
    ['professores', 3200, 5, 'Pagamento professores'],
    ['manutencao', 650, 12, 'Reposição de areia quadra 3'],
    ['material', 420, 15, 'Bolas e antenas'],
    ['limpeza', 300, 20, 'Material de limpeza']
  ]
  for (const mes of [-4, -3, -2, -1, 0].map((k) => addMeses(comp, k))) {
    for (const [categoria, valor, dia, descricao] of despesas) {
      const data = `${mes}-${String(dia).padStart(2, '0')}`
      if (data > h) continue
      s.lancamentos.push({ id: newId(), tipo: 'saida', categoria, valor, forma: 'pix', data, descricao, ref: null, criadoEm: new Date().toISOString() })
    }
  }
  return s
}
