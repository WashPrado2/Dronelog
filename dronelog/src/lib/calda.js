// Calculadora de calda para drone: quantos tanques (voos), quanto de cada produto por tanque,
// água, ordem de mistura, baterias, tempo e valor do serviço.

export const UNIDADES = {
  'L/ha': { base: 'L', fator: 1 },
  'mL/ha': { base: 'L', fator: 0.001 },
  'kg/ha': { base: 'kg', fator: 1 },
  'g/ha': { base: 'kg', fator: 0.001 },
};
export const LISTA_UNIDADES = Object.keys(UNIDADES);

// Ordem de mistura no tanque (a mais usada no Brasil). Sempre vale o que diz a bula.
export const FORMULACOES = [
  { id: 'COND', nome: 'Condicionador de água / redutor de pH', ordem: 1 },
  { id: 'WP', nome: 'WP · pó molhável', ordem: 2 },
  { id: 'WG', nome: 'WG / WDG · granulado dispersível', ordem: 2 },
  { id: 'SG', nome: 'SG / SP · granulado ou pó solúvel', ordem: 2 },
  { id: 'SC', nome: 'SC · suspensão concentrada', ordem: 3 },
  { id: 'CS', nome: 'CS · suspensão de encapsulado', ordem: 3 },
  { id: 'SE', nome: 'SE · suspoemulsão', ordem: 3 },
  { id: 'OD', nome: 'OD · dispersão em óleo', ordem: 4 },
  { id: 'EC', nome: 'EC · concentrado emulsionável', ordem: 4 },
  { id: 'EW', nome: 'EW · emulsão óleo em água', ordem: 4 },
  { id: 'ME', nome: 'ME · microemulsão', ordem: 4 },
  { id: 'SL', nome: 'SL · concentrado solúvel', ordem: 5 },
  { id: 'ADJ', nome: 'Adjuvante (óleo, espalhante, antideriva)', ordem: 6 },
  { id: 'FOL', nome: 'Fertilizante foliar', ordem: 7 },
  { id: '', nome: 'Não sei / outro', ordem: 8 },
];
const ORDEM = Object.fromEntries(FORMULACOES.map((f) => [f.id, f]));
export const nomeFormulacao = (id) => ORDEM[id || '']?.nome || 'Não sei / outro';
const SIGLAS = { COND: 'Condicionador', ADJ: 'Adjuvante', FOL: 'Foliar', WG: 'WG', SG: 'SG/SP' };
/** Nome curto da formulação (para tabelas). */
export const siglaFormulacao = (id) => (id ? SIGLAS[id] || id : '—');

const num = (v) => {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
  return isFinite(n) ? n : 0;
};
export const lerNumero = num;

/** Quantidade numa unidade fácil de ler: 1.250 mL → "1,25 L"; 800 g → "800 g". */
export function fmtQtd(valorNaUnidadeDaDose, unidade) {
  const u = UNIDADES[unidade] || UNIDADES['L/ha'];
  const base = valorNaUnidadeDaDose * u.fator; // em L ou kg
  const pequeno = u.base === 'L' ? 'mL' : 'g';
  if (Math.abs(base) < 1) return `${fmtN(base * 1000, base * 1000 < 10 ? 1 : 0)} ${pequeno}`;
  return `${fmtN(base, base < 10 ? 2 : 1)} ${u.base}`;
}

export function fmtN(v, casas = 1) {
  const n = Number(v) || 0;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
}

/**
 * entrada: { areaHa, taxa (L/ha), tanque (L), produtos: [{ nome, dose, unidade, formulacao }],
 *            rendimento (ha/h), bateriasPorVoo, precoHa }
 */
export function calcularCalda(entrada) {
  const areaHa = num(entrada.areaHa);
  const taxa = num(entrada.taxa);
  const tanque = num(entrada.tanque);
  const erros = [];
  if (!(areaHa > 0)) erros.push('Informe a área (ha).');
  if (!(taxa > 0)) erros.push('Informe a taxa de aplicação (L/ha).');
  if (!(tanque > 0)) erros.push('Informe o tanque do drone (L).');
  if (erros.length) return { ok: false, erros };

  const volume = areaHa * taxa; // L de calda
  const haPorTanque = tanque / taxa;
  const cheios = Math.floor(volume / tanque + 1e-9);
  let resto = volume - cheios * tanque;
  if (resto < 0.05) resto = 0; // sobra de menos de 50 mL não vale um voo
  const voos = cheios + (resto > 0 ? 1 : 0);
  const haResto = resto / taxa;

  const produtos = (entrada.produtos || [])
    .filter((p) => (p.nome && p.nome.trim()) || num(p.dose) > 0)
    .map((p, i) => {
      const dose = num(p.dose);
      const unidade = UNIDADES[p.unidade] ? p.unidade : 'L/ha';
      const u = UNIDADES[unidade];
      return {
        ...p,
        idx: i,
        dose,
        unidade,
        formulacao: p.formulacao || '',
        porTanque: dose * haPorTanque, // na unidade da dose (ex.: mL)
        noResto: dose * haResto,
        total: dose * areaHa,
        litrosPorTanque: u.base === 'L' ? dose * haPorTanque * u.fator : 0,
        kgPorTanque: u.base === 'kg' ? dose * haPorTanque * u.fator : 0,
        ordem: ORDEM[p.formulacao || '']?.ordem ?? 8,
      };
    });

  const liquidoPorTanque = produtos.reduce((s, p) => s + p.litrosPorTanque, 0);
  const aguaPorTanque = tanque - liquidoPorTanque;
  const aguaNoResto = resto - liquidoPorTanque * (haResto / haPorTanque || 0);
  if (aguaPorTanque < 0) erros.push('Os produtos passam do tamanho do tanque: confira as doses ou aumente a taxa (L/ha).');
  else if (liquidoPorTanque / tanque > 0.5) erros.push('Mais da metade do tanque é produto: calda muito concentrada, confira com o agrônomo.');

  const rendimento = num(entrada.rendimento);
  const bateriasPorVoo = num(entrada.bateriasPorVoo) || 1;
  const precoHa = num(entrada.precoHa);
  const ordemMistura = [...produtos].sort((a, b) => a.ordem - b.ordem || a.idx - b.idx);

  return {
    ok: true,
    avisos: erros,
    areaHa,
    taxa,
    tanque,
    volume,
    haPorTanque,
    cheios,
    resto,
    haResto,
    voos,
    produtos,
    ordemMistura,
    liquidoPorTanque,
    aguaPorTanque,
    aguaNoResto,
    horas: rendimento > 0 ? areaHa / rendimento : null,
    baterias: Math.ceil(voos * bateriasPorVoo),
    valor: precoHa > 0 ? precoHa * areaHa : null,
  };
}
