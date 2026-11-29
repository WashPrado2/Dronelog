// Gera um arquivo .ics com um lembrete semanal recorrente (abre no calendário do celular).

function escapar(texto) {
  return String(texto || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function dobrar(linha) {
  // linhas de no máximo 75 caracteres, continuação começa com espaço
  const partes = [];
  let resto = linha;
  while (resto.length > 75) {
    partes.push(resto.slice(0, 75));
    resto = " " + resto.slice(75);
  }
  partes.push(resto);
  return partes.join("\r\n");
}

function carimboUTC(d) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * @param {object} o
 * @param {string} o.titulo
 * @param {string} o.descricao
 * @param {string} o.hora "HH:MM"
 * @param {string[]} o.dias códigos BYDAY: MO, TU, WE, TH, FR, SA, SU
 * @param {string} o.inicioISO data inicial AAAA-MM-DD
 * @param {number} o.duracaoMin
 * @param {string} [o.url]
 */
export function gerarICS({ titulo, descricao, hora = "19:00", dias, inicioISO, duracaoMin = 60, url, agora = new Date() }) {
  if (!dias?.length) throw new Error("Escolha ao menos um dia da semana.");
  const [h, m] = hora.split(":").map(Number);
  if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) throw new Error("Horário inválido.");
  const data = inicioISO.replace(/-/g, "");
  const ini = `${data}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
  const fimMin = h * 60 + m + duracaoMin;
  const fimH = Math.min(23, Math.floor(fimMin / 60));
  const fimM = fimH === 23 && fimMin >= 24 * 60 ? 59 : fimMin % 60;
  const fim = `${data}T${String(fimH).padStart(2, "0")}${String(fimM).padStart(2, "0")}00`;
  const uid = `lembrete-${data}-${dias.join("")}-${h}${m}@rota-aprovacao`;
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rota da Aprovacao//Lembretes//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${carimboUTC(agora)}`,
    `DTSTART:${ini}`,
    `DTEND:${fim}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${dias.join(",")}`,
    `SUMMARY:${escapar(titulo)}`,
    `DESCRIPTION:${escapar(descricao)}`,
    ...(url ? [`URL:${url}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapar(titulo)}`,
    "TRIGGER:-PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}
