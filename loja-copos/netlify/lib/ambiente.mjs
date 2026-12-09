/* =====================================================================
   Variáveis de ambiente (tokens do Mercado Pago e do Melhor Envio).
   Na Cloudflare Pages elas chegam junto com cada pedido (context.env);
   na Netlify ficam em process.env. Assim o mesmo código roda nas duas.
   ===================================================================== */
let atual = null;

export const definirAmbiente = (env) => { atual = env || null; };

export const amb = (nome) => {
  let v = atual && atual[nome] != null ? atual[nome] : undefined;
  if (v == null && typeof process !== 'undefined' && process.env) v = process.env[nome];
  return v == null ? '' : String(v).trim();
};
