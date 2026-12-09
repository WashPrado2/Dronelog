/* =====================================================================
   CONFIRMAÇÃO DO PAGAMENTO  (pedido.html)
   O Mercado Pago devolve o cliente para cá. A situação do pagamento é
   conferida no servidor (nunca só pelo endereço da página).
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util, Cart = L.Cart;
  var root = U.$('#pedido-root');
  var q = new URLSearchParams(location.search);
  var exemplo = location.hash === '#exemplo';
  var pagId = q.get('payment_id') || q.get('collection_id') || '';
  var statusUrl = q.get('status') || q.get('collection_status') || '';
  var ref = q.get('external_reference') || '';
  var salvo = U.store('loja:pedido:v1') || {};
  if (ref && salvo.codigo && salvo.codigo !== ref) salvo = {};
  var combinarOk = (C.mercadoPago || {}).combinarPeloWhatsApp !== false;

  function forma(info) {
    if (!info) return '';
    if (info.tipo === 'credit_card') return 'cartão de crédito' + (info.parcelas > 1 ? ' em ' + info.parcelas + 'x' : '');
    if (info.tipo === 'debit_card') return 'cartão de débito';
    if (info.metodo === 'pix') return 'Pix';
    if (info.tipo === 'ticket') return 'boleto';
    if (info.tipo === 'account_money') return 'saldo do Mercado Pago';
    return '';
  }

  function mensagem(info, situacao) {
    var codigo = (info && info.codigo) || salvo.codigo || ref;
    var linha = '*Pagamento no site:* ' + situacao + (forma(info) ? ' — ' + forma(info) : '') + (pagId ? ' — ID Mercado Pago ' + pagId : '');
    if (salvo.texto) return salvo.texto + '\n' + linha;
    return 'Olá! Fiz um pedido pelo site ✨\n*Pedido ' + codigo + '*\n' + linha;
  }

  function botaoAviso(texto) {
    var wa = C.previa ? null : L.whatsappUrl(texto);
    return wa
      ? '<a class="btn btn-dark" href="' + wa + '" target="_blank" rel="noopener">' + L.icon('whatsapp') + 'Avisar a artista</a>'
      : '<button type="button" class="btn btn-dark" data-msg>' + L.icon('chat') + 'Avisar a artista</button>';
  }

  function render(st, info) {
    info = info || {};
    var codigo = info.codigo || salvo.codigo || ref;
    var valor = info.valor != null ? info.valor : salvo.total;
    var chip = codigo ? '<span class="code-chip">' + L.icon('sparkle') + 'Pedido ' + U.esc(codigo) + '</span>' : '';
    var html, texto = '';

    if (st === 'carregando') {
      html = '<div class="success"><span class="spinner spinner-lg" aria-hidden="true"></span><h1 class="pedido-title">Confirmando o seu pagamento…</h1><p>Só um instante.</p></div>';
    } else if (st === 'approved') {
      texto = mensagem(info, 'APROVADO ✅');
      html = '<div class="success">' + (exemplo ? '<p class="pedido-exemplo">Tela de exemplo</p><br>' : '') +
        '<span class="dlg-icon is-success">' + L.icon('check') + '</span>' +
        '<h1 class="pedido-title">Pagamento aprovado!</h1>' +
        '<p>Recebemos o seu pagamento' + (valor != null ? ' de <strong>' + L.fmtBRL(+valor) + '</strong>' : '') + (forma(info) ? ' no ' + U.esc(forma(info)) : '') +
        '. Seu pedido está confirmado e a artista já pode começar.</p>' + chip +
        '<p class="pedido-next">Para agilizar, envie também o resumo do pedido para a artista. Ela vai falar com você pelo WhatsApp sobre a produção e o envio.</p>' +
        '<div class="btn-row">' + botaoAviso(texto) + '<a class="btn btn-ghost" href="index.html">Voltar para a loja</a></div></div>';
    } else if (st === 'pending' || st === 'in_process' || st === 'authorized') {
      texto = mensagem(info, 'aguardando confirmação');
      html = '<div class="success">' +
        '<span class="dlg-icon">' + L.icon('clock') + '</span>' +
        '<h1 class="pedido-title">Pagamento em processamento</h1>' +
        '<p>O Mercado Pago ainda está confirmando o seu pagamento. Pix costuma ser confirmado em segundos; cartão em análise, em até 2 dias; boleto, em até 3 dias úteis. Assim que for aprovado, seu pedido segue para a produção.</p>' + chip +
        '<div class="btn-row"><button type="button" class="btn btn-dark" data-reload>' + L.icon('clock') + 'Ver a situação de novo</button>' + botaoAviso(texto).replace('btn btn-dark', 'btn btn-ghost') + '</div></div>';
    } else if (st === 'nenhum') {
      html = '<div class="success"><span class="dlg-icon">' + L.icon('info') + '</span>' +
        '<h1 class="pedido-title">Nenhum pagamento por aqui</h1>' +
        '<p>Esta página mostra a confirmação depois que você paga um pedido no site.</p>' +
        '<div class="btn-row"><a class="btn btn-dark" href="sacola.html">Ir para a sacola</a><a class="btn btn-ghost" href="index.html">Voltar para a loja</a></div></div>';
    } else {
      html = '<div class="success"><span class="dlg-icon">' + L.icon('info') + '</span>' +
        '<h1 class="pedido-title">O pagamento não foi concluído</h1>' +
        '<p>Nenhum valor foi cobrado e os seus copos continuam na sacola. Você pode tentar de novo com outra forma de pagamento' + (combinarOk ? ' ou combinar o pagamento direto com a artista' : '') + '.</p>' +
        '<div class="btn-row"><a class="btn btn-dark" href="sacola.html">' + L.icon('lock') + 'Tentar pagar de novo</a>' +
        (combinarOk ? '<a class="btn btn-ghost" href="sacola.html#combinar">Combinar com a artista</a>' : '') + '</div></div>';
    }
    root.innerHTML = html;

    var rl = U.$('[data-reload]', root);
    if (rl) rl.addEventListener('click', function () { location.reload(); });
    var bm = U.$('[data-msg]', root);
    if (bm) bm.addEventListener('click', function () { (C.previa ? L.mostrarEnvioPrevia : L.mostrarEnvioManual)(texto); });

    /* Pedido feito: esvazia a sacola (exceto quando o pagamento falhou) */
    if (st === 'approved' || st === 'pending' || st === 'in_process' || st === 'authorized') {
      if (Cart.items.length) Cart.clear();
      document.title = (st === 'approved' ? 'Pagamento aprovado' : 'Pagamento em processamento') + ' · ' + C.marca.nomeCompleto;
    }
  }

  if (exemplo) {
    render('approved', { codigo: salvo.codigo || 'ORB-EXEMPLO', valor: salvo.total != null ? salvo.total : 337.7 });
  } else if (/^\d+$/.test(pagId)) {
    render('carregando');
    fetch(((C.mercadoPago || {}).endpoint || '/api/pagamento') + '?id=' + encodeURIComponent(pagId), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { render(j.status, j); })
      .catch(function () {
        /* Sem resposta do servidor: usa a situação informada no retorno */
        render(statusUrl === 'approved' ? 'pending' : (statusUrl || 'failure'), { codigo: ref });
      });
  } else if (statusUrl) {
    render(statusUrl === 'null' ? 'failure' : (statusUrl === 'approved' ? 'pending' : statusUrl), { codigo: ref });
  } else {
    render('nenhum');
  }
})();
