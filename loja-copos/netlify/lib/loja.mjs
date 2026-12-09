/* =====================================================================
   Dados da loja no servidor: lê os MESMOS arquivos que o site usa
   (config.js, produtos.js e frete.js), para que preços, estoque e
   frete sejam sempre recalculados aqui, sem confiar no navegador.
   ===================================================================== */
import '../../assets/js/config.js';
import '../../assets/js/produtos.js';
import '../../assets/js/frete.js';

const L = globalThis.LOJA;
export const C = L.config;
export const produtos = L.produtos;
export const frete = L.frete;

export const round2 = (v) => Math.round(v * 100) / 100;
export const digits = (v) => String(v ?? '').replace(/\D+/g, '');
export const getProduto = (id) => produtos.find((p) => p.id === id) || null;
export const preco = (p, modo) => (typeof p.preco === 'number' ? p.preco : modo === 'encomenda' ? C.precos.encomenda : C.precos.prontaEntrega);
export const modoLabel = (modo) => (modo === 'encomenda' ? 'Sob encomenda' : 'Pronta entrega');
export const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');
export const prazoTexto = (o) => {
  const [a, b] = o.prazo;
  return (a === b ? a : `${a} a ${b}`) + (b === 1 ? ' dia útil' : ' dias úteis');
};

/* Aviso por e-mail: o mesmo endereço que o site usa (config.js) */
export const emailEndpoint = () => {
  if (C.formEndpoint) return C.formEndpoint;
  const e = String(C.emailPedidos || '').trim();
  return e ? `https://formsubmit.co/ajax/${e}` : '';
};

export const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
