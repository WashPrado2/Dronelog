/* =====================================================================
   PRÉVIA DO COPO (SVG)
   Desenha um copo de vidro modelo lata com glitter flutuante, tampa de
   cubos de gelo, arte e nome. Usado no "Crie seu copo" e na página
   inicial. Também exporta a prévia como imagem PNG.
   ===================================================================== */
(function () {
  'use strict';
  var L = (window.LOJA = window.LOJA || {});

  L.GLITTER = [
    { id: 'dourado', nome: 'Dourado', cor: '#D4A53A' },
    { id: 'prata', nome: 'Prata', cor: '#BCC1CB' },
    { id: 'rose', nome: 'Rosé', cor: '#E6A79C' },
    { id: 'vermelho', nome: 'Vermelho', cor: '#D21F32' },
    { id: 'verde', nome: 'Verde', cor: '#22924E' },
    { id: 'pink', nome: 'Pink', cor: '#E13C92' },
    { id: 'lilas', nome: 'Lilás', cor: '#A58AE0' },
    { id: 'azul', nome: 'Azul', cor: '#2E6CDF' },
    { id: 'azul-bebe', nome: 'Azul bebê', cor: '#8EC5EF' },
    { id: 'preto', nome: 'Preto', cor: '#2A2521' },
    { id: 'holografico', nome: 'Holográfico', cor: 'holo' }
  ];
  L.FONTES = [
    { id: 'cursiva', nome: 'Cursiva', familia: 'Dancing Script', peso: 700, fallback: 'cursive' },
    { id: 'divertida', nome: 'Divertida', familia: 'Fredoka', peso: 600, fallback: 'sans-serif' },
    { id: 'classica', nome: 'Clássica', familia: 'Fraunces', peso: 600, fallback: 'serif' },
    { id: 'moderna', nome: 'Moderna', familia: 'Plus Jakarta Sans', peso: 800, fallback: 'sans-serif' }
  ];
  L.CORES_TEXTO = [
    { id: 'vermelho', nome: 'Vermelho', cor: '#C8102E' },
    { id: 'verde', nome: 'Verde', cor: '#1F7A44' },
    { id: 'dourado', nome: 'Dourado', cor: '#B9861C' },
    { id: 'rosa', nome: 'Rosa', cor: '#D9468D' },
    { id: 'lilas', nome: 'Lilás', cor: '#7A5BC4' },
    { id: 'azul', nome: 'Azul', cor: '#2453B8' },
    { id: 'preto', nome: 'Preto', cor: '#1E1A16' },
    { id: 'branco', nome: 'Branco', cor: '#FFFFFF' }
  ];
  L.TAMPAS = [
    { id: 'gelo', nome: 'Cubos de gelo', desc: 'Topper de gelo em acrílico' },
    { id: 'gelo-luzes', nome: 'Gelo com luzinhas', desc: 'Gelo + pisca-pisca decorativo' },
    { id: 'lisa', nome: 'Tampa lisa', desc: 'Transparente, sem topper' }
  ];
  L.PREENCHIMENTOS = [
    { id: 'glitter', nome: 'Glitter flutuante', desc: 'Brilho que se move entre as paredes' },
    { id: 'neve', nome: 'Neve', desc: 'Flocos brancos, clima de inverno' },
    { id: 'cristal', nome: 'Cristal', desc: 'Transparente, a arte em destaque' }
  ];

  var VB = { x: 0, y: -16, w: 400, h: 690 };
  var BODY = 'M96 190 L304 190 C312 196 318 210 318 232 L318 588 Q318 616 290 616 L110 616 Q82 616 82 588 L82 232 C82 210 88 196 96 190 Z';
  var INNER = 'M102 197 L298 197 C305 202 310 213 310 233 L310 586 Q310 607 288 607 L112 607 Q90 607 90 586 L90 233 C90 213 95 202 102 197 Z';
  var PRINT = { x: 98, y: 236, w: 204, h: 356 };
  var TEXT_Y = { topo: 276, centro: 412, base: 540 };
  var uid = 0;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return (r() + r() + r()) / 3; }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255;
    var t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    R = Math.round((t - R) * p + R); G = Math.round((t - G) * p + G); B = Math.round((t - B) * p + B);
    return '#' + ((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1);
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ----- tampa: cubos de gelo isométricos ----- */
  function cube(cx, cy, s, rot) {
    var k = 0.87;
    var pt = function (a) { return a.map(function (p) { return f(p[0]) + ',' + f(p[1]); }).join(' '); };
    var top = [[0, -s], [s * k, -s * 0.5], [0, 0], [-s * k, -s * 0.5]];
    var left = [[-s * k, -s * 0.5], [0, 0], [0, s], [-s * k, s * 0.5]];
    var right = [[0, 0], [s * k, -s * 0.5], [s * k, s * 0.5], [0, s]];
    var hex = [[0, -s], [s * k, -s * 0.5], [s * k, s * 0.5], [0, s], [-s * k, s * 0.5], [-s * k, -s * 0.5]];
    var inner = [[0, -s * 0.62], [s * 0.52, -s * 0.32], [s * 0.52, s * 0.3], [0, s * 0.6], [-s * 0.52, s * 0.3], [-s * 0.52, -s * 0.32]];
    return '<g transform="translate(' + f(cx) + ' ' + f(cy) + ') rotate(' + f(rot) + ')">' +
      '<polygon points="' + pt(hex) + '" fill="rgba(214,226,236,.22)" stroke="rgba(96,116,136,.55)" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<polygon points="' + pt(top) + '" fill="rgba(255,255,255,.62)" stroke="rgba(255,255,255,.95)" stroke-width="1" stroke-linejoin="round"/>' +
      '<polygon points="' + pt(left) + '" fill="rgba(226,236,244,.32)" stroke="rgba(255,255,255,.9)" stroke-width="1" stroke-linejoin="round"/>' +
      '<polygon points="' + pt(right) + '" fill="rgba(160,182,202,.34)" stroke="rgba(255,255,255,.9)" stroke-width="1" stroke-linejoin="round"/>' +
      '<polygon points="' + pt(inner) + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".8" stroke-linejoin="round"/>' +
      '<path d="M' + f(-s * 0.5) + ' ' + f(-s * 0.4) + ' L' + f(-s * 0.08) + ' ' + f(-s * 0.68) + '" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M' + f(s * 0.62) + ' ' + f(s * 0.05) + ' L' + f(s * 0.62) + ' ' + f(s * 0.32) + '" stroke="rgba(90,110,130,.4)" stroke-width="1" stroke-linecap="round"/>' +
      '</g>';
  }
  function bulb(x, y, rot, c) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' +
      '<circle r="9" cy="2" fill="' + c + '" opacity=".16"/>' +
      '<rect x="-3.2" y="-12" width="6.4" height="6.6" rx="1.3" fill="#1d1b19"/>' +
      '<path d="M-4.6 -5.8 C-6.4 0 -3.8 7.5 0 8.6 C3.8 7.5 6.4 0 4.6 -5.8 Z" fill="' + c + '"/>' +
      '<ellipse cx="-1.7" cy="-.8" rx="1.2" ry="3" fill="#fff" opacity=".6"/></g>';
  }

  function Cup(el, opts) {
    this.el = el;
    this.id = 'cup' + (++uid);
    this.opts = Object.assign({
      preenchimento: 'glitter', glitter: ['dourado', 'rose'], tampa: 'gelo', imagem: null, imgAspect: 1,
      imgEscala: 1, imgPosY: 0.5, texto: '', fonte: 'cursiva', corTexto: '#C8102E', posTexto: 'centro', seed: 11,
      label: ''
    }, opts || {});
    this.sig = {};
    this.build();
    this.update();
  }

  Cup.prototype.build = function () {
    var id = this.id;
    var r = rng(5);
    var bokeh = [[48, 84, 34, '#F2CF8E', 0.5], [344, 62, 26, '#F5DDAA', 0.55], [376, 214, 42, '#EDC27E', 0.32], [22, 318, 24, '#F4DAA8', 0.38], [362, 430, 20, '#F5E0B6', 0.4], [70, 520, 16, '#F2D29C', 0.3]];
    var bk = bokeh.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="' + b[3] + '" opacity="' + b[4] + '"/>'; }).join('');
    this.el.innerHTML =
      '<svg class="cup-svg" viewBox="' + VB.x + ' ' + VB.y + ' ' + VB.w + ' ' + VB.h + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prévia do copo">' +
      '<defs>' +
      '<linearGradient id="' + id + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8F1E7"/><stop offset=".72" stop-color="#EFE3D3"/><stop offset="1" stop-color="#E5D4BF"/></linearGradient>' +
      '<filter id="' + id + 'blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>' +
      '<filter id="' + id + 'soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>' +
      '<linearGradient id="' + id + 'glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".16" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset=".84" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".58"/></linearGradient>' +
      '<linearGradient id="' + id + 'lid" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".82"/><stop offset=".3" stop-color="#EEF2F5" stop-opacity=".5"/><stop offset=".7" stop-color="#EEF2F5" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".8"/></linearGradient>' +
      '<linearGradient id="' + id + 'straw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#DCE4EA" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>' +
      '<linearGradient id="' + id + 'hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>' +
      '<linearGradient id="' + id + 'floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9A27A" stop-opacity="0"/><stop offset="1" stop-color="#C9A27A" stop-opacity=".22"/></linearGradient>' +
      '<radialGradient id="' + id + 'shadow"><stop offset="0" stop-color="#5A3D22" stop-opacity=".34"/><stop offset="1" stop-color="#5A3D22" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="' + id + 'snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#EEF2F6"/></linearGradient>' +
      '<clipPath id="' + id + 'in"><path d="' + INNER + '"/></clipPath>' +
      '<clipPath id="' + id + 'pr"><rect x="' + PRINT.x + '" y="' + PRINT.y + '" width="' + PRINT.w + '" height="' + PRINT.h + '" rx="10"/></clipPath>' +
      '</defs>' +
      '<g data-part="backdrop"><rect x="' + VB.x + '" y="' + VB.y + '" width="' + VB.w + '" height="' + VB.h + '" fill="url(#' + id + 'bg)"/>' +
      '<g filter="url(#' + id + 'blur)">' + bk + '</g>' +
      '<rect x="' + VB.x + '" y="540" width="' + VB.w + '" height="' + (VB.h + VB.y - 540) + '" fill="url(#' + id + 'floor)"/></g>' +
      '<ellipse cx="200" cy="618" rx="150" ry="15" fill="url(#' + id + 'shadow)"/>' +
      '<g class="cup-rock">' +
      '<path d="' + BODY + '" fill="url(#' + id + 'glass)"/>' +
      '<g clip-path="url(#' + id + 'in)">' +
      '<rect x="231" y="186" width="14" height="414" rx="7" fill="rgba(255,255,255,.22)" stroke="rgba(255,255,255,.6)" stroke-width="1"/>' +
      '<g data-part="back"></g>' +
      '<g data-part="print" clip-path="url(#' + id + 'pr)"></g>' +
      '<g data-part="text"></g>' +
      '<g data-part="front"></g>' +
      '</g>' +
      '<path d="' + INNER + '" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.1"/>' +
      '<rect x="97" y="232" width="13" height="356" rx="6.5" fill="url(#' + id + 'hl)" opacity=".75"/>' +
      '<rect x="292" y="244" width="5" height="330" rx="2.5" fill="#fff" opacity=".38"/>' +
      '<path d="M104 205 C150 198 250 198 296 205" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none"/>' +
      '<path d="M94 597 Q200 619 306 597" stroke="#fff" stroke-opacity=".65" stroke-width="1.6" fill="none"/>' +
      '<path d="' + BODY + '" fill="none" stroke="rgba(110,88,66,.28)" stroke-width="1"/>' +
      '<path d="' + BODY + '" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.6" transform="translate(.6 .4)"/>' +
      '<g data-part="lid"></g>' +
      '</g></svg>';
    this.svg = this.el.querySelector('svg');
    var g = {};
    Array.prototype.forEach.call(this.svg.querySelectorAll('[data-part]'), function (n) { g[n.getAttribute('data-part')] = n; });
    this.g = g;
    void r;
  };

  Cup.prototype.update = function (patch) {
    if (patch) Object.assign(this.opts, patch);
    var o = this.opts;
    var s1 = o.preenchimento + '|' + (o.glitter || []).join(',') + '|' + o.seed;
    if (s1 !== this.sig.p) { this.sig.p = s1; this.drawParticles(); }
    if (o.tampa !== this.sig.l) { this.sig.l = o.tampa; this.drawLid(); }
    var s3 = (o.imagem ? o.imagem.length + o.imagem.slice(-24) : '') + '|' + o.imgEscala + '|' + o.imgPosY + '|' + o.imgAspect;
    if (s3 !== this.sig.i) { this.sig.i = s3; this.drawPrint(); }
    var s4 = o.texto + '|' + o.fonte + '|' + o.corTexto + '|' + o.posTexto;
    if (s4 !== this.sig.t) { this.sig.t = s4; this.drawText(); }
  };

  Cup.prototype.drawParticles = function () {
    var o = this.opts, r = rng(o.seed);
    var palette = (o.glitter && o.glitter.length ? o.glitter : ['dourado']).map(function (gid) {
      var g = L.GLITTER.filter(function (x) { return x.id === gid; })[0];
      return g ? g.cor : '#D4A53A';
    });
    var back = [], front = [];
    var color = function () {
      var c = palette[Math.floor(r() * palette.length)];
      var v = (r() - 0.5) * 0.55;
      if (c === 'holo') return 'hsl(' + Math.floor(r() * 360) + ',85%,' + (62 + Math.floor(v * 30)) + '%)';
      r();
      return shade(c, v);
    };
    var particle = function (x, y, rad, fill, op, floating) {
      var shape;
      if (rad > 2.1 && r() > 0.35) {
        var a0 = r() * Math.PI, pts = [];
        for (var k = 0; k < 6; k++) pts.push(f(x + rad * Math.cos(a0 + k * Math.PI / 3)) + ',' + f(y + rad * Math.sin(a0 + k * Math.PI / 3)));
        shape = '<polygon points="' + pts.join(' ') + '" fill="' + fill + '" opacity="' + f(op) + '"/>';
      } else {
        r(); shape = '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(rad) + '" fill="' + fill + '" opacity="' + f(op) + '"/>';
      }
      var hl = rad > 2 && r() > 0.8 ? '<circle cx="' + f(x - rad * 0.3) + '" cy="' + f(y - rad * 0.3) + '" r="' + f(rad * 0.38) + '" fill="#fff" opacity=".85"/>' : (r(), '');
      var inner = floating
        ? '<g class="pf" style="--fd:' + f(4 + r() * 5) + 's;--fl:-' + f(r() * 6) + 's;--fy:' + f(-3 - r() * 7) + 'px">' + shape + hl + '</g>'
        : shape + hl;
      return '<g class="pw">' + inner + '</g>';
    };

    if (o.preenchimento === 'glitter') {
      var i, x, y;
      for (i = 0; i < 210; i++) { // faixa superior (glitter acumulado)
        x = 88 + r() * 224; y = 198 + Math.pow(r(), 1.5) * 44 + (r() < 0.14 ? r() * 34 : 0);
        front.push(particle(x, y, 1.5 + r() * 3, color(), 0.85 + r() * 0.15, false));
      }
      for (i = 0; i < 240; i++) { // fundo (glitter assentado)
        x = 88 + r() * 224; y = 608 - Math.pow(r(), 1.4) * 44 - (r() < 0.12 ? r() * 30 : 0);
        front.push(particle(x, y, 1.5 + r() * 3.1, color(), 0.86 + r() * 0.14, false));
      }
      for (i = 0; i < 130; i++) { // flutuando
        x = 90 + r() * 220; y = 240 + gauss(r) * 340;
        (i % 2 ? front : back).push(particle(x, y, 1 + r() * 2.6, color(), 0.7 + r() * 0.3, true));
      }
    } else if (o.preenchimento === 'neve') {
      for (var j = 0; j < 130; j++) {
        var nx = 90 + r() * 220, ny = 205 + r() * 380;
        (j % 2 ? front : back).push(particle(nx, ny, 0.9 + r() * 2.4, '#FFFFFF', 0.75 + r() * 0.25, true));
      }
      front.push('<path d="M86 586 C112 574 140 590 168 580 C196 570 226 588 254 578 C276 571 298 582 316 576 L316 612 L86 612 Z" fill="url(#' + this.id + 'snow)" stroke="#fff" stroke-width="1.5"/>');
      for (var m = 0; m < 50; m++) front.push(particle(90 + r() * 220, 578 + r() * 26, 1 + r() * 2, r() > 0.5 ? '#FFFFFF' : '#E3EBF2', 0.9, false));
    }
    this.g.back.innerHTML = back.join('');
    this.g.front.innerHTML = front.join('');
  };

  Cup.prototype.drawLid = function () {
    var o = this.opts, id = this.id, r = rng(7), out = [];
    var straw = '<rect x="230" y="18" width="16" height="150" rx="8" fill="url(#' + id + 'straw)" stroke="#fff" stroke-width="1.2"/>' +
      '<path d="M244.6 26 V160" stroke="rgba(100,115,128,.32)" stroke-width="1"/>' +
      '<ellipse cx="238" cy="19.5" rx="7.4" ry="2.6" fill="rgba(255,255,255,.75)" stroke="rgba(110,125,138,.45)" stroke-width=".8"/>';
    var bump = function (x) { var d = (x - 200) / 118; return 16 * Math.max(0, 1 - d * d); };
    out.push('<rect x="88" y="150" width="224" height="44" rx="9" fill="url(#' + id + 'lid)" stroke="#fff" stroke-width="1.5"/>');
    out.push('<path d="M90 162.5 H310 M90 176.5 H310" stroke="rgba(110,96,82,.16)" stroke-width="1"/>');
    out.push('<path d="M90 161 H310 M90 175 H310" stroke="#fff" stroke-opacity=".8" stroke-width="1.2"/>');
    out.push('<rect x="88" y="150" width="224" height="44" rx="9" fill="none" stroke="rgba(110,88,66,.25)" stroke-width=".8"/>');
    if (o.tampa === 'lisa') {
      out.push('<rect x="98" y="139" width="204" height="15" rx="7.5" fill="url(#' + id + 'lid)" stroke="#fff" stroke-width="1.2"/>');
      out.push('<rect x="98" y="139" width="204" height="15" rx="7.5" fill="none" stroke="rgba(110,88,66,.2)" stroke-width=".8"/>');
      out.push(straw);
    } else {
      var row = function (xs, base, smin, smax, amp) {
        xs.forEach(function (x) {
          var jx = x + (r() - 0.5) * 8;
          out.push(cube(jx, base - bump(jx) * amp + (r() - 0.5) * 5, smin + r() * (smax - smin), (r() - 0.5) * 50));
        });
      };
      row([106, 136, 166, 196, 226, 256, 290], 140, 17, 21, 0.6);
      row([124, 160, 198, 236, 274], 124, 18, 22, 1);
      row([170, 210, 248], 108, 17, 20, 0.7);
      out.push(straw);
      row([114, 150, 186, 222, 258, 290], 156, 18, 21.5, 0.25);
      if (o.tampa === 'gelo-luzes') {
        out.push('<path d="M98 150 C124 112 154 148 186 120 S 250 92 308 142" fill="none" stroke="#4F7F52" stroke-width="1.7"/>');
        out.push('<path d="M98 150 C124 112 154 148 186 120 S 250 92 308 142" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 3.2"/>');
        out.push(bulb(110, 134, -28, '#F4C400'));
        out.push(bulb(150, 133, 22, '#22A94B'));
        out.push(bulb(192, 116, -14, '#2465EE'));
        out.push(bulb(238, 103, 18, '#FF7A1A'));
        out.push(bulb(276, 112, -22, '#E3283B'));
        out.push(bulb(304, 136, 32, '#22A94B'));
      }
    }
    this.g.lid.innerHTML = out.join('');
  };

  Cup.prototype.drawPrint = function () {
    var o = this.opts;
    if (!o.imagem) { this.g.print.innerHTML = ''; return; }
    var w = PRINT.w * o.imgEscala;
    var h = w * (o.imgAspect || 1);
    var cy = PRINT.y + PRINT.h * o.imgPosY;
    this.g.print.innerHTML = '<image href="' + o.imagem + '" x="' + f(200 - w / 2) + '" y="' + f(cy - h / 2) + '" width="' + f(w) + '" height="' + f(h) + '" preserveAspectRatio="xMidYMid meet"/>';
  };

  Cup.prototype.font = function () {
    var o = this.opts;
    return L.FONTES.filter(function (x) { return x.id === o.fonte; })[0] || L.FONTES[0];
  };
  Cup.prototype.lines = function () {
    var t = (this.opts.texto || '').trim();
    if (t.length > 13 && t.indexOf(' ') > 0) {
      var mid = t.length / 2, best = -1;
      for (var i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
      return [t.slice(0, best), t.slice(best + 1)];
    }
    return t ? [t] : [];
  };

  Cup.prototype.drawText = function () {
    var o = this.opts, self = this, lines = this.lines();
    if (!lines.length) { this.g.text.innerHTML = ''; this._fs = 0; return; }
    var fnt = this.font();
    var base = lines.length > 1 ? 38 : 48;
    var light = /^#f/i.test(o.corTexto);
    var stroke = light ? 'rgba(40,30,22,.55)' : '#FFFFFF';
    var y = TEXT_Y[o.posTexto] || TEXT_Y.centro;
    var spans = lines.map(function (ln, i) {
      return '<tspan x="200" dy="' + (i === 0 ? (lines.length > 1 ? '-0.5em' : '0') : '1.05em') + '">' + esc(ln) + '</tspan>';
    }).join('');
    this.g.text.innerHTML = '<text data-role="text" x="200" y="' + y + '" text-anchor="middle" dominant-baseline="middle" ' +
      'font-family="\'' + fnt.familia + '\', ' + fnt.fallback + '" font-weight="' + fnt.peso + '" font-size="' + base + '" ' +
      'fill="' + o.corTexto + '" stroke="' + stroke + '" stroke-width="' + (light ? 3 : 6) + '" stroke-linejoin="round" paint-order="stroke">' + spans + '</text>';
    var t = this.g.text.firstChild;
    var fit = function () {
      t.setAttribute('font-size', base);
      var w = 0;
      try { w = t.getBBox().width; } catch (e) { w = 0; }
      var fs = w > 186 ? base * 186 / w : base;
      t.setAttribute('font-size', f(fs));
      self._fs = fs;
    };
    fit();
    if (document.fonts && document.fonts.load) {
      document.fonts.load(fnt.peso + ' 40px "' + fnt.familia + '"').then(function () { if (t.isConnected) fit(); }, function () {});
    }
  };

  Cup.prototype.shake = function () {
    if (reduced) return;
    var svg = this.svg, rnd = Math.random;
    Array.prototype.forEach.call(svg.querySelectorAll('.pw'), function (g) {
      g.style.setProperty('--sx', f((rnd() * 2 - 1) * 110) + 'px');
      g.style.setProperty('--sy', f(-(30 + rnd() * 300)) + 'px');
      g.style.setProperty('--sd', f(1.7 + rnd() * 1.8) + 's');
      g.style.setProperty('--sl', f(rnd() * 0.3) + 's');
    });
    svg.classList.remove('is-shaking');
    void svg.getBoundingClientRect();
    svg.classList.add('is-shaking');
    clearTimeout(this._st);
    this._st = setTimeout(function () { svg.classList.remove('is-shaking'); }, 4000);
  };

  /* Exporta a prévia como PNG. O nome é desenhado direto no canvas para
     usar as mesmas fontes carregadas na página. */
  Cup.prototype.toBlob = function (scale) {
    scale = scale || 2;
    var self = this, o = this.opts;
    var clone = this.svg.cloneNode(true);
    clone.removeAttribute('class');
    var tx = clone.querySelector('[data-part="text"]');
    if (tx) tx.innerHTML = '';
    clone.setAttribute('width', VB.w * scale);
    clone.setAttribute('height', VB.h * scale);
    var xml = new XMLSerializer().serializeToString(clone);
    var src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = VB.w * scale; cv.height = VB.h * scale;
        var ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        var k = scale;
        var lines = self.lines();
        if (lines.length && self._fs) {
          var fnt = self.font();
          var light = /^#f/i.test(o.corTexto);
          ctx.font = fnt.peso + ' ' + (self._fs * k) + 'px "' + fnt.familia + '", ' + fnt.fallback;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.lineWidth = (light ? 3 : 6) * k;
          ctx.strokeStyle = light ? 'rgba(40,30,22,.55)' : '#FFFFFF';
          ctx.fillStyle = o.corTexto;
          var y0 = (TEXT_Y[o.posTexto] || TEXT_Y.centro) - VB.y;
          var lh = self._fs * 1.05;
          lines.forEach(function (ln, i) {
            var y = (y0 + (lines.length > 1 ? (i === 0 ? -0.5 * self._fs : -0.5 * self._fs + lh) : 0)) * k;
            ctx.strokeText(ln, 200 * k, y);
            ctx.fillText(ln, 200 * k, y);
          });
        }
        if (o.label) {
          ctx.font = '600 ' + (10.5 * k) + 'px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = 'rgba(92,74,58,.72)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.fillText(o.label, 200 * k, (VB.h - 14) * k);
        }
        try {
          cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error('Falha ao gerar imagem')); }, 'image/png');
        } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error('Falha ao desenhar a prévia')); };
      img.src = src;
    });
  };

  L.Cup = Cup;
})();
