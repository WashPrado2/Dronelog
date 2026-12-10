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
  /* Pausa nos envios (config.js → pausa): dias sem produção nem postagem */
  function emPausa(d) {
    var p = C.pausa || {}, k = ymd(d);
    return !!(p.inicio && p.fim && k >= p.inicio && k <= p.fim);
  }
  /* transporte = true: conta os dias dos Correios, que seguem andando
     nos dias sem produção e na pausa da loja (só fins de semana e feriados param) */
  function isWorkday(d, transporte) {
    var dow = d.getDay();
    if (dow === 0 || dow === 6) return false;
    var md = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if ((C.feriados || []).indexOf(md) > -1) return false;
    if (transporte) return true;
    if ((C.diasSemProducao || []).indexOf(ymd(d)) > -1) return false;
    if (emPausa(d)) return false;
    return true;
  }
  function addBusinessDays(n, from, transporte) {
    var d = new Date(from || Date.now());
    d.setHours(12, 0, 0, 0);
    var added = 0;
    while (added < n) {
      d.setDate(d.getDate() + 1);
      if (isWorkday(d, transporte)) added++;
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

  /* Faixa do topo: com os pedidos pausados, a mensagem da pausa; durante a
     pausa nos envios (e antes dela), o aviso da pausa, se houver um; senão, a
     faixa normal, que troca sozinha para avisoDepois a partir de avisoTrocaEm */
  function faixaTopo() {
    if (!L.pedidos.abertos) return L.pedidos.mensagem;
    var hoje = ymd(new Date());
    var p = C.pausa || {};
    if (p.aviso && p.fim && hoje <= p.fim) return p.aviso;
    if (C.avisoTrocaEm && hoje >= C.avisoTrocaEm) return C.avisoDepois || '';
    return C.aviso;
  }

  /* Datas previstas usadas em todo o site */
  L.datas = {
    prontaEntrega: addBusinessDays(C.prazos.prontaEntrega),
    encomenda: addBusinessDays(C.prazos.encomenda),
    personalizadoMin: addBusinessDays(C.prazos.personalizadoMin),
    personalizadoMax: addBusinessDays(C.prazos.personalizadoMax)
  };

  /* ---------------------------------------------------------------
     PEDIDOS ABERTOS OU PAUSADOS
     A dona pausa e reabre os pedidos no painel (painel.html), que guarda a
     situação no servidor (/api/status). Se o servidor não responder, vale
     o config.js (pedidos.abertos): o site nunca trava por causa disso.
     --------------------------------------------------------------- */
  var CP = C.pedidos || {};
  var MSG_PAUSA = CP.mensagemPausa || 'Estamos com os pedidos pausados no momento. Voltamos em breve!';
  var STATUS_KEY = 'loja:status:v1';
  var ouvintesPedidos = [];
  L.pedidos = { abertos: CP.abertos !== false, mensagem: MSG_PAUSA };
  try { // última situação vista nesta aba (até 10 min): evita piscar ao trocar de página
    var visto = JSON.parse(sessionStorage.getItem(STATUS_KEY) || 'null');
    if (visto && CP.abertos !== false && Date.now() - visto.t < 600000) L.pedidos = { abertos: visto.abertos !== false, mensagem: visto.mensagem || MSG_PAUSA };
  } catch (e) {}
  /* Avisa as páginas quando a situação muda (sem chamar na hora) */
  L.onPedidos = function (fn) { ouvintesPedidos.push(fn); };
  function definirPedidos(st) {
    var mudou = st.abertos !== L.pedidos.abertos || st.mensagem !== L.pedidos.mensagem;
    L.pedidos = st;
    try { sessionStorage.setItem(STATUS_KEY, JSON.stringify({ abertos: st.abertos, mensagem: st.mensagem, t: Date.now() })); } catch (e) {}
    if (!mudou) return;
    document.documentElement.classList.toggle('pedidos-pausados', !st.abertos);
    atualizarFaixa();
    ouvintesPedidos.forEach(function (fn) { fn(st); });
  }
  L.verificarPedidos = function () {
    if (CP.abertos === false || C.previa || !window.fetch) return Promise.resolve(L.pedidos);
    return fetch(CP.endpoint || '/api/status', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        definirPedidos({ abertos: j.abertos !== false, mensagem: String(j.mensagem || MSG_PAUSA).slice(0, 300) });
        return L.pedidos;
      })
      .catch(function () { return L.pedidos; }); // sem resposta: continua como estava
  };
  L.avisoPedidosPausados = function () {
    var dlg = L.dialog('<div class="dlg-head"><span class="dlg-icon">' + L.icon('clock') + '</span>' +
      '<h2 class="dlg-title">Pedidos pausados</h2>' +
      '<p class="dlg-text">' + esc(L.pedidos.mensagem) + '</p></div>' +
      '<div class="dlg-actions"><button type="button" class="btn btn-dark" data-ok>Entendi</button></div>');
    $('[data-ok]', dlg).addEventListener('click', function () { dlg.close(); });
  };
  function atualizarFaixa() {
    var txt = faixaTopo(), el = $('.announce');
    if (!txt) { if (el) el.remove(); return; }
    if (!el) {
      var h = $('.site-header');
      if (!h) return;
      el = document.createElement('div');
      el.className = 'announce';
      el.innerHTML = '<div class="container">' + L.icon('sparkle') + '<span class="announce-text"></span></div>';
      h.parentNode.insertBefore(el, h);
    }
    el.classList.toggle('is-pausa', !L.pedidos.abertos);
    $('.announce-text', el).textContent = txt;
  }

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
      if (!L.pedidos.abertos) return { ok: false, reason: 'pausa' };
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
  /* Aviso de cada pedido por e-mail para a loja (FormSubmit, ou outro
     serviço em formEndpoint). Uma prévia nunca envia. */
  L.emailEndpoint = function () {
    if (C.formEndpoint) return C.formEndpoint;
    var e = String(C.emailPedidos || '').trim();
    return e ? 'https://formsubmit.co/ajax/' + e : '';
  };

  /* Transforma a mensagem do pedido em campos ("Nome", "Itens"…), para o
     e-mail chegar como uma tabela fácil de ler. */
  L.camposDoPedido = function (texto) {
    var campos = {}, atual = null;
    String(texto || '').split('\n').forEach(function (linha, i) {
      var l = linha.trim();
      if (!l || i === 0) return;
      var m = l.match(/^\*([^*]+?):?\*\s*(.*)$/);
      if (m && /^(Pedido|Ideia) /.test(m[1])) return;
      if (m && !/^[\s_]/.test(m[1])) { atual = m[1]; campos[atual] = m[2]; return; } // "_" é reservado ao serviço de e-mail
      l = l.replace(/\*/g, '');
      if (atual) campos[atual] = campos[atual] ? campos[atual] + '\n' + l : l;
      else campos.Mensagem = (campos.Mensagem ? campos.Mensagem + '\n' : '') + l;
    });
    return campos;
  };

  L.copiaPorEmail = function (opts) {
    var url = L.emailEndpoint();
    if (!url || C.previa) return;
    var dados = opts.dados || {};
    var cli = dados.cliente || {};
    var corpo = {
      _subject: opts.assunto + ' · ' + C.marca.nomeCompleto,
      _template: 'table',
      _captcha: 'false'
    };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cli.email || '')) corpo._replyto = cli.email;
    corpo[dados.tipo === 'personalizado' ? 'Ideia' : 'Pedido'] = dados.codigo || '';
    Object.assign(corpo, L.camposDoPedido(opts.texto));
    if (corpo.Imagens) corpo.Imagens = corpo.Imagens.replace('vou enviar aqui na conversa', 'o cliente envia pela conversa (WhatsApp/Direct)');
    if (dados.tipo === 'pedido-online') corpo.Pagamento = (corpo.Pagamento || 'no site, pelo Mercado Pago') + ' — aguardando a confirmação (quando for aprovado, chega outro e-mail)';
    try {
      fetch(url, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(corpo)
      }).catch(function () {});
    } catch (e) { /* o pedido segue pelo WhatsApp/Instagram mesmo se o e-mail falhar */ }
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
    if (C.previa) { L.mostrarEnvioPrevia(opts.texto); return 'previa'; } // a prévia não manda nada de verdade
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

  /* Prévia para aprovação: mostra a mensagem que iria para a loja, sem abrir o WhatsApp */
  L.mostrarEnvioPrevia = function (texto) {
    L.dialog(
      '<div class="dlg-head"><span class="dlg-icon">' + L.icon('chat') + '</span>' +
      '<h2 class="dlg-title">Assim o pedido chega para a loja</h2>' +
      '<p class="dlg-text">No site publicado, este passo abre o ' + (L.whatsappUrl() ? 'WhatsApp da loja' : 'Direct do Instagram') +
      ' com a mensagem abaixo já escrita. Aqui é só a prévia: nada foi enviado.</p></div>' +
      '<textarea class="field-input manual-text" rows="9" readonly>' + esc(texto) + '</textarea>'
    );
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

  /* Letreiro ORBEIA desenhado com a letra da marca (vetorizado da arte da cliente).
     Usa a cor do texto (currentColor): marrom tostado no cabeçalho, creme no rodapé. */
  var LOGO_D = 'M183 696C166 695 158 692 145 686C139 683 128 676 122 672C120 670 117 668 115 666C109 661 95 647 89 641C89 640 87 638 85 636C83 632 75 623 74 621C73 618 70 614 69 613C68 612 62 602 59 596C58 594 56 590 54 587C53 584 51 580 50 578C49 576 47 572 46 569C44 566 43 562 42 561C41 559 41 558 40 557C40 557 34 542 33 539C33 538 32 536 32 536C31 533 26 517 24 508C19 492 13 462 12 452C12 450 11 447 11 446C10 440 7 407 6 388C5 372 6 341 7 320C8 304 8 302 10 285C11 280 12 273 12 271C12 269 13 266 13 264C14 261 14 257 15 254C16 250 16 246 17 245C17 243 17 240 18 237C19 233 20 229 21 223C21 222 22 220 22 218C23 215 26 200 28 194C29 191 30 187 31 185C34 174 41 153 43 148C44 146 45 142 51 129C52 127 66 98 67 96C68 95 69 94 69 93C70 92 74 85 74 85C74 84 84 69 88 65C89 64 90 63 90 62C90 62 95 56 98 53C99 52 101 49 104 47C113 38 127 27 136 21C139 20 150 15 151 14C152 14 153 13 154 13C159 11 172 8 180 6C185 6 201 6 206 7C219 10 231 14 243 22C247 24 251 27 252 28C257 32 269 42 270 43C270 43 272 46 276 50C279 54 282 57 283 58C283 59 285 62 287 64C289 66 290 68 290 68C290 69 290 69 290 69C291 69 296 77 298 80C299 82 301 85 303 89C305 92 308 98 310 101C311 105 313 108 313 109C314 109 314 111 315 112C315 113 317 116 318 119C321 125 321 126 323 131C325 135 331 155 332 158C332 159 333 162 334 166C337 176 338 177 339 184C340 187 341 191 342 193C343 198 345 210 346 216C347 218 348 223 348 228C350 236 352 248 353 262C356 280 356 282 357 301C359 326 360 375 358 397C356 422 356 427 356 429C355 430 355 436 354 442C353 447 353 454 352 456C352 458 351 462 351 464C351 466 350 470 350 472C349 473 348 479 347 483C346 494 345 498 342 509C341 514 339 520 339 522C336 533 328 559 324 568C323 570 322 573 321 576C320 578 318 582 317 585C316 588 315 591 315 591C314 592 306 608 305 610C304 611 304 612 304 612C304 613 292 631 286 639C285 641 283 643 282 644C280 648 265 662 257 669C251 675 239 683 233 685C227 688 217 693 215 693C214 693 213 693 212 694C204 696 190 697 183 696ZM695 696C691 695 673 693 669 692C661 691 650 688 633 682C631 681 628 680 626 679C624 678 622 677 622 677C621 677 618 676 610 671C602 666 591 659 587 656C585 655 584 653 583 653C581 651 578 649 575 647C565 637 562 634 556 628C553 624 548 618 547 616C545 614 543 611 542 610C540 607 527 589 525 584C522 579 521 577 518 573C517 570 515 567 514 565C512 561 507 551 505 547C503 542 501 538 499 535C499 534 498 532 498 532C498 532 497 530 496 528C494 524 491 515 490 512C490 511 489 509 488 508C484 498 474 473 474 471C474 470 474 469 473 468C472 466 471 462 466 451C465 448 464 444 464 444C461 436 459 431 458 428C457 424 455 418 453 413C452 411 451 408 450 406C448 401 447 398 446 398C445 397 439 398 438 399C438 399 438 459 438 533C438 606 438 667 437 667C437 667 434 668 425 668C415 668 412 667 411 667C411 666 410 655 410 496C410 99 410 49 409 48C408 48 400 48 399 49C399 50 399 145 399 358C399 664 399 666 398 667C397 668 382 668 382 667C381 666 381 577 381 404C381 259 380 120 380 95C380 65 380 49 380 49C379 48 378 48 376 48C370 48 370 48 370 40C371 36 371 33 371 33C371 33 390 33 412 33C457 33 458 33 472 36C478 37 487 40 490 41C494 43 501 46 502 47C502 47 505 48 507 49C513 53 516 55 520 58C521 59 524 62 526 63C530 66 533 69 541 77C549 86 559 100 565 113C566 116 568 119 569 121C569 122 570 123 570 124C570 124 570 125 570 125C571 126 575 137 577 145C582 163 585 181 584 202C584 215 583 232 581 241C580 243 579 247 579 250C577 257 575 266 574 269C573 272 570 277 569 280C569 282 568 284 567 286C567 287 566 289 566 289C566 290 558 305 554 312C551 317 543 329 541 332C539 334 537 337 536 338C530 345 516 359 508 365C507 365 506 367 504 368C502 369 497 373 497 373C497 373 495 374 493 376C490 377 487 379 485 380C483 381 480 383 478 384C475 385 473 387 473 387C473 386 469 388 465 390C464 390 462 391 461 391C459 392 458 393 459 394C460 395 461 397 462 400C463 402 464 405 465 406C465 407 466 409 467 411C468 413 469 416 469 417C470 419 472 423 474 428C474 430 476 435 478 439C479 443 481 448 482 450C483 453 485 457 486 459C489 466 489 468 491 472C493 478 495 482 496 485C497 487 499 490 499 492C501 497 505 506 509 513C524 544 530 557 531 557C531 557 532 557 532 558C532 558 539 571 543 576C544 579 547 583 548 585C549 587 550 589 550 589C551 589 552 590 552 592C553 594 555 595 556 596C556 597 558 600 560 602C561 604 563 607 564 608C565 609 567 611 568 612C575 621 577 624 584 630C587 634 592 639 596 642C599 644 602 647 603 648C605 650 610 654 611 654C611 654 613 655 615 657C617 658 620 660 622 661C629 665 634 668 636 669C636 669 639 670 642 672C645 674 648 675 649 675C650 675 651 676 652 676C662 681 681 685 694 687C700 687 703 687 699 686C671 678 652 670 631 656C625 652 617 646 614 644C613 643 611 641 609 639C607 638 605 636 604 635C599 630 592 622 589 619C587 617 584 613 582 611C580 609 578 606 578 606C578 606 578 605 577 605C577 604 575 603 574 601C573 600 572 598 571 598C571 597 570 596 570 596C570 596 569 595 568 593C565 590 558 579 550 567C549 564 545 559 543 554C540 549 537 545 537 544C536 544 534 538 531 533C528 527 524 519 522 516C520 512 517 507 517 505C515 501 510 491 507 485C506 482 505 481 506 480C506 480 505 479 504 477C503 475 502 472 502 472C501 471 500 468 499 467C499 465 498 463 498 463C498 463 497 461 497 459C496 458 494 455 493 452C493 450 491 448 491 447C490 445 490 444 490 444C490 444 489 442 488 440C488 438 485 432 483 426C481 421 479 416 478 415C477 413 476 408 473 400C473 399 473 398 473 397C474 397 487 397 488 397C490 398 493 404 495 408C495 410 497 413 498 416C501 421 504 428 505 431C506 434 508 437 514 450C517 456 520 463 521 466C522 468 523 470 523 470C524 471 527 477 534 492C537 497 540 503 541 504C542 506 544 511 546 515C550 522 552 525 552 526C553 527 554 528 555 530C556 533 559 538 561 542C564 546 566 550 566 550C566 550 567 552 568 554C570 556 572 560 573 562C578 569 594 594 596 596C597 598 601 603 603 605C603 606 607 611 611 615C614 619 618 623 618 624C619 625 619 625 619 625C620 624 620 51 620 49C619 48 619 48 615 48C612 48 610 47 610 47C610 47 609 38 610 35L610 33L654 33C702 33 704 33 717 36C726 38 733 40 741 44C743 44 744 45 744 45C745 45 752 50 757 52C766 58 777 70 784 81C787 86 792 96 794 101C794 104 795 107 796 108C797 113 799 124 800 132C800 145 799 158 796 170C795 176 793 182 792 184C790 190 784 202 782 206C780 207 779 209 779 210C777 213 774 217 769 223C764 229 750 241 746 244C745 245 743 246 742 247C737 250 719 260 718 260C717 260 717 260 717 260C717 261 719 261 721 262C726 263 735 267 740 269C743 270 745 271 745 271C745 271 747 272 749 273C760 280 774 290 783 300C790 307 792 309 794 312C795 313 798 317 800 320C806 328 810 335 816 346C816 347 817 348 817 348C818 349 818 350 818 350C818 351 819 354 821 356C828 372 834 396 836 410C838 429 839 449 838 460C837 462 837 469 836 474C835 480 835 484 834 485C834 485 834 486 834 487C834 489 830 505 828 509C828 510 827 512 827 514C826 515 826 517 825 517C825 518 825 518 825 518C825 519 818 536 816 539C815 540 814 543 813 545C812 547 811 549 811 549C810 549 810 550 809 551C807 555 805 559 804 560C803 561 800 565 798 568C795 572 793 575 792 576C791 577 788 581 784 585C771 598 756 610 741 619C740 619 738 620 738 621C738 621 738 621 737 621C737 621 735 622 732 623C726 626 720 628 717 629C696 635 689 636 670 636C654 636 650 636 650 635C650 634 649 502 649 341C649 110 649 49 648 48C648 48 646 48 643 48C640 48 639 48 638 49C638 50 638 95 638 341C638 509 638 632 637 632C637 633 636 633 632 633C630 633 628 633 628 633C628 634 633 639 639 644C640 645 643 647 646 649C649 651 651 653 651 653C652 653 653 654 656 656C660 658 667 662 667 662C668 662 669 663 670 664C672 666 685 671 693 673C719 683 746 683 775 675C779 674 786 671 792 668C798 665 799 665 800 666C801 667 800 669 797 671C790 676 776 683 765 687C763 687 759 688 757 689C749 692 745 693 742 693C726 695 724 695 711 696C704 696 697 696 695 696ZM199 681C209 678 219 669 229 655C232 651 234 647 234 647C234 647 235 645 236 642C240 637 247 620 250 612C253 604 257 593 258 590C260 580 262 574 263 573C263 572 264 567 265 561C266 559 267 555 267 554C268 550 271 537 272 530C272 527 273 524 273 523C276 508 281 470 282 454C288 386 288 319 283 263C283 258 282 249 282 244C281 239 281 235 281 234C281 233 280 230 280 227C279 224 279 219 279 217C278 215 278 211 277 209C275 191 270 161 266 145C264 136 263 133 262 130C261 125 259 118 258 117C258 117 258 116 258 116C258 115 254 103 253 99C252 98 251 96 251 94C248 85 241 70 236 62C235 61 235 60 234 59C232 54 220 40 216 36C207 27 199 23 190 24C185 24 183 24 177 27C169 31 164 36 152 51C150 52 149 55 148 56C147 58 144 62 142 66C141 68 139 71 138 72C137 74 136 76 136 76C134 78 124 101 122 106C122 107 122 108 121 109C120 110 112 138 109 149C108 153 107 156 107 157C106 157 106 159 105 161C105 163 104 168 103 171C103 174 102 179 101 182C100 184 100 187 99 188C99 189 98 194 98 198C97 202 96 209 95 214C93 229 91 238 90 254C89 258 89 262 89 263C88 264 87 277 87 286C86 290 86 296 86 302C85 307 85 315 84 320C84 334 84 398 84 412C85 419 85 428 86 433C86 441 86 446 89 468C89 472 90 478 90 483C91 487 91 492 91 493C92 494 92 498 93 501C95 516 98 532 102 547C103 553 105 559 105 561C106 566 112 584 115 589C115 590 116 592 117 595C120 603 121 608 125 615C127 619 128 622 128 622C128 623 135 634 136 636C138 639 142 645 145 649C149 656 159 666 164 671C170 676 177 680 182 681C186 682 195 682 199 681ZM220 679C220 678 222 677 225 676C229 673 234 670 234 670C234 669 235 669 235 669C239 667 255 651 258 645C258 644 259 643 260 641C265 635 278 611 281 601C282 599 283 597 284 595C285 591 288 583 290 579C290 577 292 573 292 571C293 569 294 565 295 563C295 561 296 557 297 555C298 554 298 552 298 551C298 551 298 550 298 549C299 547 302 537 304 529C310 501 312 489 314 470C315 466 316 457 316 451C318 438 319 424 320 409C320 404 321 397 321 392C322 381 322 325 321 312C321 307 320 299 320 295C319 286 319 275 318 268C317 256 315 240 315 239C315 239 314 236 314 233C314 231 313 227 313 225C313 223 312 220 312 217C310 203 308 192 305 180C304 176 303 171 302 169C301 163 300 157 299 156C299 156 299 154 298 152C297 145 289 123 284 108C281 101 282 102 276 90C274 85 271 80 271 79C270 78 269 76 269 75C268 74 267 72 267 72C265 68 258 58 251 49C248 46 239 37 235 34C234 34 232 32 231 31C229 30 219 25 218 25C217 25 218 26 220 28C224 30 237 43 240 48C245 54 250 62 250 62C250 63 251 64 252 65C254 69 261 81 263 87C264 89 265 92 266 93C267 96 271 107 273 113C275 116 276 121 277 124C279 129 280 134 282 139C282 140 283 143 283 144C286 153 289 165 290 169C290 171 291 174 291 175C292 180 297 206 298 215C299 219 299 223 300 226C300 228 301 232 301 235C301 238 302 244 303 248C304 262 306 286 307 314C309 350 307 413 303 450C302 456 300 477 299 481C299 483 298 486 298 488C298 491 297 495 297 497C296 499 296 503 295 505C295 507 294 511 294 513C293 515 293 519 292 521C292 523 291 527 291 529C290 531 289 535 289 537C288 539 288 542 287 544C284 553 283 558 283 561C282 565 279 573 276 581C275 584 274 587 274 587C274 588 274 589 274 589C273 590 272 592 271 594C271 597 269 600 269 601C268 602 268 603 268 603C268 603 267 605 266 607C265 611 265 611 262 616C261 620 253 635 252 637C251 638 249 641 248 643C245 648 239 657 236 660C233 664 222 675 220 676C219 677 218 678 218 678C217 679 219 679 220 679ZM160 678C160 678 153 672 151 670C150 669 148 668 147 666C137 655 133 652 129 645C127 643 125 640 124 638C123 637 122 636 122 636C122 636 121 634 120 632C118 630 117 628 117 628C117 628 116 626 115 623C113 621 112 618 111 617C110 616 109 613 108 611C107 609 106 608 106 608C106 608 105 605 104 602C101 598 100 594 97 588C94 581 88 563 87 559C86 558 85 554 84 551C83 548 82 544 82 543C80 536 76 523 75 517C75 514 73 508 73 506C71 498 71 496 67 475C65 463 64 447 62 433C62 429 62 424 61 421C61 418 61 407 60 395C59 355 61 305 65 266C67 254 71 226 72 219C73 218 73 215 74 212C74 209 75 206 75 205C76 204 76 202 76 201C77 197 80 181 84 170C84 168 85 164 86 161C86 159 88 155 88 152C89 150 90 146 91 143C93 138 94 134 96 129C97 127 98 124 99 122C105 106 117 82 126 68C130 62 136 53 139 50C140 48 142 46 142 45C146 41 149 37 151 36C152 35 154 33 155 32C157 30 159 28 161 27C165 25 164 24 158 26C153 28 151 30 144 35C134 42 125 52 117 62C114 67 109 75 106 78C106 79 104 83 102 87C99 91 98 94 98 94C98 94 96 98 94 102C92 106 90 111 89 112C89 114 87 116 87 118C86 120 85 122 85 122C85 122 85 123 84 124C84 125 83 127 82 128C82 130 80 135 78 141C76 147 74 153 74 154C74 155 73 156 73 157C72 158 66 179 62 196C60 205 58 214 58 217C58 219 57 222 57 224C56 228 56 230 53 245C51 262 50 268 49 280C48 291 47 298 45 319C43 351 44 403 48 440C49 446 50 454 50 456C50 459 51 464 52 467C52 471 53 476 54 479C54 483 55 487 55 489C58 505 69 548 73 556C73 558 74 560 74 560C74 561 75 563 78 571C78 572 79 575 80 577C81 578 82 581 83 583C84 585 84 587 84 587C84 587 86 590 88 594C93 607 96 612 97 613C98 614 98 614 98 615C98 615 99 617 101 620C103 623 105 626 105 628C107 631 111 637 117 644C119 647 122 650 122 651C123 652 124 653 124 653C124 653 127 655 130 658C135 663 137 665 143 669C144 670 147 672 148 673C151 675 154 676 157 678C160 679 160 679 160 678ZM902 668C895 668 890 667 890 667C889 666 889 617 889 360C889 191 889 52 889 51L888 48L883 48C879 48 878 48 878 49C877 50 877 111 877 358C877 527 877 666 877 667C876 667 875 667 869 667C864 667 860 667 860 667C859 667 859 644 859 468C859 359 859 269 859 269C859 269 853 269 847 268L836 268L836 261C836 255 836 253 837 253C837 253 842 253 848 253L859 252L859 251C859 247 859 56 859 52L859 48L854 48C851 48 850 48 850 47C849 46 849 34 849 33C850 33 1019 33 1019 34C1019 34 1020 37 1020 41L1020 47L1019 48C1018 48 1000 49 968 49C929 49 918 49 918 49C918 50 917 233 918 245L918 252L960 253L1002 253L1002 260C1002 265 1002 267 1001 268C1001 268 994 269 960 269C938 269 919 269 919 269C918 270 918 653 919 654C920 654 934 654 942 652C953 651 968 646 978 641C987 637 996 631 1001 627C1003 626 1005 624 1007 623C1008 622 1011 619 1014 617C1016 615 1020 611 1022 610C1024 608 1027 605 1027 604C1028 603 1031 600 1034 597C1036 594 1039 591 1040 589C1041 588 1043 586 1044 584C1047 580 1048 580 1048 592L1049 599L1047 603C1043 609 1039 614 1031 623C1027 627 1024 631 1024 631C1023 631 1022 632 1020 634C1016 638 1012 640 1007 644C1005 645 1002 647 1001 648C998 650 987 655 980 658C975 660 965 664 958 665C949 668 926 669 902 668ZM1065 667C1064 667 1064 631 1064 351C1064 126 1064 35 1064 34C1064 33 1065 33 1073 33C1080 33 1082 33 1082 34C1083 34 1083 666 1083 667C1082 668 1066 668 1065 667ZM1096 667C1096 667 1095 666 1095 666C1095 665 1095 523 1095 349C1095 105 1095 34 1096 34C1096 33 1121 33 1122 34C1122 34 1122 82 1123 297C1123 409 1123 503 1123 504L1123 507L1126 504C1127 501 1130 497 1132 493C1135 490 1137 487 1137 486C1138 485 1146 475 1149 471C1157 462 1167 451 1178 442C1188 433 1205 421 1214 415C1216 415 1218 414 1219 413C1221 411 1229 408 1234 405C1240 403 1255 397 1257 397C1257 397 1258 397 1258 397C1258 396 1259 396 1260 396C1261 396 1263 395 1266 394C1268 394 1270 393 1272 393C1273 393 1275 392 1277 392C1278 392 1283 391 1288 390C1303 389 1323 390 1337 393C1340 394 1342 394 1342 394C1343 393 1343 382 1343 381C1342 381 1338 380 1332 378C1312 374 1284 376 1263 382C1259 383 1251 386 1246 387C1241 389 1226 396 1226 397C1226 397 1226 397 1225 397C1224 397 1215 402 1205 409C1198 414 1195 416 1189 421C1188 422 1186 423 1185 424C1179 428 1159 447 1156 452C1155 453 1152 456 1150 458C1148 460 1146 464 1144 465C1140 472 1132 481 1132 481C1131 479 1138 465 1145 454C1148 450 1156 439 1159 435L1162 431L1162 403C1162 388 1161 360 1161 340C1161 321 1161 281 1161 252C1160 189 1161 184 1164 162C1166 150 1168 141 1170 136C1175 119 1179 109 1185 96C1187 92 1187 91 1191 85C1193 82 1194 79 1194 79C1194 79 1195 77 1196 76C1197 74 1199 72 1199 71C1203 66 1213 55 1219 48C1224 43 1232 37 1233 37C1233 37 1235 36 1238 34C1249 26 1259 22 1274 21C1283 20 1291 20 1303 23C1309 25 1319 29 1324 32C1326 33 1327 34 1328 34C1334 38 1342 45 1350 52C1356 59 1360 63 1366 71C1371 80 1371 79 1380 97C1383 102 1386 110 1389 116C1389 118 1390 121 1391 122C1391 124 1392 127 1393 129C1393 131 1394 134 1394 134C1394 135 1395 139 1396 142C1397 145 1397 148 1398 149C1398 150 1398 154 1399 158C1400 164 1400 168 1401 180C1402 185 1402 666 1402 667C1401 668 1375 668 1374 667C1374 666 1373 607 1373 461C1372 257 1372 179 1371 172C1371 169 1370 165 1370 162C1370 157 1368 144 1367 138C1366 136 1366 133 1365 131C1364 126 1363 120 1361 112C1357 101 1356 98 1354 93C1353 92 1353 91 1353 91C1353 91 1351 87 1349 83C1345 74 1342 69 1339 66C1338 65 1337 63 1337 62C1335 60 1328 52 1325 50C1321 46 1320 46 1322 49C1325 54 1331 63 1333 66C1338 75 1344 89 1347 99C1350 110 1352 120 1354 130C1357 146 1358 153 1359 165C1359 171 1360 178 1360 181C1360 186 1361 353 1361 538C1362 649 1362 667 1361 667C1361 667 1357 667 1352 667C1345 667 1345 667 1344 666C1343 665 1343 648 1343 542C1343 474 1343 418 1343 417C1342 415 1342 415 1338 414C1335 413 1325 411 1318 410C1311 409 1289 409 1282 410C1271 411 1266 412 1256 414C1247 416 1240 419 1234 422C1233 422 1231 423 1230 423C1228 424 1224 426 1222 427L1218 429L1218 548L1218 667L1205 667C1195 667 1192 667 1192 667C1192 667 1191 617 1191 557C1191 474 1191 448 1191 447C1190 447 1190 447 1189 448C1188 448 1186 450 1184 451C1182 453 1180 455 1180 455C1180 456 1180 483 1180 561C1180 642 1179 666 1179 667C1178 668 1163 668 1163 667C1162 666 1162 644 1162 569C1162 489 1162 471 1161 471C1161 471 1153 479 1150 483C1149 484 1148 485 1148 485C1148 485 1143 492 1138 498C1133 504 1126 514 1124 519L1122 522L1123 594C1123 636 1123 666 1122 666L1122 668L1110 667C1103 667 1097 667 1096 667ZM696 621C710 618 719 614 730 606C736 601 741 596 747 589C751 583 753 580 756 575C757 572 759 569 760 568C760 568 761 566 762 565C762 564 763 561 764 560C766 555 768 550 770 546C771 543 771 542 772 541C772 541 773 537 776 526C778 521 781 509 782 502C786 476 787 470 787 447C787 421 787 410 784 391C782 383 779 366 778 365C778 365 778 364 778 364C778 363 774 350 773 349C773 348 773 347 772 345C771 343 771 342 771 341C770 341 770 339 769 338C768 335 767 331 764 325C763 323 762 321 762 321C762 321 761 319 760 318C759 316 757 313 754 308C749 300 739 288 732 284C721 276 715 273 703 271C695 270 687 270 680 270L677 271L677 273C677 274 677 353 677 448L677 621L678 621C679 622 693 621 696 621ZM772 582C774 581 777 577 778 575C779 575 781 572 782 570C785 566 792 557 793 554C793 553 795 550 797 546C802 536 807 524 809 514C810 511 811 509 811 508C812 506 816 485 818 472C818 466 818 423 818 417C815 395 810 376 803 357C801 351 791 331 788 326C783 319 774 307 771 305C769 303 770 304 774 310C775 313 777 316 777 316C777 316 778 318 779 320C787 333 794 351 799 370C802 379 805 396 805 403C806 406 806 411 807 414C808 424 808 455 807 468C806 479 806 483 803 497C803 502 803 502 801 510C798 524 795 532 794 533C794 533 794 534 794 534C794 535 789 547 787 552C786 555 784 559 783 562C780 567 773 580 771 582C770 583 770 584 770 584C771 584 772 583 772 582ZM1184 409C1186 407 1188 405 1189 404L1191 402L1191 359C1190 305 1190 191 1191 178C1191 169 1191 166 1193 154C1193 146 1195 135 1196 132C1199 117 1201 111 1203 104C1204 100 1206 96 1206 94C1207 91 1214 77 1217 72C1221 65 1222 64 1221 64C1221 63 1215 69 1212 73C1209 77 1205 84 1204 86C1203 88 1201 91 1200 94C1195 104 1190 117 1187 129C1183 145 1182 153 1180 166C1178 185 1178 190 1178 302C1178 360 1179 409 1179 410C1179 411 1179 412 1179 412C1180 412 1182 411 1184 409ZM447 382C453 380 462 376 465 374C466 374 467 373 467 373C469 372 478 366 480 364C481 363 483 361 486 359C491 354 501 344 504 339C506 336 507 334 508 333C511 330 516 321 521 311C526 302 528 299 530 293C530 293 530 292 530 291C532 286 537 270 538 263C542 249 542 244 543 238C543 235 544 232 544 230C546 221 546 182 544 171C543 158 540 143 539 141C539 141 539 139 538 137C537 134 534 122 533 120C532 119 531 117 530 114C529 111 527 108 526 106C525 105 524 102 523 100C522 99 521 97 521 96C520 95 519 94 518 92C514 85 502 72 496 67C494 65 491 64 490 63C489 62 485 59 481 57C477 55 474 54 474 53C474 53 473 53 471 53C470 52 467 51 464 51C459 49 454 49 445 48C438 48 438 48 437 49C437 50 437 91 437 216C437 308 438 383 438 383C438 384 441 383 447 382ZM1222 381C1224 380 1227 378 1228 377C1230 377 1233 375 1235 374C1237 372 1240 371 1241 370C1242 370 1244 369 1246 368C1248 367 1250 367 1250 366C1251 366 1252 366 1254 365C1256 365 1259 363 1261 363C1269 360 1283 357 1294 355C1307 354 1324 354 1332 356C1334 356 1337 357 1339 357L1342 357L1343 351C1343 346 1343 323 1342 215C1342 176 1342 163 1340 151C1340 145 1338 127 1337 124C1336 115 1335 111 1332 102C1329 89 1327 83 1324 76C1324 75 1323 73 1323 72C1321 66 1314 55 1309 49C1299 39 1289 35 1276 36C1267 37 1260 41 1253 48C1247 54 1238 65 1237 70C1236 70 1235 73 1234 76C1230 83 1230 83 1228 88C1226 96 1223 106 1221 120C1219 127 1218 143 1217 154C1216 166 1216 381 1217 382C1218 383 1218 383 1222 381ZM693 254C701 252 706 250 715 244C719 242 722 240 727 235C733 228 738 223 738 222C738 221 738 221 738 221C740 221 750 203 753 195C754 193 755 191 755 190C756 188 759 178 761 171C765 154 764 122 760 110C759 109 758 106 757 102C753 91 749 83 741 74C737 69 736 67 733 65C731 64 730 63 730 63C729 62 721 57 718 55C713 53 708 51 701 49C697 49 694 48 687 48C682 48 677 48 677 49C677 49 677 70 677 151C677 208 677 254 677 254C677 255 678 255 678 255C680 256 688 255 693 254Z';
  function logo() {
    return '<a class="logo" href="index.html" aria-label="' + esc(C.marca.nomeCompleto) + ' — início">' +
      '<svg class="logo-mark" viewBox="0 0 1408 703" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="' + LOGO_D + '"/></svg>' +
      '<span class="logo-sub">' + esc(C.marca.complemento) + '</span></a>';
  }

  function renderHeader() {
    var mount = $('#site-header');
    if (!mount) return;
    var links = NAV.map(function (n) {
      return '<a href="' + n.href + '"' + (n.id === page ? ' aria-current="page"' : '') + '>' + n.label + '</a>';
    }).join('');
    mount.outerHTML =
      (faixaTopo() ? '<div class="announce' + (L.pedidos.abertos ? '' : ' is-pausa') + '"><div class="container">' + L.icon('sparkle') + '<span class="announce-text">' + esc(faixaTopo()) + '</span></div></div>' : '') +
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
      else if (r.reason === 'pausa') L.avisoPedidosPausados();
      else L.toast('Você já colocou todas as unidades disponíveis na sacola.');
    }
  });

  document.documentElement.classList.toggle('pedidos-pausados', !L.pedidos.abertos);
  L.verificarPedidos();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') L.verificarPedidos(); });

  L.reveal();
})();
