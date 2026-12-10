// Ícones do mapa desenhados em canvas (não dependem de fontes do estilo do mapa).
// O nome da imagem descreve o desenho, ex.: "poi|⛽|#0b9e6f|5,79" ou "pin|B|#d93025".

const PR = 2; // densidade de pixels

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w * PR;
  c.height = h * PR;
  const ctx = c.getContext('2d');
  ctx.scale(PR, PR);
  return { c, ctx };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const FONT = '600 12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const EMOJI_FONT = '15px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function drawPoi(emoji, color, label) {
  const d = 26;
  let tw = 0;
  const m = canvas(1, 1).ctx;
  m.font = FONT;
  if (label) tw = Math.ceil(m.measureText(label).width) + 12;
  const w = d + tw + 4, h = d + 4;
  const { c, ctx } = canvas(w, h);
  if (label) {
    roundRect(ctx, d / 2 + 2, 5, d / 2 + tw, d - 6, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, d + 4, h / 2 + 0.5);
  }
  ctx.beginPath();
  ctx.arc(d / 2 + 2, h / 2, d / 2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.font = EMOJI_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, d / 2 + 2, h / 2 + 1);
  return c;
}

function drawPin(text, color) {
  const w = 30, h = 40;
  const { c, ctx } = canvas(w, h);
  ctx.beginPath();
  ctx.moveTo(w / 2, h - 2);
  ctx.bezierCurveTo(4, 24, 2, 18, 2, 14);
  ctx.arc(w / 2, 14, 13, Math.PI, 0);
  ctx.bezierCurveTo(28, 18, 26, 24, w / 2, h - 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, 14.5);
  return c;
}

// Velocímetro (meia-lua com ponteiro): o símbolo de "controle de velocidade" do app.
function drawGauge(ctx, cx, cy, r, color, lw) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * (1 - 0.11), Math.PI * (2 + 0.11));
  ctx.stroke();
  const a = -Math.PI * 0.28;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, lw * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Radar: placa de velocidade (branca com borda vermelha) com o limite; sem limite, velocímetro.
// Radar móvel ganha um selo escuro com tripé.
function drawRadar(limit, variant) {
  const d = 30, pad = 3;
  const w = d + pad * 2, h = d + pad * 2; // simétrico: o mapa centraliza a placa no ponto
  const { c, ctx } = canvas(w, h);
  const cx = pad + d / 2, cy = pad + d / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, d / 2 - 3.3, 0, Math.PI * 2);
  ctx.lineWidth = 4.6;
  ctx.strokeStyle = '#d0101b';
  ctx.stroke();
  if (limit) {
    ctx.fillStyle = '#111111';
    ctx.font = `800 ${limit.length > 2 ? 10.5 : 13}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(limit, cx, cy + 0.8);
  } else {
    drawGauge(ctx, cx, cy + 1.3, 6, '#111111', 2.1);
  }
  if (variant === 'movel') {
    const bx = cx + d / 2 - 4, by = cy + d / 2 - 4;
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by - 3.3); ctx.lineTo(bx - 2.7, by + 3);
    ctx.moveTo(bx, by - 3.3); ctx.lineTo(bx + 2.7, by + 3);
    ctx.moveTo(bx, by - 3.3); ctx.lineTo(bx, by + 3.3);
    ctx.stroke();
  }
  return c;
}

/** Gera a imagem pedida pelo mapa (evento styleimagemissing). */
export function createImage(id) {
  const parts = id.split('|');
  let c;
  if (parts[0] === 'poi') c = drawPoi(parts[1], parts[2], parts[3] || '');
  else if (parts[0] === 'radar') c = drawRadar(parts[1] || '', parts[2] || '');
  else if (parts[0] === 'pin') c = drawPin(parts[1], parts[2]);
  else return null;
  const ctx = c.getContext('2d');
  return { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data, pixelRatio: PR };
}

export const poiIcon = (emoji, color, label = '') => `poi|${emoji}|${color}|${label}`;
/** Ícone de radar no mapa: placa de velocidade com o limite (ou velocímetro se não houver). */
export const radarIcon = (limit, variant = '') => {
  const n = parseInt(limit, 10);
  return `radar|${n > 0 && n < 200 ? n : ''}|${variant}`;
};
