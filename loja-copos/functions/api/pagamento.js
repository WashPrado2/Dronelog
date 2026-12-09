/* Cloudflare Pages: /api/pagamento usa a mesma função da pasta netlify/ */
import handler from '../../netlify/functions/pagamento.mjs';
import { definirAmbiente } from '../../netlify/lib/ambiente.mjs';

export const onRequest = (context) => {
  definirAmbiente(context.env);
  return handler(context.request);
};
