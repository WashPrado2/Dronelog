/* =====================================================================
   VITRINES: página inicial, pronta entrega e sob encomenda
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util;
  var page = document.body.getAttribute('data-page');

  /* ---------- Página inicial ---------- */
  if (page === 'home') {
    var featured = U.$('#featured-grid');
    if (featured) {
      var list = L.produtos.filter(function (p) { return p.destaque; });
      list.sort(function (a, b) { return (b.estoque > 0) - (a.estoque > 0); });
      featured.innerHTML = list.slice(0, 4).map(function (p) {
        return L.cardProduto(p, p.estoque > 0 ? 'pronta' : 'encomenda');
      }).join('');
      L.reveal(featured);
    }
    var faqFrete = U.$('#faq-frete');
    var F = C.frete || {};
    if (faqFrete && (F.ativo === false || !C.recebimento.envio.ativo)) {
      faqFrete.textContent = C.recebimento.envio.ativo
        ? 'Sim. O frete é calculado no atendimento, de acordo com o seu CEP e a quantidade de copos.' + (C.recebimento.retirada.ativo ? ' Também é possível combinar a retirada.' : '')
        : 'No momento os pedidos são retirados pessoalmente, em local e horário combinados pelo WhatsApp.';
    }

    var depo = C.depoimentos || [];
    if (depo.length && U.$('#depoimentos')) {
      U.$('#depoimentos').hidden = false;
      var dg = U.$('#depo-grid');
      dg.innerHTML = depo.map(function (d) {
        return '<figure class="depo" data-reveal><span class="depo-mark" aria-hidden="true">“</span>' +
          '<blockquote>' + U.esc(d.texto) + '</blockquote>' +
          '<figcaption><strong>' + U.esc(d.nome) + '</strong>' + (d.cidade ? ' · ' + U.esc(d.cidade) : '') +
          (d.copo ? '<span>Copo ' + U.esc(d.copo) + '</span>' : '') + '</figcaption></figure>';
      }).join('');
      L.reveal(dg);
    }

    var cuidados = U.$('#faq-cuidados');
    if (cuidados) cuidados.innerHTML = C.copo.cuidados.map(function (c) { return '<li>' + U.esc(c) + '</li>'; }).join('');

    var teaser = U.$('#teaser-cup');
    if (teaser && L.Cup) {
      var hint = teaser.querySelector('.teaser-hint');
      var holder = document.createElement('div');
      teaser.insertBefore(holder, hint);
      var cup = new L.Cup(holder, {
        preenchimento: 'glitter', glitter: ['rose', 'dourado', 'prata'], tampa: 'gelo-luzes',
        texto: 'Seu nome', fonte: 'cursiva', corTexto: '#D9468D', posTexto: 'centro', seed: 23
      });
      var shake = function () { cup.shake(); };
      teaser.addEventListener('click', shake);
      teaser.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shake(); } });
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting) { setTimeout(shake, 450); io.disconnect(); }
        }, { threshold: 0.5 });
        io.observe(teaser);
      }
    }
  }

  /* ---------- Pronta entrega ---------- */
  if (page === 'pronta') {
    var grid = U.$('#grid');
    var chipsBox = U.$('#filters');
    var countEl = U.$('#result-count');
    var soldBox = U.$('#soldout');
    var soldGrid = U.$('#soldout-grid');
    var available = L.produtos.filter(function (p) { return p.estoque > 0; });
    var soldout = L.produtos.filter(function (p) { return !(p.estoque > 0) && p.encomenda; });
    var colecoes = [];
    available.forEach(function (p) { if (colecoes.indexOf(p.colecao) < 0) colecoes.push(p.colecao); });
    var current = 'Todos';

    var draw = function () {
      var items = available.filter(function (p) { return current === 'Todos' || p.colecao === current; });
      grid.innerHTML = items.length
        ? items.map(function (p) { return L.cardProduto(p, 'pronta'); }).join('')
        : '<p class="muted">Nenhum copo nesta coleção no momento.</p>';
      countEl.textContent = items.length === 1 ? '1 copo disponível' : items.length + ' copos disponíveis';
      L.reveal(grid);
    };

    if (colecoes.length > 1) {
      chipsBox.innerHTML = ['Todos'].concat(colecoes).map(function (c) {
        return '<button type="button" class="chip" aria-pressed="' + (c === current) + '" data-col="' + U.esc(c) + '">' + U.esc(c) + '</button>';
      }).join('');
      chipsBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-col]');
        if (!b) return;
        current = b.getAttribute('data-col');
        U.$$('[data-col]', chipsBox).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        draw();
      });
    }

    if (!available.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><span class="empty-icon">' + L.icon('cup') + '</span>' +
        '<p class="empty-title">Tudo vendido por aqui!</p><p class="empty-text">Os copos a pronta entrega esgotaram, mas você pode encomendar o seu ou criar um do zero.</p>' +
        '<div class="btn-row" style="justify-content:center"><a class="btn btn-dark" href="encomenda.html">Ver modelos sob encomenda</a><a class="btn btn-ghost" href="crie-seu-copo.html">Criar meu copo</a></div></div>';
      countEl.textContent = '';
    } else {
      draw();
    }

    if (soldout.length) {
      soldBox.hidden = false;
      soldGrid.innerHTML = soldout.map(function (p) { return L.cardProduto(p, 'pronta'); }).join('');
      L.reveal(soldGrid);
    }
  }

  /* ---------- Sob encomenda ---------- */
  if (page === 'encomenda') {
    var egrid = U.$('#grid');
    var items = L.produtos.filter(function (p) { return p.encomenda; });
    egrid.innerHTML = items.map(function (p) { return L.cardProduto(p, 'encomenda'); }).join('');
    var ecount = U.$('#result-count');
    if (ecount) ecount.textContent = items.length === 1 ? '1 modelo' : items.length + ' modelos';
    var today = U.$('[data-hoje]');
    if (today) today.textContent = U.fmtDate(new Date());
    L.reveal(egrid);
  }
})();
