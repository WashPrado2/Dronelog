// Ícones do mapa desenhados em canvas (não dependem de fontes do estilo do mapa).
// O nome da imagem descreve o desenho, ex.: "poi|⛽|#0b9e6f|5,79" ou "user|38" ou "pin|B|#d93025".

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

function drawUser(nav) {
  const s = nav ? 46 : 30;
  const { c, ctx } = canvas(s, s);
  const r = s / 2;
  if (nav) {
    // seta de navegação
    ctx.beginPath();
    ctx.moveTo(r, 3);
    ctx.lineTo(s - 7, s - 5);
    ctx.lineTo(r, s - 13);
    ctx.lineTo(7, s - 5);
    ctx.closePath();
    ctx.fillStyle = '#1a73e8';
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(26,115,232,.18)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(r, r, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#1a73e8';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    // pequeno indicador de direção
    ctx.beginPath();
    ctx.moveTo(r, 1);
    ctx.lineTo(r + 5, 8);
    ctx.lineTo(r - 5, 8);
    ctx.closePath();
    ctx.fillStyle = '#1a73e8';
    ctx.fill();
  }
  return c;
}

/** Gera a imagem pedida pelo mapa (evento styleimagemissing). */
export function createImage(id) {
  const parts = id.split('|');
  let c;
  if (parts[0] === 'poi') c = drawPoi(parts[1], parts[2], parts[3] || '');
  else if (parts[0] === 'pin') c = drawPin(parts[1], parts[2]);
  else if (parts[0] === 'user') c = drawUser(parts[1] === 'nav');
  else return null;
  const ctx = c.getContext('2d');
  return { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data, pixelRatio: PR };
}

export const poiIcon = (emoji, color, label = '') => `poi|${emoji}|${color}|${label}`;
