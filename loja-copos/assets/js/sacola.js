/* =====================================================================
   SACOLA / FINALIZAR PEDIDO
   Calcula o frete pelo CEP, monta a mensagem do pedido e envia para o
   WhatsApp da loja.
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util, Cart = L.Cart;
  var FR = L.frete && L.frete.ativo ? L.frete : null;
  var PRES = C.presente && C.presente.ativo ? C.presente : null;
  var PIX = +C.descontoPix || 0;
  var root = U.$('#checkout-root');
  var cliente = L.cliente.get();
  var done = false;

  /* Estado do frete: idle | loading | ok | empty | invalid */
  var frete = { cep: '', status: 'idle', opcoes: [], sel: null, fonte: '' };
  var reqId = 0;

  function round2(v) { return Math.round(v * 100) / 100; }
  function isPix(pg) { return /pix/i.test(pg || ''); }

  function emptyState() {
    root.innerHTML = '<div class="success"><span class="empty-icon" style="margin:0 auto 12px">' + L.icon('bag') + '</span>' +
      '<h2 style="font-size:1.9rem;margin-bottom:10px">Sua sacola está vazia</h2>' +
      '<p>Escolha um copo pronto, encomende um modelo do catálogo ou crie o seu do zero.</p>' +
      '<div class="btn-row"><a class="btn btn-dark" href="pronta-entrega.html">Pronta entrega</a><a class="btn btn-ghost" href="encomenda.html">Sob encomenda</a><a class="btn btn-ghost" href="crie-seu-copo.html">Crie seu copo</a></div></div>';
  }

  function field(id, label, opts) {
    opts = opts || {};
    var v = opts.value != null ? opts.value : '';
    return '<div class="field ' + (opts.cls || '') + '">' +
      '<label class="field-label" for="' + id + '">' + label + (opts.req ? ' <span class="req" aria-hidden="true">*</span>' : ' <span class="opt">(opcional)</span>') + '</label>' +
      '<input class="field-input" id="' + id + '" name="' + id + '"' + (opts.type ? ' type="' + opts.type + '"' : '') +
      (opts.auto ? ' autocomplete="' + opts.auto + '"' : '') + (opts.mode ? ' inputmode="' + opts.mode + '"' : '') +
      (opts.max ? ' maxlength="' + opts.max + '"' : '') + (opts.ph ? ' placeholder="' + U.esc(opts.ph) + '"' : '') +
      (opts.req ? ' required aria-required="true"' : '') + ' value="' + U.esc(v) + '">' +
      (opts.hint ? '<span class="field-hint">' + opts.hint + '</span>' : '') +
      '<span class="field-error" id="' + id + '-err">' + (opts.err || 'Preencha este campo.') + '</span></div>';
  }

  /* ------------------------------------------------------------------
     Leitura do formulário e totais
     ------------------------------------------------------------------ */
  function form() { return U.$('#checkout'); }
  function checked(name) { var f = form(); var el = f && f.querySelector('[name="' + name + '"]:checked'); return el ? el.value : ''; }
  function recebimento() { return checked('recebimento'); }
  function pagamento() { return checked('pagamento') || C.pagamentos[0]; }
  function querPresente() { var el = U.$('#presente'); return !!(el && el.checked); }

  /* Data em que o pedido fica pronto para sair (o item mais demorado manda) */
  function saida() {
    var d = [];
    if (Cart.has('pronta')) d.push(L.datas.prontaEntrega);
    if (Cart.has('encomenda')) d.push(L.datas.encomenda);
    return d.reduce(function (a, b) { return b > a ? b : a; }, d[0] || L.datas.prontaEntrega);
  }
  function chegada() {
    if (recebimento() === 'retirada') return saida();
    if (frete.sel) return FR.chegaAte(frete.sel, saida());
    return null;
  }

  function totais() {
    var sub = Cart.subtotal();
    var desc = PIX && isPix(pagamento()) ? round2(sub * PIX / 100) : 0;
    var pres = PRES && querPresente() ? (+PRES.valor || 0) * Cart.count() : 0;
    var fr = null;
    if (recebimento() === 'retirada') fr = 0;
    else if (FR && frete.sel) fr = frete.sel.valor;
    return { sub: sub, desc: desc, pres: pres, frete: fr, total: round2(sub - desc + pres + (fr || 0)) };
  }

  /* ------------------------------------------------------------------
     Frete
     ------------------------------------------------------------------ */
  function calcFrete() {
    if (!FR) return;
    var d = U.onlyDigits(U.$('#cep') ? U.$('#cep').value : '');
    var id = ++reqId;
    frete.cep = d;
    if (d.length !== 8) { frete.status = 'idle'; frete.sel = null; frete.opcoes = []; renderFrete(); renderSummary(); return; }
    if (!FR.ufDoCep(d)) { frete.status = 'invalid'; frete.sel = null; frete.opcoes = []; renderFrete(); renderSummary(); return; }
    frete.status = 'loading';
    renderFrete();
    renderSummary();
    FR.cotar(d, Cart.count(), Cart.subtotal()).then(function (r) {
      if (id !== reqId) return;
      var antes = frete.sel && frete.sel.id;
      frete.opcoes = r.opcoes;
      frete.fonte = r.fonte;
      frete.status = r.opcoes.length ? 'ok' : 'empty';
      frete.sel = r.opcoes.filter(function (o) { return o.id === antes; })[0] || r.opcoes[0] || null;
      renderFrete();
      renderSummary();
    }, function () {
      if (id !== reqId) return;
      frete.status = 'empty'; frete.sel = null; frete.opcoes = [];
      renderFrete();
      renderSummary();
    });
  }

  function renderFrete() {
    var box = U.$('#frete-box');
    if (!box) return;
    var html;
    if (frete.status === 'loading') {
      html = '<p class="frete-msg">' + '<span class="spinner" aria-hidden="true"></span>Calculando o frete…</p>';
    } else if (frete.status === 'invalid') {
      html = '<p class="frete-msg is-error">' + L.icon('info') + 'Este CEP não parece válido. Confira os números.</p>';
    } else if (frete.status === 'empty') {
      html = '<p class="frete-msg">' + L.icon('info') + 'Não conseguimos calcular o frete para este CEP agora. A artista informa o valor no atendimento.</p>';
    } else if (frete.status === 'ok') {
      var s = saida();
      html = '<p class="frete-title">Escolha o frete</p><div class="frete-options" role="radiogroup" aria-label="Opções de frete">' +
        frete.opcoes.map(function (o) {
          return '<label class="frete-opt"><input type="radio" name="frete" value="' + U.esc(o.id) + '"' + (frete.sel && frete.sel.id === o.id ? ' checked' : '') + '>' +
            '<span class="frete-radio" aria-hidden="true"></span>' +
            '<span class="frete-info"><strong>' + U.esc(o.nome) + '</strong>' +
            '<small>' + (o.detalhe ? U.esc(o.detalhe) + ' · ' : '') + FR.prazoTexto(o) + (o.id === 'local' ? '' : ' após a postagem') + '</small>' +
            '<small class="frete-eta">' + L.icon('calendar') + 'Chega até ' + U.fmtDateLong(FR.chegaAte(o, s)) + '</small></span>' +
            '<span class="frete-price' + (o.gratis ? ' is-free' : '') + '">' + (o.gratis ? '<s>' + L.fmtBRL(o.valorOriginal) + '</s>' : '') + FR.valorTexto(o) + '</span></label>';
        }).join('') + '</div>';
    } else {
      html = '<p class="frete-msg">' + L.icon('truck') + 'Digite o CEP para ver na hora o valor e o prazo do frete.</p>';
    }
    box.innerHTML = html;
  }

  /* ------------------------------------------------------------------
     Formulário
     ------------------------------------------------------------------ */
  function renderForm() {
    var rec = [];
    if (C.recebimento.envio.ativo) rec.push({ id: 'envio', t: 'Envio / entrega', d: C.recebimento.envio.texto, i: 'truck' });
    if (C.recebimento.retirada.ativo) rec.push({ id: 'retirada', t: 'Retirada', d: C.recebimento.retirada.texto, i: 'pin' });
    var recSel = cliente.recebimento && rec.some(function (r) { return r.id === cliente.recebimento; }) ? cliente.recebimento : rec[0].id;
    var pagSel = cliente.pagamento && C.pagamentos.indexOf(cliente.pagamento) > -1 ? cliente.pagamento : C.pagamentos[0];
    var cepHint = '<span id="cep-status"></span><a class="cep-help" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>';
    var presTxt = PRES ? (+PRES.valor ? '+ ' + L.fmtBRL(+PRES.valor) + ' por copo' : 'sem custo') : '';

    root.innerHTML =
      '<form class="checkout" id="checkout" novalidate>' +
      '<div>' +
      '<section class="form-block" aria-labelledby="b1"><div class="form-block-head"><span class="num">1</span><div><h2 id="b1">Seus dados</h2><p>Para a artista falar com você.</p></div></div>' +
      '<div class="form-grid cols-2">' +
      field('nome', 'Nome completo', { req: true, auto: 'name', value: cliente.nome, cls: 'span-all', err: 'Informe seu nome.' }) +
      field('whatsapp', 'WhatsApp', { req: true, auto: 'tel', mode: 'tel', ph: '(00) 00000-0000', value: cliente.whatsapp, err: 'Informe um WhatsApp com DDD.' }) +
      field('email', 'E-mail', { type: 'email', auto: 'email', mode: 'email', value: cliente.email, err: 'Confira o e-mail.' }) +
      '</div></section>' +

      '<section class="form-block" aria-labelledby="b2"><div class="form-block-head"><span class="num">2</span><div><h2 id="b2">Entrega</h2><p>' +
      (FR ? 'Digite seu CEP e veja o frete na hora.' : 'O frete é calculado e combinado no atendimento.') + '</p></div></div>' +
      '<div class="choice-grid" role="radiogroup" aria-label="Forma de recebimento">' + rec.map(function (r) {
        return '<label class="choice"><input type="radio" name="recebimento" value="' + r.id + '"' + (r.id === recSel ? ' checked' : '') + '>' +
          '<span class="choice-check">' + L.icon('check') + '</span><span class="choice-title">' + L.icon(r.i) + r.t + '</span><span class="choice-desc">' + U.esc(r.d) + '</span></label>';
      }).join('') + '</div>' +
      '<div class="form-grid cols-3" id="endereco" style="margin-top:20px">' +
      field('cep', 'CEP', { req: true, auto: 'postal-code', mode: 'numeric', ph: '00000-000', max: 9, value: cliente.cep, err: 'Informe um CEP válido.', hint: cepHint }) +
      (FR ? '<div class="span-2 frete-box" id="frete-box" aria-live="polite"></div>' : '') +
      field('rua', 'Rua', { req: true, auto: 'address-line1', value: cliente.rua, cls: 'span-2', err: 'Informe a rua.' }) +
      field('numero', 'Número', { req: true, value: cliente.numero, err: 'Informe o número.' }) +
      field('complemento', 'Complemento', { auto: 'address-line2', value: cliente.complemento, cls: 'span-2' }) +
      field('bairro', 'Bairro', { req: true, value: cliente.bairro, err: 'Informe o bairro.' }) +
      field('cidade', 'Cidade', { req: true, auto: 'address-level2', value: cliente.cidade, cls: 'span-2', err: 'Informe a cidade.' }) +
      field('uf', 'Estado (UF)', { req: true, auto: 'address-level1', max: 2, ph: 'UF', value: cliente.uf, err: 'Informe a UF.' }) +
      '</div></section>' +

      '<section class="form-block" aria-labelledby="b3"><div class="form-block-head"><span class="num">3</span><div><h2 id="b3">Forma de pagamento</h2><p>Você paga só depois que a artista confirmar o pedido.</p></div></div>' +
      '<div class="radio-chips" role="radiogroup" aria-label="Forma de pagamento">' + C.pagamentos.map(function (pg) {
        return '<label class="radio-chip"><input type="radio" name="pagamento" value="' + U.esc(pg) + '"' + (pg === pagSel ? ' checked' : '') + '><span>' + U.esc(pg) +
          (PIX && isPix(pg) ? '<em class="chip-off">' + PIX + '% off</em>' : '') + '</span></label>';
      }).join('') + '</div></section>' +

      '<section class="form-block" aria-labelledby="b4"><div class="form-block-head"><span class="num">4</span><div><h2 id="b4">' + (PRES ? 'Presente e observações' : 'Observações') + '</h2><p>É presente? Precisa para uma data especial? Conte aqui.</p></div></div>' +
      (PRES ? '<label class="gift-toggle"><input type="checkbox" id="presente" name="presente">' +
        '<span class="gift-icon">' + L.icon('gift') + '</span><span class="gift-text"><strong>Embalar para presente</strong><small>' + U.esc(PRES.texto) + ' · ' + presTxt + '</small></span></label>' +
        '<div class="field" id="cartao-field" hidden style="margin-top:14px"><label class="field-label" for="cartao">Mensagem do cartão <span class="opt">(opcional)</span></label>' +
        '<textarea class="field-input" id="cartao" name="cartao" rows="3" maxlength="220" placeholder="Ex.: Feliz Natal, Ju! Que esse copo te lembre de mim a cada gole. Com amor, Bia."></textarea>' +
        '<span class="field-hint"><span id="cartao-count">0</span>/220 caracteres</span></div>' : '') +
      '<div class="field" style="margin-top:16px"><label class="field-label" for="obs">Mensagem para a artista <span class="opt">(opcional)</span></label>' +
      '<textarea class="field-input" id="obs" name="obs" rows="4" maxlength="600" placeholder="Ex.: é para o amigo secreto do dia 20, consegue enviar antes?"></textarea></div></section>' +
      '</div>' +

      '<aside class="summary" aria-labelledby="sum-title"><h2 id="sum-title">Resumo do pedido</h2><div id="summary-body"></div></aside>' +
      '</form>';

    var f = form();
    var end = U.$('#endereco');
    var toggleEnd = function () { end.hidden = recebimento() !== 'envio'; };
    f.addEventListener('change', function (e) {
      var n = e.target.name;
      if (n === 'recebimento') { toggleEnd(); renderSummary(); }
      else if (n === 'pagamento') renderSummary();
      else if (n === 'frete') { frete.sel = frete.opcoes.filter(function (o) { return o.id === e.target.value; })[0] || null; renderSummary(); }
      else if (n === 'presente') { U.$('#cartao-field').hidden = !e.target.checked; renderSummary(); }
    });
    toggleEnd();

    var wa = U.$('#whatsapp');
    wa.addEventListener('input', function () { wa.value = U.fmtPhone(wa.value); });
    if (wa.value) wa.value = U.fmtPhone(wa.value);

    var cartao = U.$('#cartao');
    if (cartao) cartao.addEventListener('input', function () { U.$('#cartao-count').textContent = cartao.value.length; });

    var cep = U.$('#cep');
    var lastCep = '';
    var onCep = function () {
      var d = U.onlyDigits(cep.value).slice(0, 8);
      cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
      if (d === lastCep) return;
      lastCep = d;
      calcFrete();
      if (d.length === 8) {
        L.cliente.set({ cep: cep.value });
        buscarEndereco(d);
      } else U.$('#cep-status').textContent = '';
    };
    cep.addEventListener('input', onCep);
    if (cep.value) {
      var d0 = U.onlyDigits(cep.value);
      cep.value = d0.length > 5 ? d0.slice(0, 5) + '-' + d0.slice(5, 8) : d0;
      lastCep = d0.slice(0, 8);
      calcFrete();
      if (d0.length === 8 && !U.$('#rua').value) buscarEndereco(d0);
    } else renderFrete();

    U.$('#uf').addEventListener('input', function (e) { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    f.addEventListener('input', function (e) { var fl = e.target.closest('.field'); if (fl) fl.classList.remove('has-error'); });
    f.addEventListener('submit', onSubmit);
    renderSummary();
  }

  function buscarEndereco(d) {
    var status = U.$('#cep-status');
    status.textContent = 'Buscando endereço…';
    fetch('https://viacep.com.br/ws/' + d + '/json/').then(function (r) { return r.json(); }).then(function (j) {
      if (U.onlyDigits(U.$('#cep').value) !== d) return;
      if (j.erro) { status.textContent = 'CEP não encontrado — preencha o endereço abaixo.'; return; }
      if (j.logradouro) U.$('#rua').value = j.logradouro;
      if (j.bairro) U.$('#bairro').value = j.bairro;
      if (j.localidade) U.$('#cidade').value = j.localidade;
      if (j.uf) U.$('#uf').value = j.uf;
      status.textContent = 'Endereço encontrado ✓';
      U.$$('#rua, #bairro, #cidade, #uf').forEach(function (el) { el.closest('.field').classList.remove('has-error'); });
      if (!U.$('#numero').value) U.$('#numero').focus({ preventScroll: true });
    }).catch(function () {
      if (U.onlyDigits(U.$('#cep').value) !== d) return;
      status.textContent = 'Preencha o endereço abaixo.';
    });
  }

  /* ------------------------------------------------------------------
     Resumo
     ------------------------------------------------------------------ */
  function renderSummary() {
    var box = U.$('#summary-body');
    if (!box) return;
    if (!Cart.items.length) { if (!done) emptyState(); return; }
    var t = totais();
    var rec = recebimento();
    var n = Cart.count();

    var freteCell;
    if (rec === 'retirada') freteCell = '<span class="is-green">Grátis (retirada)</span>';
    else if (!FR) freteCell = '<span class="muted">a combinar</span>';
    else if (frete.status === 'loading') freteCell = '<span class="muted">calculando…</span>';
    else if (frete.sel) freteCell = '<span' + (frete.sel.valor === 0 ? ' class="is-green"' : '') + '>' + FR.valorTexto(frete.sel) + '</span>';
    else if (frete.status === 'empty') freteCell = '<span class="muted">a combinar</span>';
    else freteCell = '<span class="muted">informe o CEP</span>';

    var totalSuffix = rec === 'envio' && t.frete === null ? ' <small class="muted" style="font-weight:600">+ frete</small>' : '';

    var gratisBar = '';
    var lim = FR ? FR.gratisAcimaDe : 0;
    if (lim && rec === 'envio') {
      var falta = round2(lim - t.sub);
      gratisBar = '<div class="free-ship">' + (falta > 0
        ? '<p>Faltam <strong>' + L.fmtBRL(falta) + '</strong> para ganhar frete grátis</p>'
        : '<p><strong>Você ganhou frete grátis</strong> ' + L.icon('sparkle') + '</p>') +
        '<span class="free-bar"><span style="width:' + Math.min(100, Math.round(t.sub / lim * 100)) + '%"></span></span></div>';
    }

    var dates = [];
    if (Cart.has('pronta')) dates.push('<div>' + L.icon('truck') + '<span><strong>Pronta entrega:</strong> ' + (rec === 'retirada' ? 'disponível a partir de ' : 'postada até ') + U.fmtDateLong(L.datas.prontaEntrega) + '</span></div>');
    if (Cart.has('encomenda')) dates.push('<div>' + L.icon('clock') + '<span><strong>Encomenda:</strong> pronta a partir de ' + U.fmtDateLong(L.datas.encomenda) + '</span></div>');
    var eta = chegada();
    if (eta && rec === 'envio') dates.push('<div class="eta">' + L.icon('calendar') + '<span><strong>Chegada estimada:</strong> até ' + U.fmtDateLong(eta) + '</span></div>');
    var alerta = '';
    var A = C.alertaData;
    if (A && A.data && eta) {
      var lim2 = new Date(A.data + 'T23:59:59');
      if (eta > lim2 && new Date() <= lim2) alerta = '<p class="summary-alert">' + L.icon('info') + '<span>' + U.esc(A.aviso) + '</span></p>';
    }

    box.innerHTML = '<ul class="lines" id="sum-lines">' + Cart.items.map(L.cartLineHTML).join('') + '</ul>' +
      gratisBar +
      '<div class="summary-rows">' +
      '<div><span>Subtotal (' + n + (n === 1 ? ' copo' : ' copos') + ')</span><span>' + L.fmtBRL(t.sub) + '</span></div>' +
      (t.desc ? '<div class="is-green"><span>Desconto Pix (' + PIX + '%)</span><span>− ' + L.fmtBRL(t.desc) + '</span></div>' : '') +
      (PRES && querPresente() ? '<div><span>Embalagem para presente</span><span' + (t.pres ? '' : ' class="is-green"') + '>' + (t.pres ? L.fmtBRL(t.pres) : 'Grátis') + '</span></div>' : '') +
      '<div><span>Frete' + (rec === 'envio' && frete.sel ? ' <small class="muted">· ' + U.esc(frete.sel.nome) + '</small>' : '') + '</span>' + freteCell + '</div>' +
      '<div class="total"><span>Total</span><span>' + L.fmtBRL(t.total) + totalSuffix + '</span></div>' +
      '</div>' +
      '<div class="summary-dates">' + dates.join('') + '</div>' + alerta +
      '<button type="submit" class="btn btn-dark btn-lg btn-block">' + L.icon(L.whatsappUrl('') ? 'whatsapp' : 'chat') + '<span>' + (L.whatsappUrl('') ? 'Enviar pedido pelo WhatsApp' : 'Enviar pedido') + '</span></button>' +
      '<p class="fine">Nenhuma cobrança é feita no site. Ao enviar, abrimos uma conversa com a artista com o seu pedido completo; ela confirma e envia os dados para pagamento.</p>' +
      '<p class="fine"><a href="politicas.html">Trocas, entregas e privacidade</a></p>';
  }

  var linesBound = false;
  function bindSummaryLines() {
    if (linesBound) return;
    linesBound = true;
    L.bindLineEvents(root);
  }

  function validate(f) {
    var errors = [];
    var mark = function (id, ok) {
      var el = U.$('#' + id);
      var fl = el.closest('.field');
      fl.classList.toggle('has-error', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok) { el.setAttribute('aria-describedby', id + '-err'); errors.push(el); }
    };
    mark('nome', U.$('#nome').value.trim().length >= 3);
    var digits = U.onlyDigits(U.$('#whatsapp').value);
    mark('whatsapp', digits.length >= 10 && digits.length <= 11);
    var em = U.$('#email').value.trim();
    mark('email', !em || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
    if (recebimento() === 'envio') {
      var cd = U.onlyDigits(U.$('#cep').value);
      mark('cep', cd.length === 8 && (!FR || !!FR.ufDoCep(cd)));
      ['rua', 'numero', 'bairro', 'cidade'].forEach(function (id) { mark(id, U.$('#' + id).value.trim().length > 0); });
      mark('uf', /^[A-Z]{2}$/.test(U.$('#uf').value.trim().toUpperCase()));
    }
    if (errors.length) {
      errors[0].focus();
      errors[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return !errors.length;
  }

  function buildMessage(code, d, t) {
    var lines = Cart.items.map(function (i) {
      var p = L.getProduto(i.id);
      return '• ' + i.qtd + 'x ' + p.nome + ' — ' + L.modoLabel(i.modo) + (i.nome ? ' — nome: “' + i.nome + '”' : '') + ' — ' + L.fmtBRL(L.preco(p, i.modo) * i.qtd);
    });
    var prev = [];
    if (Cart.has('pronta')) prev.push('pronta entrega ' + (d.recebimento === 'retirada' ? 'disponível a partir de ' : 'postada até ') + U.fmtDate(L.datas.prontaEntrega));
    if (Cart.has('encomenda')) prev.push('encomenda pronta a partir de ' + U.fmtDate(L.datas.encomenda));
    var eta = chegada();
    if (eta && d.recebimento === 'envio') prev.push('chegada estimada até ' + U.fmtDate(eta));
    var receb = d.recebimento === 'envio'
      ? 'Envio — CEP ' + d.cep + ' — ' + d.rua + ', ' + d.numero + (d.complemento ? ' (' + d.complemento + ')' : '') + ' — ' + d.bairro + ' — ' + d.cidade + '/' + d.uf
      : 'Retirada';
    var freteTxt;
    if (d.recebimento === 'retirada') freteTxt = 'retirada (sem frete)';
    else if (FR && frete.sel) freteTxt = FR.valorTexto(frete.sel) + ' — ' + frete.sel.nome + ', ' + FR.prazoTexto(frete.sel) + (frete.sel.id === 'local' ? '' : ' após a postagem');
    else freteTxt = 'a combinar';
    return [
      'Olá! Quero fazer um pedido pelo site ✨',
      '*Pedido ' + code + '*',
      '',
      '*Itens*',
      lines.join('\n'),
      '',
      '*Subtotal:* ' + L.fmtBRL(t.sub),
      t.desc ? '*Desconto Pix (' + PIX + '%):* − ' + L.fmtBRL(t.desc) : null,
      d.presente ? '*Presente:* sim' + (t.pres ? ' (' + L.fmtBRL(t.pres) + ')' : '') + (d.cartao ? ' — cartão: “' + d.cartao + '”' : ' — sem mensagem no cartão') : null,
      '*Frete:* ' + freteTxt,
      '*Total:* ' + L.fmtBRL(t.total) + (t.frete === null && d.recebimento === 'envio' ? ' + frete' : ''),
      '*Previsão:* ' + prev.join('; '),
      '',
      '*Nome:* ' + d.nome,
      '*WhatsApp:* ' + d.whatsapp,
      d.email ? '*E-mail:* ' + d.email : null,
      '*Recebimento:* ' + receb,
      '*Pagamento:* ' + d.pagamento,
      d.obs ? '*Observações:* ' + d.obs : null
    ].filter(function (x) { return x !== null; }).join('\n');
  }

  function onSubmit(e) {
    e.preventDefault();
    var f = e.currentTarget;
    if (!Cart.items.length) return;
    if (!validate(f)) { L.toast('Confira os campos destacados.'); return; }
    if (FR && recebimento() === 'envio' && frete.status === 'loading') { L.toast('Só um instante: estamos calculando o frete.'); return; }
    var val = function (id) { var el = U.$('#' + id); return el ? (el.value || '').trim() : ''; };
    var d = {
      nome: val('nome'), whatsapp: U.fmtPhone(val('whatsapp')), email: val('email'),
      recebimento: recebimento(),
      cep: val('cep'), rua: val('rua'), numero: val('numero'), complemento: val('complemento'),
      bairro: val('bairro'), cidade: val('cidade'), uf: val('uf').toUpperCase(),
      pagamento: pagamento(),
      presente: querPresente(), cartao: querPresente() ? val('cartao') : '',
      obs: val('obs')
    };
    var t = totais();
    var code = U.genCode('ORB');
    var texto = buildMessage(code, d, t);
    var itens = Cart.items.map(function (i) { return { produto: L.getProduto(i.id).nome, modo: L.modoLabel(i.modo), quantidade: i.qtd, nome_na_arte: i.nome || '' }; });
    var saved = Object.assign({}, d); delete saved.obs; delete saved.presente; delete saved.cartao;
    L.cliente.set(saved);
    var channel = L.enviarParaLoja({
      texto: texto, assunto: 'Novo pedido ' + code,
      dados: {
        codigo: code, tipo: 'pedido', cliente: d, itens: itens, subtotal: t.sub, desconto: t.desc, presente: t.pres,
        frete: d.recebimento === 'envio' && frete.sel ? { servico: frete.sel.nome, valor: frete.sel.valor, prazo: FR.prazoTexto(frete.sel) } : (d.recebimento === 'retirada' ? 'retirada' : 'a combinar'),
        total: t.total
      }
    });
    done = true;
    Cart.clear();
    showSuccess(code, texto, channel);
  }

  function showSuccess(code, texto, channel) {
    U.$('#checkout-title').textContent = 'Pedido enviado!';
    U.$('#checkout-lead').hidden = true;
    var wa = L.whatsappUrl(texto);
    root.innerHTML = '<div class="success">' +
      '<span class="dlg-icon is-success">' + L.icon('check') + '</span>' +
      '<h2 style="font-size:clamp(1.8rem,3.4vw,2.4rem);margin:6px 0 10px">Obrigada pelo seu pedido!</h2>' +
      '<p>' + (channel === 'whatsapp'
        ? 'Abrimos o WhatsApp com o seu pedido completo. <strong>Toque em enviar</strong> na conversa para que a artista receba e confirme com você.'
        : 'Copie a mensagem do pedido e envie no Direct do Instagram <strong>@' + U.esc(C.marca.instagram) + '</strong>. A artista confirma tudo com você por lá.') + '</p>' +
      '<span class="code-chip">' + L.icon('sparkle') + 'Código ' + code + '</span>' +
      '<div class="btn-row">' +
      (wa ? '<a class="btn btn-dark" href="' + wa + '" target="_blank" rel="noopener">' + L.icon('whatsapp') + 'Abrir o WhatsApp de novo</a>' : '<button type="button" class="btn btn-dark" id="resend">' + L.icon('copy') + 'Ver mensagem do pedido</button>') +
      '<a class="btn btn-ghost" href="index.html">Voltar para a loja</a></div></div>';
    var rs = U.$('#resend');
    if (rs) rs.addEventListener('click', function () { L.mostrarEnvioManual(texto); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (!Cart.items.length) emptyState();
  else { renderForm(); bindSummaryLines(); }

  var lastCount = Cart.count(), lastSub = Cart.subtotal();
  Cart.on(function () {
    if (done) return;
    if (!Cart.items.length) { emptyState(); return; }
    if (!U.$('#checkout')) { renderForm(); bindSummaryLines(); return; }
    var changed = Cart.count() !== lastCount || Cart.subtotal() !== lastSub;
    lastCount = Cart.count(); lastSub = Cart.subtotal();
    if (changed && frete.cep.length === 8) calcFrete();
    else { renderFrete(); renderSummary(); }
  });
})();
