/* =====================================================================
   Recalcula um pedido no servidor a partir do catálogo e do config.js.
   Nada do que vem do navegador é usado como preço: só ids, quantidades,
   CEP e escolhas. Assim ninguém consegue pagar menos alterando a página.
   ===================================================================== */
import { C, frete, getProduto, preco, modoLabel, round2, digits, brl, prazoTexto } from './loja.mjs';
import { cotarMelhorEnvio } from './melhorenvio.mjs';

export class ErroPedido extends Error {
  constructor(codigo, mensagem, status = 409) { super(mensagem); this.codigo = codigo; this.status = status; }
}

const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

/* Opções de frete exatamente como o site mostra (mesma ordem e frete grátis) */
async function opcoesFrete(cep, qtd, subtotal, aceitarTabela) {
  const F = C.frete || {};
  const k = frete._calc;
  const uf = frete.ufDoCep(cep);
  if (!uf) throw new ErroPedido('cep', 'CEP inválido.', 400);
  const local = k.opcaoLocal(cep, qtd);
  const base = local ? [local] : [];
  const tabela = () => { const t = k.opcaoTabela(uf, qtd); return t ? [t] : []; };
  if (local && F.local.exclusivo) return [k.aplicarGratis(base, subtotal)];
  const listas = [];
  if (F.modo === 'melhorenvio') {
    try {
      const reais = k.ajustarCotacao(await cotarMelhorEnvio({
        cepOrigem: F.cepOrigem, cepDestino: cep, quantidade: qtd,
        valorUnitario: round2(subtotal / Math.max(1, qtd)), pacote: F.pacote
      }));
      if (reais.length) listas.push(base.concat(reais));
    } catch { /* usa a tabela, como o site */ }
  }
  if (!listas.length || aceitarTabela) listas.push(base.concat(tabela()));
  return listas.map((l) => k.aplicarGratis(l, subtotal).sort((a, b) => a.valor - b.valor));
}

export async function calcularPedido(body) {
  const itensIn = Array.isArray(body.itens) ? body.itens.slice(0, 20) : [];
  if (!itensIn.length) throw new ErroPedido('vazio', 'A sacola está vazia.', 400);
  const pctPix = +C.descontoPix || 0;
  const comDescontoPix = body.metodo === 'pix' && pctPix > 0;

  /* Itens e estoque */
  const usados = {};
  const linhas = itensIn.map((i) => {
    const p = getProduto(i && i.id);
    if (!p) throw new ErroPedido('produto', 'Um dos copos da sacola não está mais no catálogo.');
    const modo = i.modo === 'encomenda' ? 'encomenda' : 'pronta';
    const qtd = Math.round(Number(i.qtd));
    if (!(qtd >= 1 && qtd <= 50)) throw new ErroPedido('quantidade', 'Quantidade inválida.', 400);
    if (modo === 'encomenda' && !p.encomenda) throw new ErroPedido('produto', `${p.nome} não está disponível sob encomenda.`);
    if (modo === 'pronta') {
      usados[p.id] = (usados[p.id] || 0) + qtd;
      if (usados[p.id] > (p.estoque || 0)) throw new ErroPedido('estoque', `${p.nome} tem só ${p.estoque || 0} unidade(s) a pronta entrega.`);
    }
    const unit = preco(p, modo);
    const unitFinal = comDescontoPix ? round2(unit * (1 - pctPix / 100)) : unit;
    return { p, modo, qtd, nome: texto(i.nome, 30), unit, unitFinal };
  });
  const qtdTotal = linhas.reduce((s, l) => s + l.qtd, 0);
  const subtotal = round2(linhas.reduce((s, l) => s + l.unit * l.qtd, 0));
  const desconto = round2(linhas.reduce((s, l) => s + (l.unit - l.unitFinal) * l.qtd, 0));

  /* Presente */
  const P = C.presente || {};
  const presente = !!(P.ativo && body.presente);
  const valorPresente = presente ? round2((+P.valor || 0) * qtdTotal) : 0;

  /* Entrega */
  const cli = body.cliente || {};
  let entrega;
  if (body.recebimento === 'retirada') {
    if (!C.recebimento.retirada.ativo) throw new ErroPedido('entrega', 'Retirada indisponível.', 400);
    entrega = { tipo: 'retirada', valor: 0, nome: 'Retirada', texto: 'Retirada (sem frete)' };
  } else {
    if (!C.recebimento.envio.ativo) throw new ErroPedido('entrega', 'Envio indisponível.', 400);
    const cep = digits(body.cep);
    if (cep.length !== 8) throw new ErroPedido('cep', 'Informe um CEP válido.', 400);
    for (const campo of ['rua', 'numero', 'bairro', 'cidade', 'uf']) {
      if (!texto(cli[campo], 120)) throw new ErroPedido('endereco', 'Endereço incompleto.', 400);
    }
    if ((C.frete || {}).ativo === false) throw new ErroPedido('frete', 'O frete desta loja é combinado no atendimento.', 400);
    const listas = await opcoesFrete(cep, qtdTotal, subtotal, body.freteId === 'tabela');
    const escolhida = listas.map((l) => l.find((o) => o.id === body.freteId)).find(Boolean);
    if (!escolhida) throw new ErroPedido('frete', 'O valor do frete mudou. Confira a opção escolhida e tente de novo.');
    entrega = {
      tipo: 'envio', valor: escolhida.valor, nome: escolhida.nome, prazo: escolhida.prazo,
      texto: `${escolhida.valor === 0 ? 'Grátis' : brl(escolhida.valor)} — ${escolhida.nome}, ${prazoTexto(escolhida)}`
    };
  }

  const total = round2(subtotal - desconto + valorPresente + entrega.valor);
  return { linhas, qtdTotal, subtotal, desconto, comDescontoPix, presente, valorPresente, entrega, total };
}
