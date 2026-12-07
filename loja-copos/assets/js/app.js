/* =====================================================================
   NÚCLEO DO SITE
   Cabeçalho, rodapé, sacola, utilitários de data/preço e envio de
   pedidos (WhatsApp, cópia por e-mail opcional e Instagram como reserva).
   ===================================================================== */
(function () {
  'use strict';

  var L = (window.LOJA = window.LOJA || {});
  var C = L.config;
  document.documentElement.classList.add('js');

  /* ---------------------------------------------------------------
     Utilitários
     --------------------------------------------------------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isWorkday(d) {
    var dow = d.getDay();
    if (dow === 0 || dow === 6) return false;
    var md = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if ((C.feriados || []).indexOf(md) > -1) return false;
    if ((C.diasSemProducao || []).indexOf(ymd(d)) > -1) return false;
    return true;
  }
  function addBusinessDays(n, from) {
    var d = new Date(from || Date.now());
    d.setHours(12, 0, 0, 0);
    var added = 0;
    while (added < n) {
      d.setDate(d.getDate() + 1);
      if (isWorkday(d)) added++;
    }
    return d;
  }
  function fmtDate(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); }
  function fmtDateFull(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function fmtDateLong(d) { return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }); }
  function onlyDigits(s) { return String(s || '').replace(/\D+/g, ''); }
  function fmtPhone(v) {
    var d = onlyDigits(v).slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  function genCode(prefix) {
    var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '', d = new Date();
    for (var i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)];
    return prefix + '-' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + s;
  }
  /* Guarda dados no navegador. Se o armazenamento estiver bloqueado (aba
     anônima antiga, página dentro de outra), a sacola continua funcionando
     entre as páginas guardada na própria aba — sem dados pessoais. */
  var memoria = null;
  function memoriaAba() {
    if (memoria) return memoria;
    try { memoria = window.name.indexOf('LOJA:') === 0 ? JSON.parse(window.name.slice(5)) : {}; } catch (e) { memoria = {}; }
    return memoria;
  }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      var naAba = key === 'loja:sacola:v1' || (C.previa && /^loja:(pedido|cliente):/.test(key));
      if (!naAba) return null;
      var m = memoriaAba();
      if (val === undefined) return m[key] === undefined ? null : m[key];
      m[key] = val;
      try { window.name = 'LOJA:' + JSON.stringify(m); } catch (e2) { /* sem armazenamento */ }
    }
    return val === undefined ? null : undefined;
  }

  L.util = {
    $: $, $$: $$, esc: esc, ymd: ymd, addBusinessDays: addBusinessDays, fmtDate: fmtDate,
    fmtDateFull: fmtDateFull, fmtDateLong: fmtDateLong, onlyDigits: onlyDigits,
    fmtPhone: fmtPhone, genCode: genCode, store: store
  };
  L.fmtBRL = function (v) { return BRL.format(v); };

  /* Datas previstas usadas em todo o site */
  L.datas = {
    prontaEntrega: addBusinessDays(C.prazos.prontaEntrega),
    encomenda: addBusinessDays(C.prazos.encomenda),
    personalizadoMin: addBusinessDays(C.prazos.personalizadoMin),
    personalizadoMax: addBusinessDays(C.prazos.personalizadoMax)
  };

  /* ---------------------------------------------------------------
     Ícones (SVG inline, traço 1.6)
     --------------------------------------------------------------- */
  var P = {
    bag: '<path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/>',
    whatsapp: '<path d="M20 11.6a8.2 8.2 0 0 1-12.1 7.2L4 20l1.3-3.8A8.2 8.2 0 1 1 20 11.6Z"/><path d="M9.2 8.6c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.5.9 1.5 1.9 2.5 2.4.2.1.4.1.5 0l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.2.1.3.2.3.4 0 .5-.2 1.3-.9 1.6-.6.3-1.6.4-3.3-.4-1.9-.9-3.2-2.7-3.6-3.4-.4-.7-.8-1.7-.3-2.8Z" fill="currentColor" stroke="none"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    rotate: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>',
    expand: '<path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5 14 10M4.5 19.5 10 14"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    'chevron-left': '<path d="m15 6-6 6 6 6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    truck: '<path d="M3 7h11v9H3zM14 10h3.5L21 13.5V16h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    sparkle: '<path d="M12 3.5c.6 4.3 2.2 5.9 6.5 6.5-4.3.6-5.9 2.2-6.5 6.5-.6-4.3-2.2-5.9-6.5-6.5 4.3-.6 5.9-2.2 6.5-6.5Z"/><path d="M18.5 15.5c.2 1.6.8 2.2 2.4 2.4-1.6.2-2.2.8-2.4 2.4-.2-1.6-.8-2.2-2.4-2.4 1.6-.2 2.2-.8 2.4-2.4Z"/>',
    brush: '<path d="M14.5 4.5 19.5 9.5 11 18a3 3 0 0 1-2.1.9H5v-3.9A3 3 0 0 1 5.9 13Z"/><path d="m12.5 6.5 5 5"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v7.5h14V12M12 8v11.5M12 8c-1.5-3.5-5.5-3.5-5.5-1.2C6.5 8 9 8 12 8Zm0 0c1.5-3.5 5.5-3.5 5.5-1.2C17.5 8 15 8 12 8Z"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-1.5V5a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-4.7-2.3L3.4 15a1.6 1.6 0 0 1 2.4-2.1L8 15"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4A8 8 0 1 1 20 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke-width="2.4"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>',
    share: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M6 11H5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 5 20h14a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 19 11h-1"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    shake: '<path d="M8 4h8l-.8 15a1.5 1.5 0 0 1-1.5 1.4h-3.4a1.5 1.5 0 0 1-1.5-1.4Z"/><path d="M4 8c-1 1.5-1 3.5 0 5M20 8c1 1.5 1 3.5 0 5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    heart: '<path d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10Z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
    shield: '<path d="M12 3.5 19 6v5.5c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
    pix: '<path d="m12 3.5 3.6 3.6a2.2 2.2 0 0 1 0 3.1L12 13.8l-3.6-3.6a2.2 2.2 0 0 1 0-3.1Z"/><path d="m12 10.2 3.6 3.6a2.2 2.2 0 0 1 0 3.1L12 20.5l-3.6-3.6a2.2 2.2 0 0 1 0-3.1Z"/>',
    pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
    cup: '<path d="M7 7.5h10l-.6 11.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8Z"/><path d="M6.5 7.5h11M13.5 7.5 15 3"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 4"/>'
  };
  L.icon = function (name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };

  /* ---------------------------------------------------------------
     Produtos e sacola
     --------------------------------------------------------------- */
  L.getProduto = function (id) {
    for (var i = 0; i < L.produtos.length; i++) if (L.produtos[i].id === id) return L.produtos[i];
    return null;
  };
  L.preco = function (p, modo) {
    if (p && typeof p.preco === 'number') return p.preco;
    return modo === 'encomenda' ? C.precos.encomenda : C.precos.prontaEntrega;
  };
  L.modoLabel = function (modo) { return modo === 'encomenda' ? 'Sob encomenda' : 'Pronta entrega'; };

  var CART_KEY = 'loja:sacola:v1';
  var listeners = [];
  function loadCart() {
    var raw = store(CART_KEY) || [];
    return raw.filter(function (i) { return i && L.getProduto(i.id); });
  }
  var Cart = {
    items: loadCart(),
    on: function (fn) { listeners.push(fn); },
    emit: function () { var it = this.items; listeners.forEach(function (fn) { fn(it); }); },
    save: function () { store(CART_KEY, this.items); this.emit(); },
    find: function (key) { return this.items.filter(function (i) { return i.key === key; })[0]; },
    maxFor: function (id, modo) {
      var p = L.getProduto(id);
      return modo === 'pronta' ? Math.max(0, p.estoque || 0) : 50;
    },
    /* Quantidade já na sacola de um produto em pronta entrega (todas as linhas) */
    usedStock: function (id, exceptKey) {
      return this.items.reduce(function (s, i) {
        return s + (i.id === id && i.modo === 'pronta' && i.key !== exceptKey ? i.qtd : 0);
      }, 0);
    },
    add: function (opts) {
      var p = L.getProduto(opts.id);
      if (!p) return { ok: false };
      var modo = opts.modo === 'encomenda' ? 'encomenda' : 'pronta';
      var nome = (opts.nome || '').trim().slice(0, 40);
      var qtd = Math.max(1, parseInt(opts.qtd, 10) || 1);
      var key = p.id + '|' + modo + '|' + nome.toLowerCase();
      var line = this.find(key);
      var current = line ? line.qtd : 0;
      var limit = modo === 'pronta' ? this.maxFor(p.id, modo) - this.usedStock(p.id, key) : 50;
      var next = Math.min(current + qtd, limit);
      if (next <= current) return { ok: false, reason: 'estoque', limit: limit };
      if (line) line.qtd = next;
      else this.items.push({ key: key, id: p.id, modo: modo, nome: nome, qtd: next });
      this.save();
      return { ok: true, clamped: next < current + qtd, key: key };
    },
    setQty: function (key, q) {
      var line = this.find(key);
      if (!line) return;
      var limit = line.modo === 'pronta' ? this.maxFor(line.id, 'pronta') - this.usedStock(line.id, key) : 50;
      q = Math.max(1, Math.min(parseInt(q, 10) || 1, limit));
      line.qtd = q;
      this.save();
    },
    remove: function (key) {
      this.items = this.items.filter(function (i) { return i.key !== key; });
      this.save();
    },
    clear: function () { this.items = []; this.save(); },
    count: function () { return this.items.reduce(function (s, i) { return s + i.qtd; }, 0); },
    subtotal: function () {
      return this.items.reduce(function (s, i) { return s + L.preco(L.getProduto(i.id), i.modo) * i.qtd; }, 0);
    },
    has: function (modo) { return this.items.some(function (i) { return i.modo === modo; }); }
  };
  L.Cart = Cart;
  window.addEventListener('storage', function (e) {
    if (e.key === CART_KEY) { Cart.items = loadCart(); Cart.emit(); }
  });

  /* Dados do cliente lembrados neste aparelho (só no navegador dele) */
  L.cliente = {
    get: function () { return store('loja:cliente:v1') || {}; },
    set: function (data) { store('loja:cliente:v1', Object.assign(L.cliente.get(), data)); }
  };

  /* ---------------------------------------------------------------
     Envio para a dona da loja
     --------------------------------------------------------------- */
  L.whatsappUrl = function (text) {
    var n = onlyDigits(C.contato.whatsapp);
    if (!n) return null;
    return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
  };
  L.instagramUrl = function () { return 'https://instagram.com/' + C.marca.instagram; };
  L.directUrl = function () { return 'https://ig.me/m/' + C.marca.instagram; };

  /* Abre o WhatsApp já com a mensagem. Se não houver número configurado,
     mostra a mensagem pronta para copiar e enviar pelo Instagram. */
  /* Cópia do pedido por e-mail (opcional, via Formspree) */
  L.copiaPorEmail = function (opts) {
    if (!C.formEndpoint || C.previa) return;
    try {
      fetch(C.formEndpoint, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.assign({ _subject: opts.assunto, mensagem: opts.texto }, opts.dados || {}))
      }).catch(function () {});
    } catch (e) { /* cópia por e-mail é opcional */ }
  };

  /* Pagamento no site (Mercado Pago): só aparece se a função do servidor
     estiver configurada. Em uma prévia, aparece como demonstração. */
  L.pagamentoOnline = (function () {
    var M = C.mercadoPago || {};
    var teste = null;
    return {
      config: M,
      disponivel: function () {
        if (!M.ativo) return Promise.resolve(false);
        if (C.previa) return Promise.resolve(true);
        if (!teste) {
          teste = new Promise(function (res) {
            var t = setTimeout(function () { res(false); }, 4000);
            fetch((M.endpoint || '/api/pagamento') + '?ping=1', { cache: 'no-store' })
              .then(function (r) { return r.ok ? r.json() : {}; })
              .then(function (j) { clearTimeout(t); res(!!(j && j.ativo)); }, function () { clearTimeout(t); res(false); });
          });
        }
        return teste;
      },
      textoFormas: function () {
        return 'Pix ou cartão de crédito em até ' + (M.parcelas || 12) + 'x' + (M.boleto ? ', ou boleto' : '');
      }
    };
  })();

  L.enviarParaLoja = function (opts) {
    L.copiaPorEmail(opts);
    var url = L.whatsappUrl(opts.texto);
    if (url) {
      var w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch (e) {} } else { location.href = url; }
      return 'whatsapp';
    }
    L.mostrarEnvioManual(opts.texto);
    return 'manual';
  };

  L.copiar = function (text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      ta.remove();
    });
  };

  L.mostrarEnvioManual = function (texto) {
    var d = L.dialog(
      '<div class="dlg-head"><span class="dlg-icon">' + L.icon('chat') + '</span>' +
      '<h2 class="dlg-title">Quase lá!</h2>' +
      '<p class="dlg-text">Copie a mensagem abaixo e envie no Direct do Instagram <strong>@' + esc(C.marca.instagram) + '</strong>. A gente responde rapidinho.</p></div>' +
      '<textarea class="field-input manual-text" rows="9" readonly>' + esc(texto) + '</textarea>' +
      '<div class="dlg-actions">' +
      '<button type="button" class="btn btn-dark" data-copy>' + L.icon('copy') + '<span>Copiar mensagem</span></button>' +
      '<a class="btn btn-ghost" href="' + L.directUrl() + '" target="_blank" rel="noopener">' + L.icon('instagram') + '<span>Abrir o Direct</span></a>' +
      '</div>'
    );
    $('[data-copy]', d).addEventListener('click', function (e) {
      var btn = e.currentTarget;
      L.copiar(texto).then(function () {
        btn.querySelector('span').textContent = 'Mensagem copiada';
        L.toast('Mensagem copiada. Agora é só colar no Direct.');
      }, function () { $('.manual-text', d).select(); });
    });
  };

  /* ---------------------------------------------------------------
     Diálogo e toast
     --------------------------------------------------------------- */
  L.dialog = function (html, opts) {
    opts = opts || {};
    var d = document.createElement('dialog');
    d.className = 'dlg ' + (opts.cls || '');
    d.innerHTML = '<button type="button" class="dlg-close" aria-label="Fechar">' + L.icon('close') + '</button><div class="dlg-body">' + html + '</div>';
    document.body.appendChild(d);
    var close = function () { d.close(); };
    $('.dlg-close', d).addEventListener('click', close);
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    d.addEventListener('close', function () { d.remove(); if (opts.onClose) opts.onClose(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  };

  var toastTimer;
  L.toast = function (msg) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = L.icon('check') + '<span>' + esc(msg) + '</span>';
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 3200);
  };

  /* ---------------------------------------------------------------
     Cartão de produto (usado em várias páginas)
     --------------------------------------------------------------- */
  L.cardProduto = function (p, modo) {
    modo = modo || 'pronta';
    var href = 'produto.html?id=' + encodeURIComponent(p.id) + (modo === 'encomenda' ? '&modo=encomenda' : '');
    var badge, meta, action;
    if (modo === 'encomenda') {
      badge = '<span class="badge badge-soft">Sob encomenda</span>';
      meta = L.icon('clock') + 'Pronto a partir de ' + fmtDate(L.datas.encomenda);
      action = '<a class="btn btn-sm btn-ghost" href="' + href + '">Encomendar</a>';
    } else if (p.estoque > 0) {
      badge = p.estoque <= 2
        ? '<span class="badge badge-accent">' + (p.estoque === 1 ? 'Última unidade' : 'Últimas unidades') + '</span>'
        : '<span class="badge badge-green">Pronta entrega</span>';
      meta = L.icon('truck') + (p.estoque === 1 ? '1 disponível' : p.estoque + ' disponíveis') + ' · envio em até ' + C.prazos.prontaEntrega + ' dias úteis';
      action = '<button type="button" class="btn btn-sm btn-dark" data-add="' + esc(p.id) + '" aria-label="Adicionar ' + esc(p.nome) + ' à sacola">' + L.icon('plus') + '<span>Adicionar</span></button>';
    } else {
      badge = '<span class="badge badge-muted">Esgotado</span>';
      meta = L.icon('clock') + 'Disponível sob encomenda';
      action = '<a class="btn btn-sm btn-ghost" href="produto.html?id=' + encodeURIComponent(p.id) + '&modo=encomenda">Encomendar</a>';
    }
    var img2 = p.imagens[1] ? '<img class="card-img-alt" src="' + esc(p.imagens[1]) + '" alt="" loading="lazy" decoding="async">' : '';
    return '<article class="card' + (modo === 'pronta' && !(p.estoque > 0) ? ' is-soldout' : '') + '" data-reveal>' +
      '<a class="card-media" href="' + href + '" tabindex="-1" aria-hidden="true">' +
      '<img src="' + esc(p.imagens[0]) + '" alt="" loading="lazy" decoding="async">' + img2 + badge + '</a>' +
      '<div class="card-body">' +
      '<p class="card-eyebrow">' + esc(p.colecao) + '</p>' +
      '<h3 class="card-title"><a href="' + href + '">' + esc(p.nome) + '</a></h3>' +
      '<p class="card-meta">' + meta + '</p>' +
      '<div class="card-foot"><span class="price">' + L.fmtBRL(L.preco(p, modo)) + '</span>' + action + '</div>' +
      '</div></article>';
  };

  /* ---------------------------------------------------------------
     Cabeçalho, menu, rodapé
     --------------------------------------------------------------- */
  var page = document.body.getAttribute('data-page') || '';
  var NAV = [
    { href: 'pronta-entrega.html', label: 'Pronta entrega', id: 'pronta' },
    { href: 'encomenda.html', label: 'Sob encomenda', id: 'encomenda' },
    { href: 'crie-seu-copo.html', label: 'Crie seu copo', id: 'criar' },
    { href: 'index.html#como-funciona', label: 'Como funciona', id: 'como' }
  ];

  function logo() {
    return '<a class="logo" href="index.html" aria-label="' + esc(C.marca.nomeCompleto) + ' — início">' +
      '<span class="logo-name">' + esc(C.marca.nome) + '<svg class="logo-spark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.7 5.3 2.7 7.3 8 8-5.3.7-7.3 2.7-8 8-.7-5.3-2.7-7.3-8-8 5.3-.7 7.3-2.7 8-8Z" fill="currentColor"/></svg></span>' +
      '<span class="logo-sub">' + esc(C.marca.complemento) + '</span></a>';
  }

  function renderHeader() {
    var mount = $('#site-header');
    if (!mount) return;
    var links = NAV.map(function (n) {
      return '<a href="' + n.href + '"' + (n.id === page ? ' aria-current="page"' : '') + '>' + n.label + '</a>';
    }).join('');
    mount.outerHTML =
      (C.aviso ? '<div class="announce"><div class="container">' + L.icon('sparkle') + '<span>' + esc(C.aviso) + '</span></div></div>' : '') +
      '<header class="site-header" id="topo">' +
      '<div class="container header-inner">' + logo() +
      '<nav class="main-nav" aria-label="Principal">' + links + '</nav>' +
      '<div class="header-actions">' +
      '<a class="icon-btn hide-sm" href="' + L.instagramUrl() + '" target="_blank" rel="noopener" aria-label="Instagram">' + L.icon('instagram') + '</a>' +
      '<button type="button" class="icon-btn cart-btn" data-open-cart aria-label="Abrir sacola">' + L.icon('bag') + '<span class="cart-count" data-cart-count hidden>0</span></button>' +
      '<button type="button" class="icon-btn menu-btn" aria-label="Abrir menu" aria-expanded="false" aria-controls="mobile-nav">' + L.icon('menu') + '</button>' +
      '</div></div>' +
      '<div class="mobile-nav" id="mobile-nav" hidden><nav class="container" aria-label="Menu">' + links +
      '<a href="sacola.html">Minha sacola</a>' +
      '<a href="' + L.instagramUrl() + '" target="_blank" rel="noopener">Instagram @' + esc(C.marca.instagram) + '</a>' +
      '</nav></div></header>';

    var header = $('.site-header');
    var menuBtn = $('.menu-btn');
    var mnav = $('#mobile-nav');
    menuBtn.addEventListener('click', function () {
      var open = mnav.hidden;
      mnav.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.innerHTML = L.icon(open ? 'close' : 'menu');
      document.body.classList.toggle('menu-open', open);
    });
    $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { mnav.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.innerHTML = L.icon('menu'); document.body.classList.remove('menu-open'); }); });
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function U_doc(d) { return (onlyDigits(d).length === 11 ? 'CPF ' : 'CNPJ ') + d; }
  function renderFooter() {
    var E = C.empresa || {};
    var mount = $('#site-footer');
    if (!mount) return;
    var wa = L.whatsappUrl('Olá! Vim pelo site e gostaria de falar sobre os copos ✨');
    var year = new Date().getFullYear();
    mount.outerHTML =
      '<footer class="site-footer"><div class="container">' +
      '<div class="footer-grid">' +
      '<div class="footer-brand">' + logo() + '<p>' + esc(C.marca.slogan) + '</p>' +
      '<p class="footer-small">Copos personalizados feitos à mão, um a um' + (C.marca.cidade ? ', em ' + esc(C.marca.cidade) : '') + '.</p></div>' +
      '<div><h3>Loja</h3><ul>' +
      '<li><a href="pronta-entrega.html">Pronta entrega</a></li>' +
      '<li><a href="encomenda.html">Sob encomenda</a></li>' +
      '<li><a href="crie-seu-copo.html">Crie seu copo</a></li>' +
      '<li><a href="sacola.html">Minha sacola</a></li></ul></div>' +
      '<div><h3>Ajuda</h3><ul>' +
      '<li><a href="index.html#como-funciona">Como funciona</a></li>' +
      '<li><a href="index.html#prazos">Prazos</a></li>' +
      '<li><a href="index.html#duvidas">Dúvidas frequentes</a></li>' +
      '<li><a href="index.html#cuidados">Cuidados com o copo</a></li>' +
      '<li><a href="politicas.html">Trocas, entregas e privacidade</a></li></ul></div>' +
      '<div><h3>Fale com a gente</h3><ul>' +
      (wa ? '<li><a href="' + wa + '" target="_blank" rel="noopener">' + L.icon('whatsapp') + 'WhatsApp</a></li>' : '') +
      '<li><a href="' + L.instagramUrl() + '" target="_blank" rel="noopener">' + L.icon('instagram') + '@' + esc(C.marca.instagram) + '</a></li>' +
      (C.contato.email ? '<li><a href="mailto:' + esc(C.contato.email) + '">' + L.icon('mail') + esc(C.contato.email) + '</a></li>' : '') +
      '</ul></div></div>' +
      '<div class="footer-bottom"><span>© ' + year + ' ' + esc(C.marca.nomeCompleto) + '. Todos os direitos reservados.</span>' +
      '<span>Pagamento: ' + esc(C.pagamentos.join(' · ')) + '</span></div>' +
      (E.razaoSocial || E.documento || E.endereco ? '<p class="footer-legal">' + [E.razaoSocial, E.documento ? (U_doc(E.documento)) : '', E.endereco].filter(Boolean).map(esc).join(' · ') + '</p>' : '') +
      '</div></footer>';
  }

  function renderFloatingWhatsApp() {
    var url = L.whatsappUrl('Olá! Vim pelo site e gostaria de tirar uma dúvida ✨');
    if (!url || page === 'sacola') return;
    var a = document.createElement('a');
    a.className = 'wa-float';
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', 'Conversar pelo WhatsApp');
    a.innerHTML = L.icon('whatsapp');
    document.body.appendChild(a);
  }

  /* ---------------------------------------------------------------
     Gaveta da sacola
     --------------------------------------------------------------- */
  function cartLineHTML(i) {
    var p = L.getProduto(i.id);
    var max = i.modo === 'pronta' ? Cart.maxFor(i.id, 'pronta') - Cart.usedStock(i.id, i.key) : 50;
    return '<li class="line" data-key="' + esc(i.key) + '">' +
      '<a class="line-media" href="produto.html?id=' + encodeURIComponent(p.id) + '"><img src="' + esc(p.imagens[0]) + '" alt=""></a>' +
      '<div class="line-info">' +
      '<a class="line-title" href="produto.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.nome) + '</a>' +
      '<span class="pill ' + (i.modo === 'encomenda' ? 'pill-soft' : 'pill-green') + '">' + L.modoLabel(i.modo) + '</span>' +
      (i.nome ? '<span class="line-note">Nome na arte: “' + esc(i.nome) + '”</span>' : '') +
      '<div class="line-row">' +
      '<div class="stepper stepper-sm" role="group" aria-label="Quantidade">' +
      '<button type="button" data-qty="-1" aria-label="Diminuir"' + (i.qtd <= 1 ? ' disabled' : '') + '>' + L.icon('minus') + '</button>' +
      '<output>' + i.qtd + '</output>' +
      '<button type="button" data-qty="1" aria-label="Aumentar"' + (i.qtd >= max ? ' disabled' : '') + '>' + L.icon('plus') + '</button></div>' +
      '<span class="line-price">' + L.fmtBRL(L.preco(p, i.modo) * i.qtd) + '</span></div>' +
      '</div>' +
      '<button type="button" class="line-remove" data-remove aria-label="Remover ' + esc(p.nome) + '">' + L.icon('trash') + '</button>' +
      '</li>';
  }
  L.cartLineHTML = cartLineHTML;

  function bindLineEvents(root) {
    root.addEventListener('click', function (e) {
      var li = e.target.closest('.line');
      if (!li) return;
      var key = li.getAttribute('data-key');
      var q = e.target.closest('[data-qty]');
      if (q) { var line = Cart.find(key); if (line) Cart.setQty(key, line.qtd + parseInt(q.getAttribute('data-qty'), 10)); }
      if (e.target.closest('[data-remove]')) Cart.remove(key);
    });
  }
  L.bindLineEvents = bindLineEvents;

  var drawer;
  function renderDrawer() {
    drawer = document.createElement('div');
    drawer.className = 'drawer';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML =
      '<div class="drawer-backdrop" data-close-cart></div>' +
      '<aside class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" tabindex="-1">' +
      '<div class="drawer-head"><h2 id="drawer-title">Sua sacola</h2>' +
      '<button type="button" class="icon-btn" data-close-cart aria-label="Fechar sacola">' + L.icon('close') + '</button></div>' +
      '<div class="drawer-content"></div></aside>';
    document.body.appendChild(drawer);
    bindLineEvents(drawer);
    drawer.addEventListener('click', function (e) { if (e.target.closest('[data-close-cart]')) closeCart(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeCart(); });
    updateDrawer();
  }

  function updateDrawer() {
    var box = $('.drawer-content', drawer);
    if (!Cart.items.length) {
      box.innerHTML = '<div class="empty">' +
        '<span class="empty-icon">' + L.icon('bag') + '</span>' +
        '<p class="empty-title">Sua sacola está vazia</p>' +
        '<p class="empty-text">Que tal escolher um copo pronto para presentear?</p>' +
        '<a class="btn btn-dark" href="pronta-entrega.html">Ver pronta entrega</a>' +
        '<a class="btn btn-link" href="crie-seu-copo.html">ou crie o seu do zero</a></div>';
      return;
    }
    var notes = [];
    if (Cart.has('pronta')) notes.push('Pronta entrega: envio até ' + fmtDate(L.datas.prontaEntrega));
    if (Cart.has('encomenda')) notes.push('Encomenda: pronto a partir de ' + fmtDate(L.datas.encomenda));
    var F = C.frete || {};
    var freteAuto = F.ativo !== false && C.recebimento.envio.ativo;
    var lim = freteAuto ? +F.gratisAcimaDe || 0 : 0;
    var sub = Cart.subtotal();
    var bar = '';
    if (lim) {
      var falta = Math.round((lim - sub) * 100) / 100;
      bar = '<div class="free-ship">' + (falta > 0
        ? '<p>Faltam <strong>' + L.fmtBRL(falta) + '</strong> para ganhar frete grátis</p>'
        : '<p><strong>Você ganhou frete grátis</strong> ' + L.icon('sparkle') + '</p>') +
        '<span class="free-bar"><span style="width:' + Math.min(100, Math.round(sub / lim * 100)) + '%"></span></span></div>';
    }
    box.innerHTML = '<ul class="lines">' + Cart.items.map(function (i) { return cartLineHTML(i); }).join('') + '</ul>' +
      '<div class="drawer-foot">' + bar +
      '<div class="sum-row"><span>Subtotal</span><strong>' + L.fmtBRL(sub) + '</strong></div>' +
      '<p class="drawer-note">' + L.icon('truck') + (freteAuto ? 'Frete calculado pelo CEP na próxima etapa.' : 'Frete combinado no atendimento.') + '</p>' +
      '<p class="drawer-note">' + L.icon('clock') + notes.join(' · ') + '</p>' +
      '<a class="btn btn-dark btn-block" href="sacola.html">Finalizar pedido' + L.icon('arrow') + '</a>' +
      '<button type="button" class="btn btn-link btn-block" data-close-cart>Continuar comprando</button></div>';
  }

  var lastFocus;
  function openCart() {
    if (page === 'sacola') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    lastFocus = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    setTimeout(function () { $('.drawer-panel', drawer).focus(); }, 50);
  }
  function closeCart() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  L.openCart = openCart;
  L.closeCart = closeCart;

  function updateCount() {
    var n = Cart.count();
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; el.hidden = n === 0; });
  }

  /* ---------------------------------------------------------------
     Textos dinâmicos (preços, prazos e datas vindos do config)
     --------------------------------------------------------------- */
  function bindTexts() {
    $$('i[data-icon]').forEach(function (el) { el.outerHTML = L.icon(el.getAttribute('data-icon')); });
    $$('[data-preco]').forEach(function (el) { el.textContent = L.fmtBRL(C.precos[el.getAttribute('data-preco')]); });
    $$('[data-prazo]').forEach(function (el) { el.textContent = C.prazos[el.getAttribute('data-prazo')]; });
    $$('[data-data]').forEach(function (el) { el.textContent = fmtDate(L.datas[el.getAttribute('data-data')]); });
    $$('[data-data-longa]').forEach(function (el) { el.textContent = fmtDateLong(L.datas[el.getAttribute('data-data-longa')]); });
    $$('[data-marca]').forEach(function (el) { el.textContent = C.marca[el.getAttribute('data-marca')] || ''; });
    $$('[data-instagram]').forEach(function (el) { el.href = L.instagramUrl(); });
    $$('[data-pagamentos]').forEach(function (el) { el.textContent = C.pagamentos.map(function (x) { return /^pix$/i.test(x) ? 'Pix' : x.charAt(0).toLowerCase() + x.slice(1); }).join(', ').replace(/, ([^,]*)$/, ' ou $1'); });
    L.textosPagamento(document);
  }

  /* Textos que mudam quando o pagamento no site está ligado:
     data-pag="online" aparece e data-pag="combinar" some */
  L.textosPagamento = function (root) {
    $$('[data-formas-online]', root).forEach(function (el) { el.textContent = L.pagamentoOnline.textoFormas(); });
    if (!$$('[data-pag]', root).length) return;
    L.pagamentoOnline.disponivel().then(function (ok) {
      if (!ok) return;
      $$('[data-pag]', root).forEach(function (el) { el.hidden = el.getAttribute('data-pag') !== 'online'; });
      if (L.pagamentoOnline.config.combinarPeloWhatsApp === false) $$('[data-se-combinar]', root).forEach(function (el) { el.remove(); });
    });
  };

  /* Revelação suave ao rolar a página */
  L.reveal = function (root) {
    var els = $$('[data-reveal]:not(.is-visible)', root).filter(function (el) {
      if (el.__rv) return false;
      el.__rv = true;
      return true;
    });
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el, i) { el.style.transitionDelay = Math.min(i % 4, 3) * 70 + 'ms'; io.observe(el); });
  };

  /* ---------------------------------------------------------------
     Inicialização
     --------------------------------------------------------------- */
  if (C.previa) {
    var pv = document.createElement('div');
    pv.className = 'previa-bar';
    pv.innerHTML = L.icon('info') + '<span><strong>Prévia para aprovação</strong> · ainda não recebe pedidos nem pagamentos de verdade</span>';
    document.body.insertBefore(pv, document.body.firstChild);
  }
  renderHeader();
  renderFooter();
  renderDrawer();
  renderFloatingWhatsApp();
  bindTexts();
  updateCount();
  Cart.on(function () { updateCount(); updateDrawer(); });

  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-open-cart]');
    if (open) { e.preventDefault(); openCart(); return; }
    var add = e.target.closest('[data-add]');
    if (add) {
      var r = Cart.add({ id: add.getAttribute('data-add'), modo: 'pronta', qtd: 1 });
      if (r.ok) openCart();
      else L.toast('Você já colocou todas as unidades disponíveis na sacola.');
    }
  });

  L.reveal();
})();
