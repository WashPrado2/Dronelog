// Arena grande: centenas de alunos e alguns anos de lançamentos precisam continuar rápidos.
import { describe, expect, it } from 'vitest'
import { alunosSumidos, aReceber, estadoInicial, indicePagamentos, resumoFinanceiro, situacaoAluno, turmasComVagaEEspera } from './domain.js'
import { lembretesDoDia } from './cobranca.js'
import { relatorioAlunos } from './relatorios.js'
import { addDias } from './utils.js'

const H = '2026-12-03'

function arenaGrande(nAlunos = 600, anos = 2) {
  const s = estadoInicial()
  s.turmas = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, nome: `Turma ${i}`, dias: [1 + (i % 5), 1 + ((i + 2) % 5)], hora: '19:00', duracao: 60, capacidade: 24, ativa: true, quadraId: 'q1' }))
  s.alunos = Array.from({ length: nAlunos }, (_, i) => ({
    id: `a${i}`,
    nome: `Aluno ${i}`,
    telefone: `1199${String(1000000 + i).slice(0, 7)}`,
    status: i % 15 === 0 ? 'inativo' : i % 40 === 0 ? 'trancado' : 'ativo',
    turmaIds: [`t${i % 30}`],
    valorMensalidade: 280,
    dataInicio: addDias(H, -365 * anos)
  }))
  const dias = 365 * anos
  for (const a of s.alunos) {
    for (let d = dias; d > 0; d -= 30) {
      const de = addDias(H, -d)
      s.lancamentos.push({ id: `${a.id}-${d}`, tipo: 'entrada', categoria: 'mensalidade', valor: 280, forma: 'pix', data: de, ref: { tipo: 'mensalidade', alunoId: a.id, de, ate: addDias(de, 30), meses: 1 } })
    }
  }
  for (let d = dias; d > 0; d--) {
    s.lancamentos.push({ id: `s${d}`, tipo: 'saida', categoria: 'manutencao', valor: 50, forma: 'pix', data: addDias(H, -d) })
  }
  for (let d = 60; d > 0; d--) {
    const data = addDias(H, -d)
    for (const t of s.turmas) {
      const marc = {}
      for (const a of s.alunos) if (a.turmaIds[0] === t.id) marc[a.id] = (d + Number(a.id.slice(1))) % 4 === 0 ? 'F' : 'P'
      s.presencas[`${t.id}|${data}`] = marc
    }
  }
  return s
}

describe('arena com muitos alunos', () => {
  it('calcula situação, cobranças, relatórios e faltas rapidamente', () => {
    const s = arenaGrande()
    expect(s.lancamentos.length).toBeGreaterThan(15000)
    const t0 = performance.now()
    const idx = indicePagamentos(s.lancamentos)
    const situacoes = s.alunos.map((a) => situacaoAluno(a, s.lancamentos, s.config, H))
    const fila = lembretesDoDia(s, H)
    const receber = aReceber(s, idx, H)
    const rel = relatorioAlunos(s, '2026-12', H)
    const fin = resumoFinanceiro(s.lancamentos, '2026-11', s.config)
    const sumidos = alunosSumidos(s, H)
    turmasComVagaEEspera(s)
    const ms = performance.now() - t0
    expect(situacoes).toHaveLength(600)
    expect(rel.ativos).toBeGreaterThan(500)
    expect(fin.entradas).toBeGreaterThan(0)
    expect(Array.isArray(fila) && Array.isArray(sumidos) && !!receber).toBe(true)
    // folga grande para máquinas lentas; na prática fica bem abaixo disso
    expect(ms).toBeLessThan(2500)
    console.log(`600 alunos, ${s.lancamentos.length} lançamentos: ${Math.round(ms)} ms`)
  })
})
