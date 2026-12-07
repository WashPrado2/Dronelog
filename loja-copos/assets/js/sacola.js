/* =====================================================================
   SACOLA / FINALIZAR PEDIDO
   Monta a mensagem do pedido e envia para o WhatsApp da loja.
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util, Cart = L.Cart;
  var root = U.$('#checkout-root');
  var cliente = L.cliente.get();
  var done = false;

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

  function renderForm() {
    var rec = [];
    if (C.recebimento.envio.ativo) rec.push({ id: 'envio', t: 'Envio / entrega', d: C.recebimento.envio.texto, i: 'truck' });
    if (C.recebimento.retirada.ativo) rec.push({ id: 'retirada', t: 'Retirada', d: C.recebimento.retirada.texto, i: 'pin' });
    var recSel = cliente.recebimento && rec.some(function (r) { return r.id === cliente.recebimento; }) ? cliente.recebimento : rec[0].id;
    var pagSel = cliente.pagamento && C.pagamentos.indexOf(cliente.pagamento) > -1 ? cliente.pagamento : C.pagamentos[0];

    root.innerHTML =
      '<form class="checkout" id="checkout" novalidate>' +
      '<div>' +
      '<section class="form-block" aria-labelledby="b1"><div class="form-block-head"><span class="num">1</span><div><h2 id="b1">Seus dados</h2><p>Para a artista falar com você.</p></div></div>' +
      '<div class="form-grid cols-2">' +
      field('nome', 'Nome completo', { req: true, auto: 'name', value: cliente.nome, cls: 'span-all', err: 'Informe seu nome.' }) +
      field('whatsapp', 'WhatsApp', { req: true, auto: 'tel', mode: 'tel', ph: '(00) 00000-0000', value: cliente.whatsapp, err: 'Informe um WhatsApp com DDD.' }) +
      field('email', 'E-mail', { type: 'email', auto: 'email', mode: 'email', value: cliente.email, err: 'Confira o e-mail.' }) +
      '</div></section>' +

      '<section class="form-block" aria-labelledby="b2"><div class="form-block-head"><span class="num">2</span><div><h2 id="b2">Como você quer receber?</h2><p>O frete é calculado e combinado no atendimento.</p></div></div>' +
      '<div class="choice-grid" role="radiogroup" aria-label="Forma de recebimento">' + rec.map(function (r) {
        return '<label class="choice"><input type="radio" name="recebimento" value="' + r.id + '"' + (r.id === recSel ? ' checked' : '') + '>' +
          '<span class="choice-check">' + L.icon('check') + '</span><span class="choice-title">' + L.icon(r.i) + r.t + '</span><span class="choice-desc">' + U.esc(r.d) + '</span></label>';
      }).join('') + '</div>' +
      '<div class="form-grid cols-3" id="endereco" style="margin-top:20px">' +
      field('cep', 'CEP', { req: true, auto: 'postal-code', mode: 'numeric', ph: '00000-000', max: 9, value: cliente.cep, err: 'Informe um CEP válido.', hint: '<span id="cep-status"></span>' }) +
      field('rua', 'Rua', { req: true, auto: 'address-line1', value: cliente.rua, cls: 'span-2', err: 'Informe a rua.' }) +
      field('numero', 'Número', { req: true, value: cliente.numero, err: 'Informe o número.' }) +
      field('complemento', 'Complemento', { auto: 'address-line2', value: cliente.complemento, cls: 'span-2' }) +
      field('bairro', 'Bairro', { req: true, value: cliente.bairro, err: 'Informe o bairro.' }) +
      field('cidade', 'Cidade', { req: true, auto: 'address-level2', value: cliente.cidade, err: 'Informe a cidade.' }) +
      field('uf', 'Estado (UF)', { req: true, auto: 'address-level1', max: 2, ph: 'UF', value: cliente.uf, err: 'Informe a UF.' }) +
      '</div></section>' +

      '<section class="form-block" aria-labelledby="b3"><div class="form-block-head"><span class="num">3</span><div><h2 id="b3">Forma de pagamento</h2><p>Você paga só depois que a artista confirmar o pedido.</p></div></div>' +
      '<div class="radio-chips" role="radiogroup" aria-label="Forma de pagamento">' + C.pagamentos.map(function (pg) {
        return '<label class="radio-chip"><input type="radio" name="pagamento" value="' + U.esc(pg) + '"' + (pg === pagSel ? ' checked' : '') + '><span>' + U.esc(pg) + '</span></label>';
      }).join('') + '</div></section>' +

      '<section class="form-block" aria-labelledby="b4"><div class="form-block-head"><span class="num">4</span><div><h2 id="b4">Observações</h2><p>É presente? Precisa para uma data especial? Conte aqui.</p></div></div>' +
      '<div class="field"><label class="field-label" for="obs">Mensagem para a artista <span class="opt">(opcional)</span></label>' +
      '<textarea class="field-input" id="obs" name="obs" rows="4" maxlength="600" placeholder="Ex.: é para o amigo secreto do dia 20, pode embalar para presente?"></textarea></div></section>' +
      '</div>' +

      '<aside class="summary" aria-labelledby="sum-title"><h2 id="sum-title">Resumo do pedido</h2><div id="summary-body"></div></aside>' +
      '</form>';

    var form = U.$('#checkout');
    var end = U.$('#endereco');
    var toggleEnd = function () {
      var v = (form.querySelector('[name="recebimento"]:checked') || {}).value;
      end.hidden = v !== 'envio';
    };
    form.addEventListener('change', function (e) { if (e.target.name === 'recebimento') toggleEnd(); });
    toggleEnd();

    var wa = U.$('#whatsapp');
    wa.addEventListener('input', function () { wa.value = U.fmtPhone(wa.value); });
    if (wa.value) wa.value = U.fmtPhone(wa.value);

    var cep = U.$('#cep');
    var status = U.$('#cep-status');
    var lastCep = '';
    cep.addEventListener('input', function () {
      var d = U.onlyDigits(cep.value).slice(0, 8);
      cep.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
      if (d.length === 8 && d !== lastCep) {
        lastCep = d;
        status.textContent = 'Buscando endereço…';
        fetch('https://viacep.com.br/ws/' + d + '/json/').then(function (r) { return r.json(); }).then(function (j) {
          if (j.erro) { status.textContent = 'CEP não encontrado — preencha o endereço manualmente.'; return; }
          if (j.logradouro) U.$('#rua').value = j.logradouro;
          if (j.bairro) U.$('#bairro').value = j.bairro;
          if (j.localidade) U.$('#cidade').value = j.localidade;
          if (j.uf) U.$('#uf').value = j.uf;
          status.textContent = 'Endereço encontrado ✓';
          U.$$('#rua, #bairro, #cidade, #uf').forEach(function (el) { el.closest('.field').classList.remove('has-error'); });
          U.$('#numero').focus();
        }).catch(function () { status.textContent = 'Não foi possível buscar o CEP — preencha o endereço manualmente.'; });
      }
    });

    U.$('#uf').addEventListener('input', function (e) { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    form.addEventListener('input', function (e) { var f = e.target.closest('.field'); if (f) f.classList.remove('has-error'); });
    form.addEventListener('submit', onSubmit);
    renderSummary();
  }

  function renderSummary() {
    var box = U.$('#summary-body');
    if (!box) return;
    if (!Cart.items.length) { if (!done) emptyState(); return; }
    var dates = [];
    if (Cart.has('pronta')) dates.push('<div>' + L.icon('truck') + '<span><strong>Pronta entrega:</strong> enviada até ' + U.fmtDateLong(L.datas.prontaEntrega) + '</span></div>');
    if (Cart.has('encomenda')) dates.push('<div>' + L.icon('calendar') + '<span><strong>Encomenda:</strong> pronta a partir de ' + U.fmtDateLong(L.datas.encomenda) + '</span></div>');
    var sub = Cart.subtotal();
    box.innerHTML = '<ul class="lines" id="sum-lines">' + Cart.items.map(L.cartLineHTML).join('') + '</ul>' +
      '<div class="summary-rows">' +
      '<div><span>Subtotal (' + Cart.count() + (Cart.count() === 1 ? ' copo' : ' copos') + ')</span><span>' + L.fmtBRL(sub) + '</span></div>' +
      '<div><span>Frete</span><span class="muted">a combinar</span></div>' +
      '<div class="total"><span>Total</span><span>' + L.fmtBRL(sub) + ' <small class="muted" style="font-weight:600">+ frete</small></span></div>' +
      '</div>' +
      '<div class="summary-dates">' + dates.join('') + '</div>' +
      '<button type="submit" class="btn btn-dark btn-lg btn-block">' + L.icon(L.whatsappUrl('') ? 'whatsapp' : 'chat') + '<span>' + (L.whatsappUrl('') ? 'Enviar pedido pelo WhatsApp' : 'Enviar pedido') + '</span></button>' +
      '<p class="fine">Ao enviar, abrimos uma conversa com a artista com o seu pedido completo. Ela confirma disponibilidade, frete e pagamento.</p>';
  }

  var linesBound = false;
  function bindSummaryLines() {
    if (linesBound) return;
    linesBound = true;
    L.bindLineEvents(root);
  }

  function validate(form) {
    var errors = [];
    var mark = function (id, ok) {
      var el = U.$('#' + id);
      var f = el.closest('.field');
      f.classList.toggle('has-error', !ok);
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok) { el.setAttribute('aria-describedby', id + '-err'); errors.push(el); }
    };
    mark('nome', U.$('#nome').value.trim().length >= 3);
    var digits = U.onlyDigits(U.$('#whatsapp').value);
    mark('whatsapp', digits.length >= 10 && digits.length <= 11);
    var em = U.$('#email').value.trim();
    mark('email', !em || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em));
    var rec = (form.querySelector('[name="recebimento"]:checked') || {}).value;
    if (rec === 'envio') {
      mark('cep', U.onlyDigits(U.$('#cep').value).length === 8);
      ['rua', 'numero', 'bairro', 'cidade'].forEach(function (id) { mark(id, U.$('#' + id).value.trim().length > 0); });
      mark('uf', /^[A-Z]{2}$/.test(U.$('#uf').value.trim().toUpperCase()));
    }
    if (errors.length) {
      errors[0].focus();
      errors[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return !errors.length;
  }

  function buildMessage(code, d) {
    var lines = Cart.items.map(function (i) {
      var p = L.getProduto(i.id);
      return '• ' + i.qtd + 'x ' + p.nome + ' — ' + L.modoLabel(i.modo) + (i.nome ? ' — nome: “' + i.nome + '”' : '') + ' — ' + L.fmtBRL(L.preco(p, i.modo) * i.qtd);
    });
    var prev = [];
    if (Cart.has('pronta')) prev.push('pronta entrega enviada até ' + U.fmtDate(L.datas.prontaEntrega));
    if (Cart.has('encomenda')) prev.push('encomenda pronta a partir de ' + U.fmtDate(L.datas.encomenda));
    var receb = d.recebimento === 'envio'
      ? 'Envio — CEP ' + d.cep + ' — ' + d.rua + ', ' + d.numero + (d.complemento ? ' (' + d.complemento + ')' : '') + ' — ' + d.bairro + ' — ' + d.cidade + '/' + d.uf
      : 'Retirada';
    return [
      'Olá! Quero fazer um pedido pelo site ✨',
      '*Pedido ' + code + '*',
      '',
      '*Itens*',
      lines.join('\n'),
      '',
      '*Subtotal:* ' + L.fmtBRL(Cart.subtotal()),
      '*Frete:* a combinar',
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
    var form = e.currentTarget;
    if (!Cart.items.length) return;
    if (!validate(form)) { L.toast('Confira os campos destacados.'); return; }
    var val = function (id) { return (U.$('#' + id).value || '').trim(); };
    var d = {
      nome: val('nome'), whatsapp: U.fmtPhone(val('whatsapp')), email: val('email'),
      recebimento: (form.querySelector('[name="recebimento"]:checked') || {}).value,
      cep: val('cep'), rua: val('rua'), numero: val('numero'), complemento: val('complemento'),
      bairro: val('bairro'), cidade: val('cidade'), uf: val('uf').toUpperCase(),
      pagamento: (form.querySelector('[name="pagamento"]:checked') || {}).value || C.pagamentos[0],
      obs: val('obs')
    };
    var code = U.genCode('ORB');
    var texto = buildMessage(code, d);
    var itens = Cart.items.map(function (i) { return { produto: L.getProduto(i.id).nome, modo: L.modoLabel(i.modo), quantidade: i.qtd, nome_na_arte: i.nome || '' }; });
    var saved = Object.assign({}, d); delete saved.obs;
    L.cliente.set(saved);
    var channel = L.enviarParaLoja({ texto: texto, assunto: 'Novo pedido ' + code, dados: { codigo: code, tipo: 'pedido', cliente: d, itens: itens, subtotal: Cart.subtotal() } });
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

  Cart.on(function () {
    if (done) return;
    if (!Cart.items.length) { emptyState(); return; }
    if (!U.$('#checkout')) { renderForm(); bindSummaryLines(); }
    else renderSummary();
  });
})();
