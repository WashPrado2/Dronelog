/* =====================================================================
   Cloudflare Pages: /api/painel — a dona pausa e reabre os pedidos
   POST { senha }                       → só confere a senha e mostra a situação
   POST { senha, abertos, mensagem }    → grava a nova situação
   ===================================================================== */
import { lerSituacao, gravarSituacao } from '../../netlify/lib/situacao.mjs';
import { json } from '../../netlify/lib/loja.mjs';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* Compara sem revelar, pelo tempo de resposta, onde as senhas diferem */
async function senhaCerta(digitada, certa) {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([enc.encode(String(digitada)), enc.encode(certa)].map((x) => crypto.subtle.digest('SHA-256', x)));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let dif = 0;
  for (let i = 0; i < x.length; i++) dif |= x[i] ^ y[i];
  return dif === 0;
}

export const onRequestPost = async ({ request, env }) => {
  const certa = String(env.ADMIN_SENHA || '').trim();
  if (certa.length < 8) return json(503, { erro: 'config', mensagem: 'A senha do painel ainda não chegou ao site. Na Cloudflare, confira o Secret ADMIN_SENHA (pelo menos 8 caracteres, em Production) e publique de novo: Deployments → ⋯ → Retry deployment.' });
  if (!env.LOJA) return json(503, { erro: 'config', mensagem: 'O armazenamento da loja ainda não chegou ao site. Na Cloudflare, confira em Settings → Bindings o KV namespace LOJA e publique de novo: Deployments → ⋯ → Retry deployment.' });

  let body;
  try { body = await request.json(); } catch { return json(400, { erro: 'requisicao', mensagem: 'Requisição inválida.' }); }
  if (!body || typeof body.senha !== 'string' || !(await senhaCerta(body.senha, certa))) {
    await espera(1200); // atrasa quem tenta adivinhar a senha
    return json(401, { erro: 'senha', mensagem: 'Senha incorreta.' });
  }

  if (typeof body.abertos === 'boolean') await gravarSituacao(env, body.abertos, body.mensagem);
  const s = await lerSituacao(env);
  return json(200, { abertos: s.abertos, mensagem: s.mensagem, atualizado: s.atualizado });
};
