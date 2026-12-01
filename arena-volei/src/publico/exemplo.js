// Vitrine de demonstração (só horários ocupados, sem nomes), usada no link de teste.
import { PRECO_ALUGUEL_PADRAO, QUADRAS_PADRAO, RESERVA_ONLINE_PADRAO } from '../lib/quadras.js'
import { addDias, diaDaSemana, hoje, horaParaMin } from '../lib/utils.js'

export function vitrineDeExemplo() {
  const h = hoje()
  const ocupados = []
  const bloco = (quadraId, data, hora, min) => ocupados.push({ quadraId, data, ini: horaParaMin(hora), fim: horaParaMin(hora) + min })
  for (let i = 0; i <= 14; i++) {
    const data = addDias(h, i)
    const dow = diaDaSemana(data)
    // aulas das turmas
    if (dow === 2 || dow === 4) { bloco('q1', data, '07:00', 60); bloco('q2', data, '19:00', 60) }
    if (dow === 1 || dow === 3) { bloco('q1', data, '19:00', 60); bloco('q2', data, '20:00', 90) }
    if (dow === 5) bloco('q2', data, '20:00', 90)
    if (dow === 6) bloco('q3', data, '09:00', 60)
    // aluguéis
    if (dow === 6) { bloco('q1', data, '08:00', 120); bloco('q2', data, '10:00', 60); bloco('q3', data, '14:00', 60); bloco('q4', data, '16:00', 120); bloco('q1', data, '18:00', 60); bloco('q4', data, '12:00', 60) }
    if (dow === 0) { bloco('q2', data, '08:00', 120); bloco('q3', data, '09:00', 60); bloco('q1', data, '15:00', 60); bloco('q4', data, '17:00', 120); bloco('q2', data, '11:00', 60) }
    if (dow === 3 || dow === 5) bloco('q3', data, '21:30', 60)
  }
  return {
    versao: 1,
    exemplo: true,
    atualizadoEm: new Date().toISOString(),
    arena: {
      nome: 'Arena Pé na Areia',
      abertura: '06:00',
      fechamento: '23:00',
      quadras: QUADRAS_PADRAO,
      precoAluguel: PRECO_ALUGUEL_PADRAO,
      contato: { whatsapp: '11999990000', endereco: 'Rua das Gaivotas, 120 · São Paulo', instagram: '@arenapenaareia' },
      reservas: { ...RESERVA_ONLINE_PADRAO, pixChave: 'pix@arenapenaareia.com.br', pixNome: 'Arena Pe na Areia', pixCidade: 'Sao Paulo' }
    },
    ocupados
  }
}
