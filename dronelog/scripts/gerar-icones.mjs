// Gera os ícones PNG do app a partir de public/logo.svg (usa o Chromium do Playwright).
// Uso: npm run icones
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

// o Playwright fica instalado fora do projeto (require acha pelo NODE_PATH)
const { chromium } = createRequire(import.meta.url)('playwright');

const svg = await readFile(new URL('../public/logo.svg', import.meta.url), 'utf8');
const semCantos = svg.replace('rx="14"', 'rx="0"');
const alvos = [
  ['icon-192.png', 192, svg, 0],
  ['icon-512.png', 512, svg, 0],
  ['apple-touch-icon.png', 180, semCantos, 0],
  ['favicon-64.png', 64, svg, 0],
  // "maskable": o Android corta as bordas; o desenho fica no miolo (80%)
  ['icon-maskable-512.png', 512, semCantos, 0.14],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [nome, tam, conteudo, margem] of alvos) {
  const m = Math.round(tam * margem);
  await page.setViewportSize({ width: tam, height: tam });
  await page.setContent(`<html><body style="margin:0;background:${margem ? '#123a26' : 'transparent'}">
    <div style="width:${tam - 2 * m}px;height:${tam - 2 * m}px;margin:${m}px">${conteudo.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`);
  await page.screenshot({ path: new URL(`../public/${nome}`, import.meta.url).pathname, omitBackground: !margem });
  console.log('ok', nome);
}
await browser.close();
