/* =====================================================================
   FUNÇÃO DE FRETE (Netlify Functions) — cotação real pelo Melhor Envio
   O site chama /api/frete. O token fica guardado com segurança nas
   variáveis de ambiente da hospedagem (Cloudflare Pages ou Netlify),
   nunca no site.

   Variáveis de ambiente (Cloudflare Pages → Settings → Variables and Secrets,
   ou Netlify → Project configuration → Environment variables):
     MELHOR_ENVIO_TOKEN      token gerado no painel do Melhor Envio
                             (Integrações → Permissões de acesso), com a
                             permissão "shipping-calculate"           [obrigatória]
     MELHOR_ENVIO_EMAIL      e-mail de contato técnico (exigido pela API) [obrigatória]
     MELHOR_ENVIO_CEP_ORIGEM CEP de onde os copos saem (senão usa o config.js)
     MELHOR_ENVIO_AMBIENTE   'sandbox' para testes; vazio = produção
     MELHOR_ENVIO_SERVICOS   opcional: ids dos serviços, ex. '1,2,3,4,17'
     MELHOR_ENVIO_APP        opcional: nome da aplicação (padrão 'Loja')
   ===================================================================== */
import { cotarMelhorEnvio, ErroFrete } from '../lib/melhorenvio.mjs';

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export default async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  let body;
  try { body = await req.json(); } catch { return json(400, { erro: 'Requisição inválida.' }); }
  try {
    const opcoes = await cotarMelhorEnvio(body);
    return json(200, { opcoes });
  } catch (e) {
    return json(e instanceof ErroFrete ? e.status : 500, { erro: e.message });
  }
};
