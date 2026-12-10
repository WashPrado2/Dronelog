/* Cloudflare Pages: /api/pagamento usa a mesma função da pasta netlify/ */
import handler from '../../netlify/functions/pagamento.mjs';
import { definirAmbiente } from '../../netlify/lib/ambiente.mjs';
import { lerSituacao } from '../../netlify/lib/situacao.mjs';
import { json } from '../../netlify/lib/loja.mjs';

export const onRequest = async (context) => {
  definirAmbiente(context.env);
  if (context.request.method === 'POST') {
    // Pedidos pausados no painel: não abre pagamento novo
    const s = await lerSituacao(context.env);
    if (!s.abertos) return json(503, { erro: 'pausa', mensagem: s.mensagem });
  }
  return handler(context.request);
};
