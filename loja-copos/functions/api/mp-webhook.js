/* Cloudflare Pages: /api/mp-webhook usa a mesma função da pasta netlify/ */
import handler from '../../netlify/functions/mp-webhook.mjs';
import { definirAmbiente } from '../../netlify/lib/ambiente.mjs';

export const onRequest = (context) => {
  definirAmbiente(context.env);
  return handler(context.request);
};
