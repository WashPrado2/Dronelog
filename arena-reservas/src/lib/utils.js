// Utilitários gerais: datas (sempre no fuso local), dinheiro, ids, telefone.

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const DIAS_SEMANA_LONGO = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
export const MESES_LONGO = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

const pad = (n) => String(n).padStart(2, '0')

/** Data local no formato AAAA-MM-DD (não usa toISOString, que é UTC). */
export function toISODate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function hoje() {
  return toISODate(new Date())
}

/** Converte AAAA-MM-DD em Date local ao meio-dia (evita problemas de fuso/horário de verão). */
export function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0)
}

export function addDias(iso, n) {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

export function diffDias(a, b) {
  return Math.round((parseISODate(b) - parseISODate(a)) / 86400000)
}

export function diaDaSemana(iso) {
  return parseISODate(iso).getDay()
}

export function isFimDeSemana(iso) {
  const d = diaDaSemana(iso)
  return d === 0 || d === 6
}

/** Competência no formato AAAA-MM */
export function competenciaDe(iso) {
  return iso.slice(0, 7)
}

export function competenciaAtual() {
  return competenciaDe(hoje())
}

export function addMeses(comp, n) {
  const [y, m] = comp.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function diasNoMes(comp) {
  const [y, m] = comp.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/** Data de vencimento numa competência, ajustando dia 31 em meses curtos. */
export function vencimentoNaCompetencia(comp, dia) {
  const d = Math.min(Math.max(1, Number(dia) || 1), diasNoMes(comp))
  return `${comp}-${pad(d)}`
}

export function fmtData(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export function fmtDataCurta(iso) {
  if (!iso) return ''
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export function fmtDiaSemanaData(iso) {
  return `${DIAS_SEMANA[diaDaSemana(iso)]}, ${fmtDataCurta(iso)}`
}

export function fmtCompetencia(comp) {
  const [y, m] = comp.split('-').map(Number)
  return `${MESES_LONGO[m - 1]} ${y}`
}

export function fmtCompetenciaCurta(comp) {
  const [y, m] = comp.split('-').map(Number)
  return `${MESES[m - 1]}/${String(y).slice(2)}`
}

/** "19:30" -> 1170 */
export function horaParaMin(h) {
  if (!h) return 0
  const [hh, mm] = h.split(':').map(Number)
  return hh * 60 + (mm || 0)
}

/** 1170 -> "19:30" */
export function minParaHora(min) {
  const m = ((min % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

export function fmtDuracao(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m}min`
  return m ? `${h}h${pad(m)}` : `${h}h`
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export function fmtBRL(v) {
  return brl.format(Number(v) || 0)
}

/** Valor curto para placares: a partir de R$ 100 mostra sem centavos (R$ 10.520). */
export function fmtBRLCurto(v) {
  const n = Number(v) || 0
  if (Math.abs(n) < 100) return brl.format(n)
  return (n < 0 ? '−' : '') + 'R$ ' + Math.round(Math.abs(n)).toLocaleString('pt-BR')
}

/** Arredonda para centavos evitando erros de ponto flutuante. */
export function centavos(v) {
  return Math.round((Number(v) || 0) * 100) / 100
}

/** Aceita "1.234,56", "1234,56", "1234.56". */
export function parseValor(txt) {
  if (typeof txt === 'number') return txt
  if (!txt) return 0
  let s = String(txt).trim().replace(/[R$\s]/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? centavos(n) : 0
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function soDigitos(s) {
  return String(s || '').replace(/\D/g, '')
}

export function fmtTelefone(tel) {
  const d = soDigitos(tel)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return tel || ''
}

/** Link do WhatsApp (adiciona o 55 do Brasil quando o número vem só com DDD). */
export function linkWhatsApp(tel, texto = '') {
  let d = soDigitos(tel)
  if (!d) return null
  if (d.length === 10 || d.length === 11) d = '55' + d
  const q = texto ? `?text=${encodeURIComponent(texto)}` : ''
  return `https://wa.me/${d}${q}`
}

export function primeiroNome(nome) {
  return String(nome || '').trim().split(/\s+/)[0] || ''
}

export function normalizar(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/** true quando o app roda dentro de outra página (ex.: link de teste no claude.ai). */
export const emMoldura = (() => {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
})()

/** Baixa um arquivo. Retorna false quando o navegador não permite (aí o app oferece copiar o conteúdo). */
export function baixarArquivo(nome, conteudo, tipo) {
  if (emMoldura) return false
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export function somar(lista, fn = (x) => x) {
  return centavos(lista.reduce((s, x) => s + (Number(fn(x)) || 0), 0))
}

/** CPF válido (confere os dígitos verificadores). */
export function cpfValido(cpf) {
  const d = soDigitos(cpf)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const dv = (n) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

export function fmtCPF(cpf) {
  const d = soDigitos(cpf)
  if (d.length !== 11) return cpf || ''
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

export function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim())
}
