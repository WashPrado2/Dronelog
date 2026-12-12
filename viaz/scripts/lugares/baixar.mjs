// Coloca a base própria de lugares e endereços dentro do site, na hora do build da Vercel.
// A base é montada todo mês pelo GitHub Actions (.github/workflows/lugares.yml) e fica na release "lugares-br".
// Se não der para baixar, o site sai sem ela e a busca continua funcionando só com o mapa aberto.
//
// Uso: node scripts/lugares/baixar.mjs dist/lugares

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const destino = path.resolve(process.argv[2] || 'dist/lugares');
const repo = process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
  ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`
  : 'WashPrado2/Dronelog';
const url = process.env.LUGARES_TAR_URL || `https://github.com/${repo}/releases/download/lugares-br/lugares-br.tar`;

async function main() {
  const t0 = Date.now();
  const tmp = path.join(os.tmpdir(), `lugares-${process.pid}.tar`);
  const r = await fetch(url, { signal: AbortSignal.timeout(6 * 60 * 1000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  const mb = fs.statSync(tmp).size / 1e6;
  fs.rmSync(destino, { recursive: true, force: true });
  fs.mkdirSync(destino, { recursive: true });
  execFileSync('tar', ['-xf', tmp, '-C', destino], { stdio: 'inherit' });
  fs.rmSync(tmp, { force: true });
  const idx = JSON.parse(fs.readFileSync(path.join(destino, 'index.json'), 'utf8'));
  console.log(`[lugares] base ${idx.v}: ${Object.keys(idx.t).length} pedaços, ${mb.toFixed(0)} MB, em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

main().catch((e) => {
  fs.rmSync(destino, { recursive: true, force: true });
  console.warn(`[lugares] sem a base própria neste build (${e.message}). A busca usa só o mapa aberto.`);
});
