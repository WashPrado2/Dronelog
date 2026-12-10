/* =====================================================================
   PÁGINA DE PRODUTO  (produto.html?id=...&modo=encomenda)
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util, Cart = L.Cart;
  var FR = L.frete && L.frete.ativo && C.recebimento.envio.ativo ? L.frete : null;
  var PIX = +C.descontoPix || 0;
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

  /* Nome de cada foto (Frente, Verso, Tampa…), quando o catálogo informa */
  var legenda = function (i) { return (p.legendas && p.legendas[i]) || 'Foto ' + (i + 1); };
  var altFoto = function (i) { return p.nome + (p.imagens.length > 1 ? ' — ' + legenda(i).toLowerCase() : ''); };
  var thumbs = p.imagens.length > 1 ? '<div class="gallery-thumbs" role="tablist" aria-label="Fotos">' + p.imagens.map(function (src, i) {
    return '<button type="button" role="tab" aria-label="' + U.esc(legenda(i)) + '" aria-current="' + (i === 0) + '" data-img="' + i + '"><img src="' + U.esc(src) + '" alt="" loading="' + (i ? 'lazy' : 'eager') + '"></button>';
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
    '<div class="gallery-main"><img id="main-img" src="' + U.esc(p.imagens[0]) + '" alt="' + U.esc(altFoto(0)) + '" width="900" height="1125">' + (p.legendas && p.imagens.length > 1 ? '<span class="gallery-tag" id="main-tag" aria-hidden="true">' + U.esc(legenda(0)) + '</span>' : '') + '</div></div>' +
    '<div class="p-info">' +
    '<p class="eyebrow">' + U.esc(p.colecao) + '</p>' +
    '<h1>' + U.esc(p.nome) + '</h1>' +
    '<div class="p-price"><strong id="p-price">' + L.fmtBRL(L.preco(p, modo || 'pronta')) + '</strong><span>por copo</span>' +
    (PIX ? '<span class="pix-price">ou <b id="p-pix">' + L.fmtBRL(L.preco(p, modo || 'pronta') * (1 - PIX / 100)) + '</b> no Pix</span>' : '') + '</div>' +
    '<p class="p-desc">' + U.esc(p.descricao) + '</p>' +
    (modo ? (
      '<span class="field-label">Como você quer o seu?</span>' + modes + nameField +
      '<span class="field-label">Quantidade</span>' +
      '<div class="p-actions">' +
      '<div class="stepper" role="group" aria-label="Quantidade"><button type="button" data-step="-1" aria-label="Diminuir">' + L.icon('minus') + '</button>' +
      '<input id="qtd" type="number" inputmode="numeric" min="1" value="1" aria-label="Quantidade"><button type="button" data-step="1" aria-label="Aumentar">' + plus + '</button></div>' +
      '<button type="button" class="btn btn-dark btn-lg" id="add-btn">' + L.icon('bag') + '<span>Adicionar à sacola</span></button>' +
      '<button type="button" class="btn btn-ghost btn-lg" id="buy-btn">Comprar agora</button>' +
      '</div><p class="field-hint" id="stock-hint" aria-live="polite"></p>' +
      (FR ? '<div class="ship-calc">' +
        '<label class="field-label" for="calc-cep">' + L.icon('truck') + 'Calcular frete e prazo</label>' +
        '<div class="ship-calc-row"><input class="field-input" id="calc-cep" inputmode="numeric" autocomplete="postal-code" placeholder="Digite seu CEP" maxlength="9">' +
        '<button type="button" class="btn btn-ghost" id="calc-btn">Calcular</button></div>' +
        '<a class="cep-help" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>' +
        '<div id="calc-result" aria-live="polite"></div></div>' : '') +
      '<button type="button" class="share-btn" id="share-btn">' + L.icon('share') + 'Compartilhar este copo</button>'
    ) : (
      '<div class="info-card" style="margin-bottom:20px"><div class="info-row">' + L.icon('info') + '<span>Este modelo esgotou. Que tal criar um copo inspirado nele?</span></div></div>' +
      '<a class="btn btn-dark btn-lg" href="crie-seu-copo.html">Criar meu copo</a>'
    )) +
    '<div class="p-assure">' +
    '<div>' + L.icon('brush') + 'Arte aplicada à mão, peça por peça</div>' +
    '<div data-pag="combinar">' + L.icon('chat') + 'Pedido confirmado direto com a artista pelo WhatsApp</div>' +
    '<div data-pag="online" hidden>' + L.icon('lock') + 'Pague no site com ' + U.esc(L.pagamentoOnline.textoFormas()) + ', pelo Mercado Pago</div>' +
    '<div>' + L.icon('truck') + U.esc(C.recebimento.envio.texto) + '</div>' +
    '</div>' +
    '<div class="accordion">' +
    '<details open><summary>Detalhes do copo' + plus + '</summary><div class="acc-body">' + listHTML(C.copo.detalhes) + '</div></details>' +
    '<details><summary>Prazos e entrega' + plus + '</summary><div class="acc-body">' + listHTML([
      'Pronta entrega: envio em até ' + C.prazos.prontaEntrega + ' dias úteis após a confirmação do pagamento.',
      'Sob encomenda: produção em até ' + C.prazos.encomenda + ' dias úteis após a confirmação do pagamento.',
      (FR ? 'Frete calculado automaticamente pelo CEP, aqui na página e na finalização do pedido.' : 'Frete calculado no atendimento, conforme o CEP.') + (C.recebimento.retirada.ativo ? ' Retirada sem custo disponível.' : '')
    ]) + '<p style="margin-top:12px"><a class="link" href="politicas.html">Trocas, devoluções e entregas</a></p></div></details>' +
    '<details><summary>Cuidados' + plus + '</summary><div class="acc-body">' + listHTML(C.copo.cuidados) + '</div></details>' +
    '</div></div></div>';

  L.textosPagamento(root);

  /* Galeria */
  var main = U.$('#main-img');
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-img]');
    if (!t) return;
    var i = +t.getAttribute('data-img');
    main.src = p.imagens[i];
    main.alt = altFoto(i);
    var tag = U.$('#main-tag');
    if (tag) tag.textContent = legenda(i);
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
      var pausado = !L.pedidos.abertos;
      addBtn.disabled = buyBtn.disabled = noneLeft || pausado;
      hint.classList.toggle('is-pausa', pausado);
      hint.textContent = pausado ? L.pedidos.mensagem : noneLeft ? 'Todas as unidades disponíveis já estão na sua sacola.' :
        (modo === 'pronta' && Cart.usedStock(p.id) ? 'Você já tem ' + Cart.usedStock(p.id) + ' na sacola.' : '');
      U.$('#p-price').textContent = L.fmtBRL(L.preco(p, modo));
      if (PIX) U.$('#p-pix').textContent = L.fmtBRL(L.preco(p, modo) * (1 - PIX / 100));
      if (nomeField) nomeField.hidden = modo !== 'encomenda';
      calcular(true);
    };
    L.onPedidos(sync); // pedidos pausados ou reabertos enquanto a página está aberta

    /* Calculadora de frete */
    var calcCep = U.$('#calc-cep');
    var calcRes = U.$('#calc-result');
    var calcKey = '';
    var calcular = function (silencioso) {
      if (!FR || !calcCep) return;
      var d = U.onlyDigits(calcCep.value);
      if (d.length !== 8) {
        if (!silencioso) calcRes.innerHTML = '<p class="frete-msg is-error">' + L.icon('info') + 'Digite os 8 números do CEP.</p>';
        return;
      }
      var n = parseInt(qtd.value, 10) || 1;
      var key = d + '|' + n + '|' + modo;
      if (silencioso && (key === calcKey || !calcKey)) return;
      calcKey = key;
      if (!FR.ufDoCep(d)) { calcRes.innerHTML = '<p class="frete-msg is-error">' + L.icon('info') + 'Este CEP não parece válido. Confira os números.</p>'; return; }
      L.cliente.set({ cep: d.slice(0, 5) + '-' + d.slice(5) });
      calcRes.innerHTML = '<p class="frete-msg"><span class="spinner" aria-hidden="true"></span>Calculando…</p>';
      var saida = modo === 'encomenda' ? L.datas.encomenda : L.datas.prontaEntrega;
      FR.cotar(d, n, L.preco(p, modo) * n).then(function (r) {
        if (key !== calcKey) return;
        if (!r.opcoes.length) { calcRes.innerHTML = '<p class="frete-msg">' + L.icon('info') + 'Não conseguimos calcular agora. A artista informa o frete no atendimento.</p>'; return; }
        var rows = r.opcoes.map(function (o) {
          return '<li><span><strong>' + U.esc(o.nome) + '</strong><small>Chega até ' + U.fmtDateLong(FR.chegaAte(o, saida)) + '</small></span>' +
            '<span class="' + (o.gratis ? 'is-green' : '') + '">' + FR.valorTexto(o) + '</span></li>';
        });
        if (C.recebimento.retirada.ativo) rows.push('<li><span><strong>Retirada</strong><small>A partir de ' + U.fmtDateLong(saida) + ' · combinada pelo WhatsApp</small></span><span class="is-green">Grátis</span></li>');
        calcRes.innerHTML = '<ul class="ship-list">' + rows.join('') + '</ul>' +
          '<p class="field-hint">Para ' + n + (n === 1 ? ' copo' : ' copos') + (modo === 'encomenda' ? ', contando o prazo de produção' : '') + '.' +
          (FR.gratisAcimaDe ? ' Frete grátis a partir de ' + L.fmtBRL(FR.gratisAcimaDe) + '.' : '') + '</p>';
      }, function () {
        calcRes.innerHTML = '<p class="frete-msg">' + L.icon('info') + 'Não conseguimos calcular agora. A artista informa o frete no atendimento.</p>';
      });
    };
    if (calcCep) {
      var fmtCep = function () {
        var d = U.onlyDigits(calcCep.value).slice(0, 8);
        calcCep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
        return d;
      };
      calcCep.addEventListener('input', function () { if (fmtCep().length === 8) calcular(); });
      calcCep.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); calcular(); } });
      U.$('#calc-btn').addEventListener('click', function () { calcular(); });
      var salvo = L.cliente.get().cep;
      if (salvo) { calcCep.value = salvo; if (fmtCep().length === 8) setTimeout(function () { calcular(); }, 0); }
    }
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

  /* Compartilhar */
  var shareBtn = U.$('#share-btn');
  if (shareBtn) shareBtn.addEventListener('click', function () {
    var data = { title: p.nome + ' · ' + C.marca.nomeCompleto, text: 'Olha esse copo da ' + C.marca.nomeCompleto + ': ' + p.nome, url: location.href };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    L.copiar(location.href).then(function () { L.toast('Link copiado! É só colar e enviar.'); }, function () { L.toast('Copie o link na barra do navegador.'); });
  });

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
