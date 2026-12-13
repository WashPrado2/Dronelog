// Caderno de aplicações: o que a Portaria MAPA nº 298/2021 pede em cada registro (art. 10),
// o relatório mensal (art. 11) e a planilha para Excel.

import { centro } from './geo.js';
import { UNIDADES, fmtN, fmtQtd, lerNumero } from './calda.js';

export const TIPOS = [
  { id: 'agrotoxico', nome: 'Agrotóxico e afins' },
  { id: 'fertilizante', nome: 'Fertilizante' },
  { id: 'inoculante', nome: 'Inoculante' },
  { id: 'corretivo', nome: 'Corretivo' },
  { id: 'semeadura', nome: 'Semeadura' },
  { id: 'outros', nome: 'Outros' },
];
export const nomeTipo = (id) => TIPOS.find((t) => t.id === id)?.nome || '—';

// Segurança no local da operação (art. 9º da Portaria 298)
export const CHECKLIST = [
  { id: 'distancia', texto: 'Mais de 20 m de casas, povoados, animais, mananciais, reserva legal e APP que não sejam o alvo' },
  { id: 'placa', texto: 'Placa “CUIDADO! OPERAÇÃO COM DRONE” visível no local' },
  { id: 'extintor', texto: 'Extintor para equipamento eletrônico' },
  { id: 'higiene', texto: 'Água e sabão para higiene' },
  { id: 'socorros', texto: 'Caixa de primeiros socorros' },
  { id: 'telefones', texto: 'Endereço e telefone do hospital e do centro de intoxicação anotados' },
  { id: 'epi', texto: 'Equipe com EPI' },
  { id: 'colete', texto: 'Equipe com colete ou faixa de sinalização' },
];

/** "2026-12-13T06:10" (hora local) → Date */
export const lerDataHora = (s) => (s ? new Date(s) : null);
const pad = (n) => String(n).padStart(2, '0');
/** Date → "2026-12-13T06:10" (para o campo de data e hora) */
export const paraCampoDataHora = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
export const fmtData = (d) => { const x = new Date(d); return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()}`; };
export const fmtHora = (d) => { const x = new Date(d); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
export const fmtDataHora = (s) => (s ? `${fmtData(s)} ${fmtHora(s)}` : '—');
/** "Dezembro de 2026" */
export const mesAno = (ano, mes) => `${MESES[mes][0].toUpperCase()}${MESES[mes].slice(1)} de ${ano}`;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Duração da aplicação em horas (0 se faltar início ou fim). */
export function duracaoH(r) {
  const a = lerDataHora(r.inicio);
  const b = lerDataHora(r.fim);
  if (!a || !b || isNaN(a) || isNaN(b) || b <= a) return 0;
  return (b - a) / 3600000;
}

/** Volume de calda (L) = área × taxa. */
export const volumeCalda = (r) => lerNumero(r.areaHa) * lerNumero(r.taxa);

/** Quantidade total de um produto na aplicação, na unidade da dose sem o "/ha" (ex.: 12 L). */
export const totalProduto = (p, areaHa) => lerNumero(p.dose) * lerNumero(areaHa);
export const fmtTotalProduto = (p, areaHa) => fmtQtd(totalProduto(p, areaHa), p.unidade);
export const fmtDose = (p) => `${fmtN(lerNumero(p.dose), 3)} ${p.unidade || 'L/ha'}`;

const vazio = (v) => v == null || String(v).trim() === '';

/**
 * O que ainda falta para o registro ficar completo (art. 10).
 * Devolve [{ item, texto, obrigatorio }].
 */
export function camposFaltando(r) {
  const f = [];
  const add = (item, texto, obrigatorio = true) => f.push({ item, texto, obrigatorio });
  if (vazio(r.inicio) || vazio(r.fim)) add('I', 'data e hora de início e de término');
  else if (duracaoH(r) <= 0) add('I', 'o término precisa ser depois do início');
  if (!(r.coords?.length >= 3) && !r.ponto) add('II', 'coordenadas da área (escolha ou desenhe o talhão)');
  if (vazio(r.cultura)) add('III', 'cultura tratada');
  if (!(lerNumero(r.areaHa) > 0)) add('IV', 'área tratada (ha)');
  if (vazio(r.tipo)) add('V', 'tipo de atividade');
  const prods = (r.produtos || []).filter((p) => !vazio(p.nome));
  if (!prods.length) add('VI', 'marca comercial do produto');
  else if (prods.some((p) => !(lerNumero(p.dose) > 0))) add('VI', 'dose de cada produto');
  if (!(lerNumero(r.alturaVoo) > 0)) add('VII', 'altura do voo');
  const c = r.clima || {};
  const climaFalta = [vazio(c.temp) && 'temperatura', vazio(c.ur) && 'umidade', vazio(c.vento) && 'velocidade do vento', vazio(c.dir) && 'direção do vento'].filter(Boolean);
  if (climaFalta.length) add('VIII', climaFalta.join(', '));
  if (vazio(r.droneAnac)) add('IX', 'identificação do drone na ANAC');
  if (vazio(r.ponta)) add('X', 'tipo/modelo de ponta (bico)');
  if (r.tipo === 'agrotoxico' && vazio(r.receita)) add('§2º', 'número do receituário agronômico', false);
  return f;
}

export const registroCompleto = (r) => camposFaltando(r).every((x) => !x.obrigatorio);

/** Registros de um mês (pela data de início). mes: 0–11 */
export function doMes(registros, ano, mes) {
  return registros
    .filter((r) => { const d = lerDataHora(r.inicio); return d && d.getFullYear() === ano && d.getMonth() === mes; })
    .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
}

/**
 * Relatório mensal (art. 11): por município/UF, aeronave e tipo de atividade,
 * com área total, horas e cada produto (marca, volume e dose).
 */
export function relatorioMensal(registros, ano, mes) {
  const lista = doMes(registros, ano, mes);
  const grupos = new Map();
  for (const r of lista) {
    const aeronave = [r.droneNome, r.droneAnac].filter(Boolean).join(' · ') || '—';
    const local = r.municipio ? `${r.municipio}${r.uf ? '/' + r.uf : ''}` : '—';
    const k = [local, aeronave, r.tipo].join('|');
    if (!grupos.has(k)) grupos.set(k, { local, aeronave, tipo: r.tipo, area: 0, horas: 0, aplicacoes: 0, produtos: new Map() });
    const g = grupos.get(k);
    const ha = lerNumero(r.areaHa);
    g.area += ha;
    g.horas += duracaoH(r);
    g.aplicacoes += 1;
    for (const p of r.produtos || []) {
      if (vazio(p.nome)) continue;
      const unidade = UNIDADES[p.unidade] ? p.unidade : 'L/ha';
      const pk = p.nome.trim().toLowerCase() + '|' + unidade;
      if (!g.produtos.has(pk)) g.produtos.set(pk, { nome: p.nome.trim(), unidade, total: 0, area: 0, doses: new Set() });
      const gp = g.produtos.get(pk);
      gp.total += totalProduto(p, ha);
      gp.area += ha;
      gp.doses.add(lerNumero(p.dose));
    }
  }
  const linhas = [...grupos.values()]
    .sort((a, b) => a.local.localeCompare(b.local, 'pt-BR') || a.aeronave.localeCompare(b.aeronave))
    .map((g) => ({
      ...g,
      produtos: [...g.produtos.values()].map((p) => {
        const doses = [...p.doses].sort((a, b) => a - b);
        const dose = doses.length === 1 ? `${fmtN(doses[0], 3)} ${p.unidade}` : `${fmtN(doses[0], 3)} a ${fmtN(doses.at(-1), 3)} ${p.unidade}`;
        return { nome: p.nome, unidade: p.unidade, total: p.total, volume: fmtQtd(p.total, p.unidade), dose };
      }),
    }));
  return {
    ano,
    mes,
    linhas,
    registros: lista,
    totalArea: linhas.reduce((s, l) => s + l.area, 0),
    totalHoras: linhas.reduce((s, l) => s + l.horas, 0),
    prazo: new Date(mes === 11 ? ano + 1 : ano, (mes + 1) % 12, 15),
  };
}

/** Relatório que precisa ser enviado agora (o do mês passado, até o dia 15). */
export function relatorioPendente(registros, hoje = new Date()) {
  if (hoje.getDate() > 15) return null;
  const ano = hoje.getMonth() === 0 ? hoje.getFullYear() - 1 : hoje.getFullYear();
  const mes = (hoje.getMonth() + 11) % 12;
  const n = doMes(registros, ano, mes).length;
  return n ? { ano, mes, n, prazo: new Date(hoje.getFullYear(), hoje.getMonth(), 15) } : null;
}

const csvCampo = (v) => {
  const s = v == null ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const dec = (v, casas = 2) => (v == null || v === '' || !isFinite(Number(v)) ? '' : Number(v).toFixed(casas).replace('.', ','));

/** Planilha (CSV para Excel: separado por ponto e vírgula, com acentos). */
export function gerarCsv(registros) {
  const cab = ['Início', 'Término', 'Duração (h)', 'Fazenda/cliente', 'Talhão', 'Município', 'UF', 'Latitude (centro)', 'Longitude (centro)',
    'Coordenadas do contorno (lat lon)', 'Cultura', 'Área tratada (ha)', 'Tipo de atividade', 'Alvo', 'Produtos (marca · dose · volume)',
    'Taxa (L/ha)', 'Volume de calda (L)', 'Altura do voo (m)', 'Temperatura (°C)', 'Umidade (%)', 'Vento (km/h)', 'Direção do vento (de onde vem)',
    'Fonte do clima', 'Aeronave', 'Identificação ANAC', 'Ponta', 'Piloto', 'Receituário agronômico', 'Observações'];
  const linhas = [...registros].sort((a, b) => String(a.inicio).localeCompare(String(b.inicio))).map((r) => {
    const c = r.coords?.length >= 3 ? centro(r.coords) : r.ponto || null;
    const contorno = (r.coords || []).map(([x, y]) => `${y.toFixed(6)} ${x.toFixed(6)}`).join(', ');
    const prods = (r.produtos || []).filter((p) => !vazio(p.nome)).map((p) => `${p.nome} · ${fmtDose(p)} · ${fmtTotalProduto(p, r.areaHa)}`).join(' | ');
    const cl = r.clima || {};
    return [fmtDataHora(r.inicio), fmtDataHora(r.fim), dec(duracaoH(r)), r.fazenda, r.areaNome, r.municipio, r.uf,
      c ? c[1].toFixed(6) : '', c ? c[0].toFixed(6) : '', contorno, r.cultura, dec(lerNumero(r.areaHa)), nomeTipo(r.tipo), r.alvo, prods,
      dec(lerNumero(r.taxa), 1), dec(volumeCalda(r), 1), dec(lerNumero(r.alturaVoo), 1), dec(cl.temp, 1), dec(cl.ur, 0), dec(cl.vento, 1), cl.dir,
      cl.fonte === 'previsao' ? 'Previsão (Open-Meteo)' : cl.fonte === 'campo' ? 'Medido no campo' : '',
      r.droneNome, r.droneAnac, r.ponta, r.piloto, r.receita, r.obs].map(csvCampo).join(';');
  });
  return '﻿' + [cab.map(csvCampo).join(';'), ...linhas].join('\r\n') + '\r\n';
}
