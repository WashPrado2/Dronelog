/* =====================================================================
   PEDIDOS ABERTOS OU PAUSADOS — guardado no Cloudflare KV
   O painel (painel.html → /api/painel) grava; o site (/api/status) e o
   pagamento leem. Sem o KV ligado, vale o config.js (pedidos.abertos).

   Cloudflare Pages → Settings → Bindings → KV namespace:
     LOJA          o espaço KV da loja (Workers KV → Create namespace)
   Cloudflare Pages → Settings → Variables and Secrets (tipo Secret):
     ADMIN_SENHA   a senha do painel, com pelo menos 8 caracteres
   ===================================================================== */
import { C } from './loja.mjs';

const CHAVE = 'pedidos';
const CP = C.pedidos || {};
export const MSG_PADRAO = CP.mensagemPausa || 'Estamos com os pedidos pausados no momento. Voltamos em breve!';

export const limparMensagem = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 200);

/* { abertos, mensagem, atualizado, armazenamento } */
export async function lerSituacao(env) {
  const base = { abertos: CP.abertos !== false, mensagem: MSG_PADRAO, atualizado: null, armazenamento: !!(env && env.LOJA) };
  if (!base.armazenamento) return base;
  try {
    const s = await env.LOJA.get(CHAVE, 'json');
    if (s) {
      if (s.mensagem) base.mensagem = limparMensagem(s.mensagem) || MSG_PADRAO;
      if (s.abertos === false) base.abertos = false;
      base.atualizado = s.atualizado || null;
    }
  } catch { /* KV fora do ar: continua aberto, como no config.js */ }
  return base;
}

export async function gravarSituacao(env, abertos, mensagem) {
  await env.LOJA.put(CHAVE, JSON.stringify({ abertos: !!abertos, mensagem: limparMensagem(mensagem) || MSG_PADRAO, atualizado: new Date().toISOString() }));
}
