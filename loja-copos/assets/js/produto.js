/* =====================================================================
   PÁGINA DE PRODUTO  (produto.html?id=...&modo=encomenda)
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util, Cart = L.Cart;
  var params = new URLSearchParams(location.search);
  var p = L.getProduto(params.get('id'));
  var root = U.$('#produto');

  if (!p) {
    root.innerHTML = '<div class="not-found"><span class="empty-icon" style="margin:0 auto 16px">' + L.icon('cup') + '</span>' +
      '<h1 style="font-size:2.2rem;margin-bottom:10px">Copo não encontrado</h1>' +
      '<p class="muted" style="margin-bottom:24px">Este modelo pode ter saído do catálogo. Veja os copos disponíveis:</p>' +
      '<div class="btn-row" style="justify-content:center"><a class="btn btn-dark" href="pronta-entrega.html">Pronta entrega</a><a class="btn btn-ghost" href="encomenda.html">Sob encomenda</a></div></div>';
    return;
  }

  document.title = p.nome + ' · ' + C.marca.nomeCompleto;
  var md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', p.resumo || p.descricao);

  var temPronta = p.estoque > 0;
  var temEncomenda = !!p.encomenda;
  var modo = params.get('modo') === 'encomenda' && temEncomenda ? 'encomenda' : (temPronta ? 'pronta' : (temEncomenda ? 'encomenda' : null));
  var crumb = modo === 'encomenda' ? '<a href="encomenda.html">Sob encomenda</a>' : '<a href="pronta-entrega.html">Pronta entrega</a>';

  var thumbs = p.imagens.length > 1 ? '<div class="gallery-thumbs" role="tablist" aria-label="Fotos">' + p.imagens.map(function (src, i) {
    return '<button type="button" role="tab" aria-label="Foto ' + (i + 1) + '" aria-current="' + (i === 0) + '" data-img="' + i + '"><img src="' + U.esc(src) + '" alt=""></button>';
  }).join('') + '</div>' : '';

  var stockText = p.estoque === 1 ? 'Última unidade' : p.estoque + ' disponíveis';
  var modes =
    '<div class="modes" role="radiogroup" aria-label="Como você quer o seu?">' +
    '<label class="mode"><input type="radio" name="modo" value="pronta"' + (temPronta ? '' : ' disabled') + (modo === 'pronta' ? ' checked' : '') + '>' +
    '<span class="mode-radio" aria-hidden="true"></span>' +
    '<span><span class="mode-title">Pronta entrega</span><span class="mode-desc">' + (temPronta ? 'Envio até ' + U.fmtDate(L.datas.prontaEntrega) + ' · ' + L.fmtBRL(L.preco(p, 'pronta')) : 'Esgotado no momento') + '</span></span>' +
    '<span class="mode-side ' + (temPronta ? 'pill-green' : 'pill-soft') + '">' + (temPronta ? stockText : 'Esgotado') + '</span></label>' +
    (temEncomenda ? '<label class="mode"><input type="radio" name="modo" value="encomenda"' + (modo === 'encomenda' ? ' checked' : '') + '>' +
      '<span class="mode-radio" aria-hidden="true"></span>' +
      '<span><span class="mode-title">Sob encomenda</span><span class="mode-desc">Produzido para você · pronto a partir de ' + U.fmtDate(L.datas.encomenda) + '</span></span>' +
      '<span class="mode-side pill-soft">' + C.prazos.encomenda + ' dias úteis</span></label>' : '') +
    '</div>';

  var nameField = C.nomeNaEncomenda ? '<div class="field" id="nome-field" style="margin-bottom:22px"' + (modo === 'encomenda' ? '' : ' hidden') + '>' +
    '<label class="field-label" for="nome-arte">Quer incluir um nome? <span class="opt">(opcional)</span></label>' +
    '<input class="field-input" id="nome-arte" maxlength="30" placeholder="Ex.: Ana Clara" autocomplete="off">' +
    '<span class="field-hint">A artista confirma no atendimento como o nome fica na arte.</span></div>' : '';

  var listHTML = function (arr) { return '<ul>' + arr.map(function (t) { return '<li>' + U.esc(t) + '</li>'; }).join('') + '</ul>'; };
  var plus = L.icon('plus');

  root.innerHTML =
    '<nav class="breadcrumb" aria-label="Você está em"><a href="index.html">Início</a><span aria-hidden="true">/</span>' + crumb + '<span aria-hidden="true">/</span><span>' + U.esc(p.nome) + '</span></nav>' +
    '<div class="product">' +
    '<div class="gallery">' + thumbs +
    '<div class="gallery-main"><img id="main-img" src="' + U.esc(p.imagens[0]) + '" alt="' + U.esc(p.nome) + '" width="900" height="1125"></div></div>' +
    '<div class="p-info">' +
    '<p class="eyebrow">' + U.esc(p.colecao) + '</p>' +
    '<h1>' + U.esc(p.nome) + '</h1>' +
    '<div class="p-price"><strong id="p-price">' + L.fmtBRL(L.preco(p, modo || 'pronta')) + '</strong><span>por copo · frete a combinar</span></div>' +
    '<p class="p-desc">' + U.esc(p.descricao) + '</p>' +
    (modo ? (
      '<span class="field-label">Como você quer o seu?</span>' + modes + nameField +
      '<span class="field-label">Quantidade</span>' +
      '<div class="p-actions">' +
      '<div class="stepper" role="group" aria-label="Quantidade"><button type="button" data-step="-1" aria-label="Diminuir">' + L.icon('minus') + '</button>' +
      '<input id="qtd" type="number" inputmode="numeric" min="1" value="1" aria-label="Quantidade"><button type="button" data-step="1" aria-label="Aumentar">' + plus + '</button></div>' +
      '<button type="button" class="btn btn-dark btn-lg" id="add-btn">' + L.icon('bag') + '<span>Adicionar à sacola</span></button>' +
      '<button type="button" class="btn btn-ghost btn-lg" id="buy-btn">Comprar agora</button>' +
      '</div><p class="field-hint" id="stock-hint" aria-live="polite"></p>'
    ) : (
      '<div class="info-card" style="margin-bottom:20px"><div class="info-row">' + L.icon('info') + '<span>Este modelo esgotou. Que tal criar um copo inspirado nele?</span></div></div>' +
      '<a class="btn btn-dark btn-lg" href="crie-seu-copo.html">Criar meu copo</a>'
    )) +
    '<div class="p-assure">' +
    '<div>' + L.icon('brush') + 'Arte aplicada à mão, peça por peça</div>' +
    '<div>' + L.icon('chat') + 'Pedido confirmado direto com a artista pelo WhatsApp</div>' +
    '<div>' + L.icon('truck') + U.esc(C.recebimento.envio.texto) + '</div>' +
    '</div>' +
    '<div class="accordion">' +
    '<details open><summary>Detalhes do copo' + plus + '</summary><div class="acc-body">' + listHTML(C.copo.detalhes) + '</div></details>' +
    '<details><summary>Prazos e entrega' + plus + '</summary><div class="acc-body">' + listHTML([
      'Pronta entrega: envio em até ' + C.prazos.prontaEntrega + ' dias úteis após a confirmação do pagamento.',
      'Sob encomenda: produção em até ' + C.prazos.encomenda + ' dias úteis após a confirmação do pagamento.',
      'Frete calculado no atendimento, conforme o CEP.' + (C.recebimento.retirada.ativo ? ' Retirada disponível.' : '')
    ]) + '</div></details>' +
    '<details><summary>Cuidados' + plus + '</summary><div class="acc-body">' + listHTML(C.copo.cuidados) + '</div></details>' +
    '</div></div></div>';

  /* Galeria */
  var main = U.$('#main-img');
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-img]');
    if (!t) return;
    main.src = p.imagens[+t.getAttribute('data-img')];
    U.$$('[data-img]', root).forEach(function (b) { b.setAttribute('aria-current', String(b === t)); });
  });

  if (modo) {
    var qtd = U.$('#qtd');
    var hint = U.$('#stock-hint');
    var addBtn = U.$('#add-btn');
    var buyBtn = U.$('#buy-btn');
    var nomeField = U.$('#nome-field');
    var nomeInput = U.$('#nome-arte');

    var limit = function () {
      return modo === 'pronta' ? Math.max(0, p.estoque - Cart.usedStock(p.id)) : 50;
    };
    var sync = function () {
      var max = limit();
      var v = Math.max(1, Math.min(parseInt(qtd.value, 10) || 1, Math.max(1, max)));
      qtd.value = v;
      qtd.max = Math.max(1, max);
      U.$('[data-step="-1"]', root).disabled = v <= 1;
      U.$('[data-step="1"]', root).disabled = v >= max;
      var noneLeft = modo === 'pronta' && max <= 0;
      addBtn.disabled = buyBtn.disabled = noneLeft;
      hint.textContent = noneLeft ? 'Todas as unidades disponíveis já estão na sua sacola.' :
        (modo === 'pronta' && Cart.usedStock(p.id) ? 'Você já tem ' + Cart.usedStock(p.id) + ' na sacola.' : '');
      U.$('#p-price').textContent = L.fmtBRL(L.preco(p, modo));
      if (nomeField) nomeField.hidden = modo !== 'encomenda';
    };
    root.addEventListener('change', function (e) {
      if (e.target.name === 'modo') {
        modo = e.target.value;
        var url = new URL(location.href);
        if (modo === 'encomenda') url.searchParams.set('modo', 'encomenda'); else url.searchParams.delete('modo');
        history.replaceState(null, '', url);
        sync();
      }
    });
    root.addEventListener('click', function (e) {
      var s = e.target.closest('[data-step]');
      if (s) { qtd.value = (parseInt(qtd.value, 10) || 1) + parseInt(s.getAttribute('data-step'), 10); sync(); }
    });
    qtd.addEventListener('change', sync);
    var add = function () {
      var r = Cart.add({ id: p.id, modo: modo, qtd: qtd.value, nome: modo === 'encomenda' && nomeInput ? nomeInput.value : '' });
      if (!r.ok) { L.toast('Não há mais unidades disponíveis deste copo.'); return false; }
      if (r.clamped) L.toast('Adicionamos as unidades que ainda estavam disponíveis.');
      qtd.value = 1;
      return true;
    };
    addBtn.addEventListener('click', function () { if (add()) L.openCart(); });
    buyBtn.addEventListener('click', function () { if (add()) location.href = 'sacola.html'; });
    Cart.on(sync);
    sync();
  }

  /* Relacionados */
  var rel = L.produtos.filter(function (x) { return x.id !== p.id; }).slice(0, 4);
  if (rel.length) {
    U.$('#relacionados').hidden = false;
    var rg = U.$('#rel-grid');
    rg.innerHTML = rel.map(function (x) { return L.cardProduto(x, x.estoque > 0 ? 'pronta' : 'encomenda'); }).join('');
    L.reveal(rg);
  }

  /* Dados estruturados para buscadores */
  var ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: p.nome, description: p.descricao,
    image: p.imagens.map(function (i) { return new URL(i, location.href).href; }),
    brand: { '@type': 'Brand', name: C.marca.nomeCompleto },
    offers: { '@type': 'Offer', priceCurrency: 'BRL', price: L.preco(p, 'pronta').toFixed(2), availability: p.estoque > 0 ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder' }
  });
  document.head.appendChild(ld);
})();
