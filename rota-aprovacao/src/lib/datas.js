// Datas no fuso do aparelho, no formato AAAA-MM-DD.

export function hojeISO(d = new Date()) {
  const a = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${a}-${m}-${dia}`;
}

export function deISO(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d, 12, 0, 0);
}

export function somarDias(iso, n) {
  const d = deISO(iso);
  d.setDate(d.getDate() + n);
  return hojeISO(d);
}

export function diferencaDias(isoA, isoB) {
  return Math.round((deISO(isoB) - deISO(isoA)) / 86400000);
}

/** Segunda-feira da semana da data (a semana de estudos começa na segunda). */
export function segundaDaSemana(iso) {
  const d = deISO(iso);
  const dia = d.getDay(); // 0 = domingo
  const voltar = dia === 0 ? 6 : dia - 1;
  return somarDias(iso, -voltar);
}

export const DIAS_SEMANA = [
  { id: 1, curto: "Seg", nome: "Segunda", ics: "MO" },
  { id: 2, curto: "Ter", nome: "Terça", ics: "TU" },
  { id: 3, curto: "Qua", nome: "Quarta", ics: "WE" },
  { id: 4, curto: "Qui", nome: "Quinta", ics: "TH" },
  { id: 5, curto: "Sex", nome: "Sexta", ics: "FR" },
  { id: 6, curto: "Sáb", nome: "Sábado", ics: "SA" },
  { id: 0, curto: "Dom", nome: "Domingo", ics: "SU" },
];

/** Data (ISO) do dia da semana `dia` (0=dom…6=sáb) na semana que começa em `segunda`. */
export function dataDoDia(segunda, dia) {
  return somarDias(segunda, dia === 0 ? 6 : dia - 1);
}
