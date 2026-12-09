// Gera public/data/municipios.json (compacto) a partir da base aberta kelvins/municipios-brasileiros (MIT, dados do IBGE).
// Uso: node scripts/gerar-municipios.mjs [arquivo-local.json]

import { readFile, writeFile, mkdir } from 'node:fs/promises';

const URL_MUN = 'https://raw.githubusercontent.com/kelvins/municipios-brasileiros/main/json/municipios.json';
const UF = { 11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO', 21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA', 31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS', 50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF' };

const src = process.argv[2];
const raw = src ? JSON.parse(await readFile(src, 'utf8')) : await (await fetch(URL_MUN)).json();
const dados = raw
  .map((m) => [
    m.codigo_ibge ?? m.codigoIbge,
    m.nome,
    m.uf || UF[m.codigo_uf ?? m.codigoUf],
    Math.round(m.latitude * 1e4) / 1e4,
    Math.round(m.longitude * 1e4) / 1e4,
    m.capital ? 1 : 0,
  ])
  .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
await mkdir('public/data', { recursive: true });
await writeFile('public/data/municipios.json', JSON.stringify({ fonte: 'IBGE via kelvins/municipios-brasileiros (MIT)', campos: ['ibge', 'nome', 'uf', 'lat', 'lon', 'capital'], dados }));
console.log(`municipios.json: ${dados.length} municípios`);
