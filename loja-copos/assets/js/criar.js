/* =====================================================================
   CRIE SEU COPO
   Formulário com prévia ao vivo. Ao enviar, a ideia completa vai para
   o WhatsApp da artista (e, se configurado, também por e-mail).
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util;
  var form = U.$('#creator-form');
  var KEY = 'loja:criar:v1';
  var OCASIOES = ['Natal', 'Aniversário', 'Dia das Mães', 'Namorados', 'Casamento', 'Chá de bebê', 'Formatura', 'Empresa / brinde', 'Só porque sim', 'Outra'];
  var PRESETS = [
    { nome: 'Natal clássico', preenchimento: 'glitter', glitter: ['vermelho', 'verde', 'dourado'], tampa: 'gelo-luzes' },
    { nome: 'Rosé & dourado', preenchimento: 'glitter', glitter: ['rose', 'dourado'], tampa: 'gelo' },
    { nome: 'Céu estrelado', preenchimento: 'glitter', glitter: ['azul', 'prata', 'azul-bebe'], tampa: 'gelo' },
    { nome: 'Arco-íris', preenchimento: 'glitter', glitter: ['holografico'], tampa: 'gelo' },
    { nome: 'Inverno', preenchimento: 'neve', glitter: ['prata'], tampa: 'gelo-luzes' }
  ];

  var state = Object.assign({
    ocasiao: '', preenchimento: 'glitter', glitter: ['rose', 'dourado'], tampa: 'gelo',
    texto: '', fonte: 'cursiva', corTexto: '#D9468D', posTexto: 'centro',
    ideia: '', qtd: 1, data: '', semData: false, recebimento: ''
  }, U.store(KEY) || {});
  var MAX_IMG = 8;
  /* Arranjo automático ao redor do copo, conforme quantas imagens vão no copo.
     Até 4: uma fileira em volta. 5 a 8: duas fileiras alternadas (em cima e embaixo).
     A imagem que a pessoa ajustar à mão ("manual") fica onde ela deixou. */
  function posAuto(k, n) {
    if (n <= 4) {
      var g = [[0], [0, 180], [0, 120, -120], [0, 90, 180, -90]][n - 1];
      return { giro: g[k], posY: 0.45, escala: [0.9, 0.8, 0.7, 0.62][n - 1] };
    }
    return k < 4 ? { giro: [0, 90, 180, -90][k], posY: 0.26, escala: 0.5 }
      : { giro: [45, 135, -135, -45][k - 4], posY: 0.76, escala: 0.5 };
  }
  function arrumar() {
    var noCopo = imagens.filter(function (im) { return im.noCopo; });
    noCopo.forEach(function (im, k) {
      if (im.manual) return;
      var p = posAuto(k, noCopo.length);
      im.giro = p.giro; im.posY = p.posY; im.escala = p.escala;
    });
    ajustarTexto();
  }
  /* Enquanto a pessoa não escolher a posição do nome, ele vai para onde não cobre as imagens:
     embaixo se há uma foto no meio da frente; no meio quando as imagens estão em duas fileiras. */
  function ajustarTexto() {
    if (posEscolhida || !state.texto.trim()) return;
    var pos = fotoNoMeio() ? 'base' : 'centro';
    if (pos !== state.posTexto) { state.posTexto = pos; setRadio('posTexto', pos); }
  }
  var imagens = [];   // { id, name, url, aspect, escala, posY, giro, noCopo }
  var sel = 0;        // imagem sendo ajustada
  var seqImg = 0;
  var cliente = L.cliente.get();
  var recOpts = [];
  if (C.recebimento.envio.ativo) recOpts.push({ id: 'envio', nome: 'Envio' });
  if (C.recebimento.retirada.ativo) recOpts.push({ id: 'retirada', nome: 'Retirada' });
  if (!state.recebimento) state.recebimento = cliente.recebimento || (recOpts[0] && recOpts[0].id) || '';

  var byId = function (list, id) { return list.filter(function (x) { return x.id === id; })[0]; };
  var check = L.icon('check');

  /* ---------- Opções ---------- */
  U.$('#ocasioes').innerHTML = OCASIOES.map(function (o) {
    return '<label class="radio-chip"><input type="radio" name="ocasiao" value="' + U.esc(o) + '"><span>' + U.esc(o) + '</span></label>';
  }).join('');
  U.$('#preenchimentos').innerHTML = L.PREENCHIMENTOS.map(function (p) {
    return '<label class="choice"><input type="radio" name="preenchimento" value="' + p.id + '"><span class="choice-check">' + check + '</span>' +
      '<span class="choice-title">' + p.nome + '</span><span class="choice-desc">' + p.desc + '</span></label>';
  }).join('');
  U.$('#tampas').innerHTML = L.TAMPAS.map(function (t) {
    return '<label class="choice"><input type="radio" name="tampa" value="' + t.id + '"><span class="choice-check">' + check + '</span>' +
      '<span class="choice-title">' + t.nome + '</span><span class="choice-desc">' + t.desc + '</span></label>';
  }).join('');
  var dot = function (g) { return g.cor === 'holo' ? 'conic-gradient(from 30deg,#ffb3d9,#b3c7ff,#b3fff0,#fff3b3,#ffc6b3,#ffb3d9)' : g.cor; };
  U.$('#glitter').innerHTML = L.GLITTER.map(function (g) {
    return '<label class="swatch"><input type="checkbox" name="glitter" value="' + g.id + '">' +
      '<span class="swatch-dot glitter' + (g.cor === 'holo' ? ' holo' : '') + '" style="background-color:' + (g.cor === 'holo' ? '#eee' : g.cor) + '"></span>' +
      '<span class="swatch-name">' + g.nome + '</span></label>';
  }).join('');
  U.$('#presets').innerHTML = PRESETS.map(function (p, i) {
    var dots = p.preenchimento === 'neve' ? '<i style="background:#fff"></i><i style="background:#E3EBF2"></i>' :
      p.glitter.map(function (g) { return '<i style="background:' + dot(byId(L.GLITTER, g)) + '"></i>'; }).join('');
    return '<button type="button" class="preset" data-preset="' + i + '"><span class="preset-dots">' + dots + '</span>' + p.nome + '</button>';
  }).join('');
  U.$('#fontes').innerHTML = L.FONTES.map(function (f) {
    return '<label class="font-opt"><input type="radio" name="fonte" value="' + f.id + '"><span><b style="font-family:\'' + f.familia + '\',' + f.fallback + ';font-weight:' + f.peso + '">Ana</b><small>' + f.nome + '</small></span></label>';
  }).join('');
  U.$('#cores').innerHTML = L.CORES_TEXTO.map(function (c) {
    return '<label class="swatch swatch-sm" title="' + c.nome + '"><input type="radio" name="corTexto" value="' + c.cor + '" aria-label="' + c.nome + '">' +
      '<span class="swatch-dot" style="background:' + c.cor + '"></span></label>';
  }).join('');
  U.$('#recebimento').innerHTML = recOpts.map(function (r) {
    return '<label class="radio-chip"><input type="radio" name="recebimento" value="' + r.id + '"><span>' + r.nome + '</span></label>';
  }).join('');

  /* ---------- Data mínima ---------- */
  var minDate = L.datas.personalizadoMax;
  var dataInput = U.$('#data');
  dataInput.min = U.ymd(minDate);
  U.$('#data-hint').textContent = 'Primeira data disponível: ' + U.fmtDateFull(minDate) + '.';

  /* ---------- Prévia (2D na hora; 3D assim que a biblioteca carregar) ---------- */
  var stage = U.$('#cup-stage');
  var LABEL = '@' + C.marca.instagram + ' · prévia ilustrativa';
  var cup = new L.Cup(stage, Object.assign(cupOpts(), { seed: 31, label: LABEL }));
  function cupOpts() {
    var noCopo = imagens.filter(function (im) { return im.noCopo; });
    var im2d = imagens[sel] && imagens[sel].noCopo ? imagens[sel] : noCopo[0];
    return {
      preenchimento: state.preenchimento, glitter: state.glitter, tampa: state.tampa,
      texto: state.texto, fonte: state.fonte, corTexto: state.corTexto, posTexto: state.posTexto,
      imagens: imagens.slice(),
      imagem: im2d ? im2d.url : null, imgAspect: im2d ? im2d.aspect : 1,
      imgEscala: im2d ? im2d.escala : 0.9, imgPosY: im2d ? im2d.posY : 0.5
    };
  }
  function focar(im) { if (im && im.noCopo && cup.focar) cup.focar(im.giro); }

  if (L.Cup3D && L.Cup3D.disponivel()) {
    stage.classList.add('is-3d');
    var aviso = document.createElement('span');
    aviso.className = 'c3d-loading';
    aviso.innerHTML = '<span class="spinner" aria-hidden="true"></span>Carregando a prévia 3D…';
    stage.appendChild(aviso);
    var desistir = setTimeout(function () { aviso.remove(); stage.classList.remove('is-3d'); }, 20000);
    L.Cup3D.criar(stage, Object.assign(cupOpts(), {
      seed: 31, label: LABEL,
      descreverImagem: descrever,
      aoTocarImagem: function (id) { abrirEditor(imagens.indexOf(imgPorId(id))); },
      aoEditar: function (id, patch, final) {
        var im = imgPorId(id);
        if (!im) return;
        Object.assign(im, patch);
        im.manual = true;
        if (final) { renderThumbs(); syncImgControls(); refresh(); } else cup.update(cupOpts());
      },
      aoSelecionar: function (id) {
        var i = imagens.indexOf(imgPorId(id));
        if (i < 0) return;
        sel = i;
        renderThumbs(); syncImgControls();
      },
      aoSairEdicao: function () {
        var th = U.$$('#thumbs .thumb-img')[sel];
        if (th) th.focus({ preventScroll: true });
      }
    })).then(function (c3) {
      clearTimeout(desistir);
      aviso.remove();
      stage.classList.add('is-3d');
      var svg = cup.svg;
      cup = c3;
      var nota = U.$('#preview-note-txt');
      if (nota) nota.textContent = 'Prévia ilustrativa em 3D: arraste para girar, aproxime para ver os detalhes e toque numa imagem para ajustá-la. A arte final é criada pela artista especialmente para você.';
      if (svg) { svg.classList.add('is-saindo'); setTimeout(function () { svg.remove(); }, 600); }
      refresh(); syncImgControls(); renderThumbs();
    }, function () {
      /* Sem 3D (biblioteca bloqueada ou aparelho sem WebGL): fica a prévia 2D */
      clearTimeout(desistir);
      aviso.remove();
      stage.classList.remove('is-3d');
      U.$$('.c3d-canvas, .c3d-ui', stage).forEach(function (n) { n.remove(); });
    });
  }

  function summary() {
    var tags = [];
    var p = byId(L.PREENCHIMENTOS, state.preenchimento);
    if (p) tags.push(p.nome);
    if (state.preenchimento === 'glitter') tags.push(state.glitter.map(function (g) { return byId(L.GLITTER, g).nome; }).join(' + '));
    var t = byId(L.TAMPAS, state.tampa);
    if (t) tags.push(t.nome);
    if (state.texto.trim()) tags.push('“' + state.texto.trim() + '”');
    if (imagens.length) {
      var nc = imagens.filter(function (im) { return im.noCopo; }).length, nr = imagens.length - nc;
      tags.push((nc ? nc + (nc === 1 ? ' imagem no copo' : ' imagens no copo') : '') + (nc && nr ? ' + ' : '') + (nr ? nr + ' de referência' : ''));
    }
    U.$('#preview-summary').innerHTML = tags.map(function (x) { return '<span>' + U.esc(x) + '</span>'; }).join('');
  }

  function persist() {
    var s = Object.assign({}, state);
    U.store(KEY, s);
  }

  function refresh() {
    cup.update(cupOpts());
    summary();
    persist();
    U.$('#glitter-box').hidden = state.preenchimento !== 'glitter';
    U.$('#texto-count').textContent = state.texto.length;
    U.$('#ideia-count').textContent = state.ideia.length;
    dataInput.disabled = state.semData;
    freteEstimado();
  }

  /* Frete estimado pelo CEP (o valor final vem junto com o orçamento) */
  var FR = L.frete && L.frete.ativo ? L.frete : null;
  var freteInfo = null, freteKey = '';
  function freteEstimado() {
    var campo = U.$('#cep-field');
    var envio = state.recebimento === 'envio';
    campo.hidden = !envio;
    var cepEl = U.$('#cep'), out = U.$('#cep-frete');
    var d = U.onlyDigits(cepEl.value);
    var key = [d, state.qtd, envio].join('|');
    if (key === freteKey) return;
    freteKey = key;
    freteInfo = null;
    if (!FR || !envio || d.length !== 8) { out.textContent = FR && envio ? 'Digite o CEP para ver uma estimativa do frete.' : ''; return; }
    if (!FR.ufDoCep(d)) { out.textContent = 'Este CEP não parece válido.'; return; }
    out.textContent = 'Calculando o frete…';
    FR.cotar(d, state.qtd, C.precos.personalizadoAPartirDe * state.qtd).then(function (r) {
      if (key !== freteKey) return;
      var o = r.opcoes[0];
      if (!o) { out.textContent = 'A artista informa o frete junto com o orçamento.'; return; }
      freteInfo = o;
      out.innerHTML = 'Frete estimado: <strong>' + FR.valorTexto(o) + '</strong> · ' + U.esc(o.nome) + ', ' + FR.prazoTexto(o) + (o.id === 'local' ? '' : ' após a postagem');
    }, function () { if (key === freteKey) out.textContent = 'A artista informa o frete junto com o orçamento.'; });
  }

  /* Preenche os campos a partir do estado salvo */
  function setRadio(name, val) {
    U.$$('[name="' + name + '"]', form).forEach(function (i) { i.checked = i.value === String(val); });
  }
  function syncControls() {
    setRadio('ocasiao', state.ocasiao);
    setRadio('preenchimento', state.preenchimento);
    setRadio('tampa', state.tampa);
    setRadio('fonte', state.fonte);
    setRadio('corTexto', state.corTexto);
    setRadio('posTexto', state.posTexto);
    setRadio('recebimento', state.recebimento);
    U.$$('[name="glitter"]', form).forEach(function (i) { i.checked = state.glitter.indexOf(i.value) > -1; });
    U.$('#texto').value = state.texto;
    U.$('#ideia').value = state.ideia;
    U.$('#qtd').value = state.qtd;
    U.$('#semData').checked = !!state.semData;
    dataInput.value = state.data && state.data >= dataInput.min ? state.data : '';
    U.$('#nome').value = cliente.nome || '';
    U.$('#whatsapp').value = cliente.whatsapp ? U.fmtPhone(cliente.whatsapp) : '';
    U.$('#email').value = cliente.email || '';
    U.$('#cep').value = cliente.cep || '';
  }

  var posEscolhida = false;
  function fotoNoMeio() {
    return imagens.some(function (im) { return im.noCopo && Math.abs(angulo(im.giro)) <= 40 && im.posY >= 0.32 && im.posY <= 0.68; });
  }

  /* ---------- Eventos do formulário ---------- */
  form.addEventListener('change', function (e) {
    var t = e.target, n = t.name;
    if (n === 'glitter') {
      var sel = U.$$('[name="glitter"]:checked', form).map(function (i) { return i.value; });
      if (sel.length > 3) { t.checked = false; L.toast('Escolha até 3 cores de glitter.'); return; }
      if (!sel.length) { t.checked = true; L.toast('Escolha pelo menos 1 cor.'); return; }
      state.glitter = sel;
    } else if (['ocasiao', 'preenchimento', 'tampa', 'fonte', 'corTexto', 'posTexto', 'recebimento'].indexOf(n) > -1) {
      state[n] = t.value;
      if (n === 'posTexto') posEscolhida = true;
    } else if (n === 'semData') {
      state.semData = t.checked;
      U.$('#data-field').classList.remove('has-error');
    } else if (n === 'data') {
      state.data = t.value;
      U.$('#data-field').classList.remove('has-error');
    } else if (n === 'qtd') {
      t.value = state.qtd = Math.max(1, Math.min(100, parseInt(t.value, 10) || 1));
    }
    refresh();
    if (n === 'preenchimento' || n === 'glitter') cup.shake();
  });
  form.addEventListener('input', function (e) {
    var t = e.target;
    var primeiraVez = t.id === 'texto' && !state.texto.trim() && t.value.trim();
    if (t.id === 'texto' || t.id === 'ideia') state[t.id] = t.value;
    if (primeiraVez) ajustarTexto(); // nome digitado pela 1ª vez: posição que não cobre as fotos
    if ((t.id === 'imgEscala' || t.id === 'imgAltura' || t.id === 'imgGiro') && imagens[sel]) {
      var im = imagens[sel];
      if (t.id === 'imgEscala') im.escala = parseFloat(t.value);
      if (t.id === 'imgAltura') im.posY = 1 - parseFloat(t.value);
      if (t.id === 'imgGiro') { im.giro = parseInt(t.value, 10); tituloImg(); }
      im.manual = true;
      focar(im);
    }
    if (t.id === 'whatsapp') t.value = U.fmtPhone(t.value);
    if (t.id === 'cep') {
      var cd = U.onlyDigits(t.value).slice(0, 8);
      t.value = cd.length > 5 ? cd.slice(0, 5) + '-' + cd.slice(5) : cd;
    }
    var f = t.closest('.field'); if (f) f.classList.remove('has-error');
    refresh();
  });
  form.addEventListener('click', function (e) {
    var s = e.target.closest('[data-step]');
    if (s) {
      var q = U.$('#qtd');
      q.value = state.qtd = Math.max(1, Math.min(100, (parseInt(q.value, 10) || 1) + parseInt(s.getAttribute('data-step'), 10)));
      refresh();
    }
    var gb = e.target.closest('[data-giro]');
    if (gb && imagens[sel]) {
      imagens[sel].giro = +gb.getAttribute('data-giro');
      imagens[sel].manual = true;
      syncImgControls(); refresh(); focar(imagens[sel]);
    }
    if (e.target.closest('#img-ajustar')) abrirEditor(sel);
    if (e.target.closest('#img-uso, #img-usar') && imagens[sel]) {
      imagens[sel].noCopo = !!e.target.closest('#img-usar');
      imagens[sel].manual = false;
      arrumar();
      renderThumbs(); syncImgControls(); refresh(); focar(imagens[sel]);
    }
    var pr = e.target.closest('[data-preset]');
    if (pr) {
      var p = PRESETS[+pr.getAttribute('data-preset')];
      state.preenchimento = p.preenchimento; state.glitter = p.glitter.slice(); state.tampa = p.tampa;
      syncControls(); refresh(); cup.shake();
    }
  });

  /* ---------- Imagens ---------- */
  var fileInput = U.$('#files');
  var drop = U.$('#dropzone');
  fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

  function readImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        var png = /png|gif|webp/.test(file.type);
        resolve({ name: file.name, url: cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), aspect: h / w });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('formato')); };
      img.src = url;
    });
  }

  var pendentes = 0; // imagens ainda sendo lidas (contam para o limite)
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []).filter(function (f) {
      if (f.size > 20 * 1024 * 1024) { L.toast('“' + f.name + '” passa de 20 MB.'); return false; }
      return true;
    });
    if (!files.length) return;
    var room = MAX_IMG - imagens.length - pendentes;
    if (room <= 0) { L.toast('Você já enviou ' + MAX_IMG + ' imagens. Remova uma para trocar.'); return; }
    if (files.length > room) L.toast('Usamos as ' + room + ' primeiras imagens (máximo de ' + MAX_IMG + ').');
    files = files.slice(0, room);
    pendentes += files.length;
    // lê todas e só então adiciona, para manter a ordem em que foram escolhidas
    Promise.all(files.map(function (f) {
      return readImage(f).then(null, function () { L.toast('Não conseguimos abrir “' + f.name + '”. Envie em JPG ou PNG.'); return null; });
    })).then(function (lidas) {
      pendentes -= files.length;
      var primeira = -1;
      lidas.forEach(function (im) {
        if (!im || imagens.length >= MAX_IMG) return;
        im.id = 'img' + (++seqImg);
        im.noCopo = true;
        im.manual = false;
        imagens.push(im);
        if (primeira < 0) primeira = imagens.length - 1;
      });
      if (primeira < 0) return;
      arrumar();
      sel = primeira;
      renderThumbs(); syncImgControls(); refresh(); focar(imagens[primeira]);
    });
  }

  /* Onde a imagem fica no copo (para a tela e para a mensagem da artista) */
  function angulo(g) { return ((g % 360) + 540) % 360 - 180; }
  function lugar(g) {
    var a = angulo(g), m = Math.abs(a), lado = a > 0 ? 'direito' : 'esquerdo';
    if (m <= 22.5) return 'na frente';
    if (m < 67.5) return 'entre a frente e o lado ' + lado;
    if (m <= 112.5) return 'no lado ' + lado;
    if (m < 157.5) return 'entre o lado ' + lado + ' e o verso';
    return 'no verso';
  }
  function lugarCurto(g) {
    var a = angulo(g), m = Math.abs(a), d = a > 0 ? 'dir.' : 'esq.';
    if (m <= 22.5) return 'Frente';
    if (m < 67.5) return 'Frente-' + d;
    if (m <= 112.5) return 'Lado ' + d;
    if (m < 157.5) return 'Verso-' + d;
    return 'Verso';
  }
  function descrever(im) {
    var i = imagens.indexOf(im);
    return 'Imagem ' + (i + 1) + ' · ' + (im.noCopo ? lugar(im.giro) + ', ' + altura(im.posY) : 'só referência');
  }
  function altura(y) { return y < 0.36 ? 'em cima' : y > 0.64 ? 'embaixo' : 'no meio'; }
  function imgPorId(id) { return imagens.filter(function (im) { return im.id === id; })[0]; }
  /* Abre o ajuste da imagem direto no copo 3D (em tela cheia no celular e no tablet) */
  function abrirEditor(i) {
    var im = imagens[i];
    if (!cup.is3D || !cup.editar || !im || !im.noCopo) return false;
    var cheia = !window.matchMedia || window.matchMedia('(max-width: 979px)').matches;
    if (!cheia) stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return cup.editar(im.id, cheia);
  }
  function tamanho(e) { return e < 0.55 ? 'pequena' : e < 1 ? 'média' : 'grande'; }

  function renderThumbs() {
    U.$('#thumbs').innerHTML = imagens.map(function (im, i) {
      return '<div class="thumb' + (i === sel ? ' is-active' : '') + (im.noCopo ? '' : ' is-ref') + '">' +
        '<button type="button" class="thumb-img" data-sel="' + i + '" aria-pressed="' + (i === sel) + '" aria-label="Ajustar a imagem ' + (i + 1) + ' (' + U.esc(im.name) + ')"><img src="' + im.url + '" alt=""></button>' +
        '<span class="thumb-num">' + (i + 1) + '</span>' +
        '<button type="button" class="thumb-remove" data-del="' + i + '" aria-label="Remover a imagem ' + (i + 1) + '">' + L.icon('close') + '</button>' +
        '<span class="thumb-tag' + (im.noCopo ? '' : ' is-ref') + '">' + (im.noCopo ? lugarCurto(im.giro) : 'Referência') + '</span></div>';
    }).join('');
    var cnt = U.$('#img-count');
    cnt.hidden = !imagens.length;
    cnt.textContent = imagens.length + ' de ' + MAX_IMG + ' imagens' + (imagens.length < MAX_IMG ? ' · toque em uma para ajustar' + (cup.is3D ? ' no copo' : '') : ' · limite atingido');
  }
  function tituloImg() {
    var im = imagens[sel];
    if (!im) return;
    U.$('#img-edit-title').textContent = descrever(im);
    var tag = U.$$('#thumbs .thumb-tag')[sel];
    if (tag) tag.textContent = im.noCopo ? lugarCurto(im.giro) : 'Referência';
    U.$$('[data-giro]', form).forEach(function (b) { b.classList.toggle('is-active', im.noCopo && Math.abs(angulo(im.giro - +b.getAttribute('data-giro'))) < 1); });
  }
  function syncImgControls() {
    var im = imagens[sel];
    U.$('#img-controls').hidden = !im;
    if (!im) return;
    var em3d = !!(cup.is3D && cup.editar);
    U.$('#img-uso').hidden = !im.noCopo;
    U.$('#img-edit-ref').hidden = im.noCopo;
    U.$('#img-edit-3d').hidden = !(im.noCopo && em3d);
    U.$('#img-edit-body').hidden = !(im.noCopo && !em3d);
    U.$('#imgEscala').value = im.escala;
    U.$('#imgAltura').value = 1 - im.posY;
    U.$('#imgGiro').value = angulo(im.giro);
    tituloImg();
  }
  U.$('#thumbs').addEventListener('click', function (e) {
    var s = e.target.closest('[data-sel]');
    var d = e.target.closest('[data-del]');
    if (s) {
      sel = +s.getAttribute('data-sel');
      if (!abrirEditor(sel)) focar(imagens[sel]);
    }
    if (d) {
      var i = +d.getAttribute('data-del');
      imagens.splice(i, 1);
      if (sel > i || sel >= imagens.length) sel = Math.max(0, sel - 1);
      arrumar();
    }
    renderThumbs(); syncImgControls(); refresh();
  });

  /* ---------- Ferramentas da prévia ---------- */
  U.$('#shake-btn').addEventListener('click', function () { cup.shake(); });
  stage.addEventListener('click', function (e) { if (!cup.is3D && e.target.closest('.cup-svg')) cup.shake(); });

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  U.$('#save-btn').addEventListener('click', function (e) {
    var btn = e.currentTarget;
    btn.classList.add('is-loading');
    cup.toBlob(2).then(function (b) { download(b, 'meu-copo-' + C.marca.nome.toLowerCase() + '.png'); L.toast('Prévia salva!'); },
      function () { L.toast('Não foi possível gerar a imagem neste navegador. Tire um print da tela.'); })
      .then(function () { btn.classList.remove('is-loading'); });
  });

  /* Botão "Ver prévia" no celular quando ela sai da tela */
  var peek = U.$('#peek-btn');
  if ('IntersectionObserver' in window) {
    var mq = window.matchMedia('(max-width: 979px)');
    var io = new IntersectionObserver(function (en) {
      peek.hidden = !mq.matches || en[0].isIntersecting || en[0].boundingClientRect.top > 0;
    });
    io.observe(U.$('#cup-stage'));
    peek.addEventListener('click', function () { U.$('#preview').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(function () { cup.shake(); }, 600); });
  }

  /* ---------- Envio ---------- */
  function validate() {
    var errs = [];
    var mark = function (fieldEl, ok, focusEl) {
      fieldEl.classList.toggle('has-error', !ok);
      if (!ok) errs.push(focusEl);
    };
    var ideia = U.$('#ideia');
    mark(ideia.closest('.field'), state.ideia.trim().length >= 10, ideia);
    var okData = state.semData || (dataInput.value && dataInput.value >= dataInput.min);
    mark(U.$('#data-field'), !!okData, dataInput);
    var nome = U.$('#nome');
    mark(nome.closest('.field'), nome.value.trim().length >= 3, nome);
    var wa = U.$('#whatsapp'), dg = U.onlyDigits(wa.value);
    mark(wa.closest('.field'), dg.length >= 10 && dg.length <= 11, wa);
    var em = U.$('#email');
    mark(em.closest('.field'), !em.value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim()), em);
    if (errs.length) { errs[0].focus({ preventScroll: true }); errs[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return !errs.length;
  }

  function buildMessage(code, d) {
    var p = byId(L.PREENCHIMENTOS, state.preenchimento);
    var brilho = p.nome + (state.preenchimento === 'glitter' ? ' — ' + state.glitter.map(function (g) { return byId(L.GLITTER, g).nome; }).join(', ') : '');
    var fonte = byId(L.FONTES, state.fonte);
    var cor = L.CORES_TEXTO.filter(function (c) { return c.cor === state.corTexto; })[0];
    var pos = { topo: 'em cima', centro: 'no meio', base: 'embaixo' }[state.posTexto];
    var quando = state.semData ? 'sem data definida' : U.fmtDateFull(new Date(dataInput.value + 'T12:00:00'));
    return [
      'Olá! Criei um copo no site e gostaria de um orçamento ✨',
      '*Ideia ' + code + '*',
      '',
      state.ocasiao ? '*Ocasião:* ' + state.ocasiao : null,
      '*Brilho:* ' + brilho,
      '*Tampa:* ' + byId(L.TAMPAS, state.tampa).nome,
      state.texto.trim() ? '*Nome/frase:* “' + state.texto.trim() + '” — letra ' + fonte.nome.toLowerCase() + (cor ? ', cor ' + cor.nome.toLowerCase() : '') + ', ' + pos : null,
      imagens.length ? '*Imagens:* ' + imagens.length + ' — vou enviar aqui na conversa, nesta ordem:\n' + imagens.map(function (im, i) {
        return '   ' + (i + 1) + '. ' + (im.noCopo ? 'no copo, ' + lugar(im.giro) + ', ' + altura(im.posY) + ', tamanho ' + tamanho(im.escala) : 'só como referência');
      }).join('\n') : null,
      '*Quantidade:* ' + state.qtd,
      '*Para quando:* ' + quando,
      '',
      '*Minha ideia:*',
      state.ideia.trim(),
      '',
      '*Nome:* ' + d.nome,
      '*WhatsApp:* ' + d.whatsapp,
      d.email ? '*E-mail:* ' + d.email : null,
      state.recebimento ? '*Recebimento:* ' + (state.recebimento === 'envio' ? 'Envio' + (d.cep ? ' — CEP ' + d.cep : '') : 'Retirada') : null,
      state.recebimento === 'envio' && freteInfo ? '*Frete estimado:* ' + FR.valorTexto(freteInfo) + ' — ' + freteInfo.nome + ', ' + FR.prazoTexto(freteInfo) : null
    ].filter(function (x) { return x !== null; }).join('\n');
  }

  /* Pedidos pausados: dá para montar o copo, mas não enviar a ideia */
  var submitBtn = U.$('#submit-btn');
  var avisoPausa = document.createElement('p');
  avisoPausa.className = 'summary-alert is-pausa';
  avisoPausa.setAttribute('role', 'status');
  submitBtn.parentNode.insertBefore(avisoPausa, submitBtn);
  var syncPausa = function () {
    var pausado = !L.pedidos.abertos;
    avisoPausa.hidden = !pausado;
    avisoPausa.innerHTML = pausado ? L.icon('clock') + '<span><strong>Pedidos pausados.</strong> ' + U.esc(L.pedidos.mensagem) + '</span>' : '';
    submitBtn.disabled = pausado;
  };
  syncPausa();
  L.onPedidos(syncPausa);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!L.pedidos.abertos) { L.avisoPedidosPausados(); return; }
    if (!validate()) { L.toast('Confira os campos destacados.'); return; }
    var d = {
      nome: U.$('#nome').value.trim(), whatsapp: U.fmtPhone(U.$('#whatsapp').value),
      email: U.$('#email').value.trim(), cep: U.onlyDigits(U.$('#cep').value).length === 8 ? U.$('#cep').value.trim() : ''
    };
    var salvar = { nome: d.nome, whatsapp: d.whatsapp, email: d.email, recebimento: state.recebimento };
    if (d.cep) salvar.cep = d.cep;
    L.cliente.set(salvar);
    var code = U.genCode('ORB-P');
    var texto = buildMessage(code, d);
    var channel = L.enviarParaLoja({
      texto: texto, assunto: 'Nova ideia de copo ' + code,
      dados: {
        codigo: code, tipo: 'personalizado', cliente: d, configuracao: Object.assign({}, state),
        imagens: imagens.map(function (im, i) { return { ordem: i + 1, noCopo: im.noCopo, lugar: im.noCopo ? lugar(im.giro) : 'referência', altura: altura(im.posY), tamanho: tamanho(im.escala) }; })
      }
    });
    sucesso(code, texto, channel);
  });

  function sucesso(code, texto, channel) {
    var filePromise = cup.toBlob(2).then(function (b) {
      try { return new File([b], 'meu-copo-' + code + '.png', { type: 'image/png' }); } catch (err) { b.name = 'meu-copo-' + code + '.png'; return b; }
    }, function () { return null; });
    var show = function () {
      var dlg = L.dialog(
        '<div class="dlg-head"><span class="dlg-icon is-success">' + L.icon('check') + '</span>' +
        '<h2 class="dlg-title">Ideia enviada!</h2>' +
        '<p class="dlg-text">' + (channel === 'previa'
          ? 'No site publicado, o WhatsApp da loja abre com a ideia completa. A cliente toca em enviar e, na mesma conversa, manda a prévia' + (imagens.length ? ' e as imagens de referência' : '') + '.'
          : channel === 'whatsapp'
          ? 'Abrimos o WhatsApp com a sua ideia completa. <strong>Toque em enviar</strong> e, na mesma conversa, mande a prévia' + (imagens.length ? ' e as suas imagens de referência' : '') + '.'
          : 'Envie a mensagem no Direct do Instagram junto com a prévia' + (imagens.length ? ' e as suas imagens de referência' : '') + '.') + '</p>' +
        '<span class="code-chip">' + L.icon('sparkle') + 'Código ' + code + '</span></div>' +
        '<div class="dlg-actions">' +
        '<button type="button" class="btn btn-dark" data-share>' + L.icon('share') + '<span>Compartilhar prévia</span></button>' +
        '<button type="button" class="btn btn-ghost" data-save>' + L.icon('download') + '<span>Baixar prévia</span></button>' +
        (!C.previa && L.whatsappUrl(texto) ? '<a class="btn btn-link" href="' + L.whatsappUrl(texto) + '" target="_blank" rel="noopener">Abrir o WhatsApp de novo</a>'
          : '<button type="button" class="btn btn-link" data-msg>Ver a mensagem para copiar</button>') +
        '</div>', { cls: 'dlg-success' });
      var file = null;
      filePromise.then(function (f) { file = f; });
      var shareBtn = U.$('[data-share]', dlg);
      var canShareFiles = function (f) { try { return !!(navigator.canShare && f && navigator.canShare({ files: [f] })); } catch (err) { return false; } };
      shareBtn.addEventListener('click', function () {
        if (!file) { L.toast('Gerando a imagem, tente de novo em um instante.'); return; }
        if (canShareFiles(file)) navigator.share({ files: [file], title: 'Prévia do meu copo', text: 'Prévia do meu copo · ' + code }).catch(function () {});
        else { download(file, 'meu-copo-' + code + '.png'); L.toast('Prévia salva no seu aparelho.'); }
      });
      U.$('[data-save]', dlg).addEventListener('click', function () {
        if (file) { download(file, 'meu-copo-' + code + '.png'); L.toast('Prévia salva no seu aparelho.'); }
      });
      var msg = U.$('[data-msg]', dlg);
      if (msg) msg.addEventListener('click', function () { dlg.close(); (C.previa ? L.mostrarEnvioPrevia : L.mostrarEnvioManual)(texto); });
    };
    /* Sem WhatsApp configurado, primeiro mostramos a mensagem para copiar */
    if (channel === 'manual' || channel === 'previa') {
      var manual = U.$('dialog.dlg:last-of-type');
      if (manual) manual.addEventListener('close', show, { once: true }); else show();
    } else show();
  }

  syncControls();
  renderThumbs();
  syncImgControls();
  refresh();
})();
