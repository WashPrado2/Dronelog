/* Cloudflare Pages: /api/status diz ao site se os pedidos estão abertos */
import { lerSituacao } from '../../netlify/lib/situacao.mjs';
import { json } from '../../netlify/lib/loja.mjs';

export const onRequestGet = async ({ env }) => {
  const s = await lerSituacao(env);
  return json(200, { abertos: s.abertos, mensagem: s.mensagem });
};
