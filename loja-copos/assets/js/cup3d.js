/* =====================================================================
   PRÉVIA 3D DO COPO (WebGL, com a biblioteca three.js)
   Copo de vidro modelo lata, de parede dupla: o glitter flutua entre as
   paredes, a arte (até 8 imagens) e o nome ficam aplicados em volta, a
   tampa leva cubos de gelo (e luzinhas) e o canudo de vidro.
   O cliente gira, aproxima e vê o copo de todos os lados.

   Se o aparelho não tiver WebGL ou a biblioteca não carregar, a página
   continua com a prévia em 2D (cup.js) — nada quebra.
   ===================================================================== */
(function () {
  'use strict';
  var L = (window.LOJA = window.LOJA || {});

  var FONTES_THREE = [
    'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
    'https://unpkg.com/three@0.170.0/build/three.module.min.js'
  ];
  var reduzido = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Medidas do copo em centímetros (copo lata de vidro, ~500 ml) */
  var R = 3.3;                       // raio externo do vidro
  var RI = 2.86;                     // parede interna
  var RA = 3.318;                    // arte aplicada por fora do vidro
  var ART_Y0 = 1.25, ART_Y1 = 11.05; // faixa onde a arte pode ficar
  var TAMPA_Y = 12.3;
  var CANUDO = { x: 0.95, z: -0.4, y0: 1.6, y1: 18.6, r: 0.3 };
  var VISTA = { baixo: -0.9, cima: 20.3, largura: 10.5, fov: 30 };
  var CENTRO = (VISTA.baixo + VISTA.cima) / 2;
  var WRAP_W = 2048;
  var WRAP_H = Math.round(WRAP_W * (ART_Y1 - ART_Y0) / (2 * Math.PI * RA));
  var PERFIL = [[0, 0.02], [2.9, 0.02], [3.14, 0.09], [3.26, 0.26], [3.3, 0.55], [3.3, 11.3], [3.27, 11.66], [3.18, 11.95],
    [3.07, 12.16], [3.05, 12.3], [2.98, 12.37], [2.9, 12.34], [RI, 12.25], [RI, 1.05], [2.83, 0.93], [2.7, 0.87], [0, 0.87]];
  var MAX_FLOCOS = 1800;
  var VISTAS = {
    frente: { yaw: 0, pitch: 0.1, zoom: 1, alvo: CENTRO },
    lado: { yaw: -Math.PI / 2, pitch: 0.1, zoom: 1, alvo: CENTRO },
    verso: { yaw: Math.PI, pitch: 0.1, zoom: 1, alvo: CENTRO },
    tampa: { yaw: null, pitch: 0.95, zoom: 0.6, alvo: 13.4 }
  };

  var carga = null;
  function carregarThree() {
    if (!carga) {
      carga = FONTES_THREE.reduce(function (p, url) {
        return p.catch(function () { return import(url); });
      }, Promise.reject(new Error('inicio')));
    }
    return carga;
  }
  function temWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lim(v, a, b) { return v < a ? a : v > b ? b : v; }
  function raioExterno(y) {
    for (var i = 2; i < 10; i++) {
      var a = PERFIL[i], b = PERFIL[i + 1];
      if (y <= b[1]) return a[0] + (b[0] - a[0]) * lim((y - a[1]) / ((b[1] - a[1]) || 1), 0, 1);
    }
    return 3.05;
  }
  function linhasTexto(texto) {
    var t = (texto || '').trim();
    if (t.length > 13 && t.indexOf(' ') > 0) {
      var mid = t.length / 2, best = -1;
      for (var i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
      return [t.slice(0, best), t.slice(best + 1)];
    }
    return t ? [t] : [];
  }
  /* Retângulo de uma imagem na arte (px): cabe num quadrado de lado "base", sem distorcer.
     Assim fotos em pé (prints de celular) não invadem a fileira de cima ou de baixo. */
  function retangulo(im) {
    var base = WRAP_W * 0.3 * (im.escala || 0.9), a = im.aspect || 1;
    var w = a >= 1 ? base / a : base, h = a >= 1 ? base : base * a;
    if (h > WRAP_H * 0.96) { w *= WRAP_H * 0.96 / h; h = WRAP_H * 0.96; }
    return { cx: WRAP_W * (0.5 + (im.giro || 0) / 360), cy: WRAP_H * (im.posY == null ? 0.5 : im.posY), w: w, h: h };
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ===================================================================== */
  function Cup3D(T, el, opts) {
    this.T = T;
    this.el = el;
    this.is3D = true;
    this.opts = Object.assign({
      preenchimento: 'glitter', glitter: ['dourado', 'rose'], tampa: 'gelo', imagens: [],
      texto: '', fonte: 'cursiva', corTexto: '#C8102E', posTexto: 'centro', seed: 31, label: ''
    }, opts || {});
    this.sig = {};
    this.fotos = {};
    this.cam = { yaw: -0.55, pitch: 0.1, zoom: 1, alvo: CENTRO };
    this.meta = { yaw: 0, pitch: 0.1, zoom: 1, alvo: CENTRO };
    this.velYaw = 0;
    this.girando = !reduzido;
    this.tempo = 0;
    this.balanco = -1;

    this.montarCena();
    this.montarInterface();
    this.update();
    this.ligarControles();
    this.ligarLaco();
    if (!reduzido) this.shake(0.55);
  }

  Cup3D.prototype.montarCena = function () {
    var T = this.T;
    var r = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    this.renderer = r;
    var cv = r.domElement;
    cv.className = 'c3d-canvas';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Prévia 3D do copo. Arraste para girar e use os botões para aproximar.');
    cv.tabIndex = 0;

    var cena = new T.Scene();
    this.cena = cena;
    this.camera = new T.PerspectiveCamera(VISTA.fov, 1, 0.5, 400);

    /* Fundo: o mesmo bege com luzes desfocadas da prévia 2D */
    this.cvFundo = canvas(4, 4);
    this.texFundo = new T.CanvasTexture(this.cvFundo);
    this.texFundo.colorSpace = T.SRGBColorSpace;
    cena.background = this.texFundo;

    /* Luz e reflexos (estúdio com tiras de luz, como numa foto de produto) */
    cena.add(new T.HemisphereLight(0xffffff, 0xcdb89f, 1.7));
    var sol = new T.DirectionalLight(0xffffff, 2.1);
    sol.position.set(6, 14, 10);
    cena.add(sol);
    var luzFrente = new T.DirectionalLight(0xfff4e8, 0.9);
    luzFrente.position.set(-4, 6, 14);
    cena.add(luzFrente);
    cena.environment = this.estudio();

    var copo = new T.Group();
    this.copo = copo;
    cena.add(copo);

    /* Sombra no chão */
    var cs = canvas(128, 128), cx = cs.getContext('2d');
    var g = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(90,61,34,.46)'); g.addColorStop(0.45, 'rgba(90,61,34,.22)'); g.addColorStop(1, 'rgba(90,61,34,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, 128, 128);
    var texSombra = new T.CanvasTexture(cs);
    var sombra = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = 0.01;
    cena.add(sombra);

    /* Materiais de vidro: só reflexos (somados) + contorno nas bordas */
    this.matVidro = new T.MeshPhysicalMaterial({
      color: 0x000000, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.6,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
    });
    this.matBorda = this.borda(0x5f6f7c, 0.42, 2.6);

    var perfil = PERFIL.map(function (p) { return new T.Vector2(p[0], p[1]); });
    var geoVidro = new T.LatheGeometry(perfil, 120);
    var vidro = new T.Mesh(geoVidro, this.matVidro);
    vidro.renderOrder = 5;
    var bordaVidro = new T.Mesh(geoVidro, this.matBorda);
    bordaVidro.renderOrder = 6;
    copo.add(vidro, bordaVidro);

    /* Arte em volta do copo: frente nítida, verso visto por dentro bem suave */
    this.cvArte = canvas(WRAP_W, WRAP_H);
    this.texArte = new T.CanvasTexture(this.cvArte);
    this.texArte.colorSpace = T.SRGBColorSpace;
    this.texArte.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    var geoArte = new T.CylinderGeometry(RA, RA, ART_Y1 - ART_Y0, 180, 1, true, -Math.PI, Math.PI * 2);
    var arte = new T.Mesh(geoArte, new T.MeshStandardMaterial({ map: this.texArte, alphaTest: 0.4, roughness: 0.36, metalness: 0, envMapIntensity: 0.5 }));
    var arteVerso = new T.Mesh(geoArte, new T.MeshBasicMaterial({ map: this.texArte, alphaTest: 0.08, transparent: true, opacity: 0.3, depthWrite: false, side: T.BackSide }));
    arte.position.y = arteVerso.position.y = (ART_Y0 + ART_Y1) / 2;
    arteVerso.renderOrder = 1;
    copo.add(arte, arteVerso);
    this.malhaArte = arte;
    this.raio = new T.Raycaster();
    this.ponteiro = new T.Vector2();

    /* Glitter / neve entre as paredes */
    this.matFloco = new T.MeshStandardMaterial({ metalness: 0.45, roughness: 0.38, side: T.DoubleSide, envMapIntensity: 1.5 });
    this.flocos = new T.InstancedMesh(new T.CircleGeometry(1, 6), this.matFloco, MAX_FLOCOS);
    this.flocos.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.flocos.frustumCulled = false;
    this.flocos.count = 0;
    copo.add(this.flocos);
    this.f = {
      th: new Float32Array(MAX_FLOCOS), r: new Float32Array(MAX_FLOCOS), y: new Float32Array(MAX_FLOCOS),
      vy: new Float32Array(MAX_FLOCOS), vth: new Float32Array(MAX_FLOCOS), repouso: new Float32Array(MAX_FLOCOS),
      vt: new Float32Array(MAX_FLOCOS), tipo: new Uint8Array(MAX_FLOCOS), parado: new Uint8Array(MAX_FLOCOS),
      rx: new Float32Array(MAX_FLOCOS), rz: new Float32Array(MAX_FLOCOS), gx: new Float32Array(MAX_FLOCOS),
      gz: new Float32Array(MAX_FLOCOS), tam: new Float32Array(MAX_FLOCOS), fase: new Float32Array(MAX_FLOCOS)
    };
    this.dummy = new T.Object3D();

    /* Camada de neve no fundo (só no preenchimento "neve") */
    var neve = [[RI + 0.03, 0.06], [3.22, 0.06], [3.24, 0.46], [3.12, 0.64], [3.0, 0.58], [2.94, 0.7], [RI + 0.03, 0.62]]
      .map(function (p) { return new T.Vector2(p[0], p[1]); });
    neve.push(neve[0].clone());
    this.camadaNeve = new T.Mesh(new T.LatheGeometry(neve, 96), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, emissive: 0xe9eef3, emissiveIntensity: 0.25 }));
    copo.add(this.camadaNeve);

    /* Canudo de vidro */
    var hc = CANUDO.y1 - CANUDO.y0;
    var geoCanudo = new T.CylinderGeometry(CANUDO.r, CANUDO.r, hc, 40, 1, true);
    var canudo = new T.Group();
    var c1 = new T.Mesh(geoCanudo, this.matVidro); c1.renderOrder = 5;
    var c2 = new T.Mesh(geoCanudo, this.borda(0x6b7a86, 0.6, 2.2)); c2.renderOrder = 6;
    var boca = new T.Mesh(new T.TorusGeometry(CANUDO.r - 0.03, 0.04, 10, 40), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, roughness: 0.1 }));
    boca.rotation.x = Math.PI / 2;
    boca.position.y = hc / 2;
    canudo.add(c1, c2, boca);
    canudo.position.set(CANUDO.x, CANUDO.y0 + hc / 2, CANUDO.z);
    copo.add(canudo);

    /* Tampa */
    this.montarTampaBase();
  };

  /* Contorno escuro e suave nas bordas do vidro (o que dá forma ao copo) */
  Cup3D.prototype.borda = function (cor, forca, expoente) {
    var T = this.T;
    return new T.ShaderMaterial({
      uniforms: { cor: { value: new T.Color(cor) }, forca: { value: forca }, expoente: { value: expoente } },
      vertexShader: [
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec4 p = vec4(position, 1.0); vec3 n = normal;',
        '  #ifdef USE_INSTANCING',
        '  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;',
        '  #endif',
        '  vec4 mv = modelViewMatrix * p;',
        '  vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 cor; uniform float forca; uniform float expoente;',
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));',
        '  gl_FragColor = vec4(cor, pow(f, expoente) * forca);',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, side: T.DoubleSide
    });
  };

  /* Ambiente de estúdio para os reflexos */
  Cup3D.prototype.estudio = function () {
    var T = this.T, s = new T.Scene();
    var sala = new T.Mesh(new T.BoxGeometry(44, 30, 44), new T.MeshBasicMaterial({ color: 0x2b2c2f, side: T.BackSide }));
    sala.position.y = 8;
    s.add(sala);
    var chao = new T.Mesh(new T.PlaneGeometry(44, 44), new T.MeshBasicMaterial({ color: 0x5b5855 }));
    chao.rotation.x = -Math.PI / 2; chao.position.y = -6;
    s.add(chao);
    var painel = function (w, h, x, y, z, forca) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(forca, forca * 0.98, forca * 0.95), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, y > 15 ? 0 : y, 0);
      s.add(m);
    };
    painel(2.6, 18, -11, 9, 5, 7);   // tira alta à esquerda
    painel(1.6, 18, 11, 9, 3, 4.5);  // tira à direita
    painel(16, 16, 0, 20, 0, 2.4);   // luz de cima
    painel(5, 7, -6, 7, 15, 0.9);    // rebatedor pequeno na frente
    var pm = new T.PMREMGenerator(this.renderer);
    var tex = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return tex;
  };

  /* ----------------------------- Tampa ------------------------------ */
  Cup3D.prototype.montarTampaBase = function () {
    var T = this.T, r = rng(7), self = this;
    var tampa = new T.Group();
    this.tampa = tampa;
    this.copo.add(tampa);

    var matAcrilico = new T.MeshPhysicalMaterial({ color: 0xf6fbff, transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0, clearcoat: 1, envMapIntensity: 2, depthWrite: false });
    var disco = new T.CylinderGeometry(3.12, 3.12, 0.56, 80);
    var base = new T.Mesh(disco, matAcrilico);
    base.position.y = TAMPA_Y + 0.28;
    base.renderOrder = 3;
    var baseBorda = new T.Mesh(disco, this.borda(0x5f6f7c, 0.55, 2));
    baseBorda.position.y = base.position.y;
    baseBorda.renderOrder = 6;
    var friso = new T.Mesh(new T.TorusGeometry(3.1, 0.04, 8, 90), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.85 }));
    friso.rotation.x = Math.PI / 2;
    friso.position.y = TAMPA_Y + 0.56;
    tampa.add(base, baseBorda, friso);

    /* Tampa lisa: um aro em cima */
    var aro = new T.Mesh(new T.TorusGeometry(2.55, 0.12, 14, 90), matAcrilico);
    aro.rotation.x = Math.PI / 2;
    aro.position.y = TAMPA_Y + 0.62;
    this.aroLiso = aro;
    tampa.add(aro);

    /* Cubos de gelo (acrílico) amontoados em volta do canudo */
    var cubos = [];
    var colocar = function (n, rmax, ybase, cupula, t0, t1) {
      var tent = 0;
      while (n > 0 && tent++ < 900) {
        var a = r() * Math.PI * 2, rr = Math.sqrt(r()) * rmax;
        var x = rr * Math.sin(a), z = rr * Math.cos(a);
        if (Math.hypot(x - CANUDO.x, z - CANUDO.z) < 0.72) continue;
        var tam = t0 + r() * (t1 - t0);
        var y = ybase + tam * 0.42 + cupula * (1 - (rr / rmax) * (rr / rmax));
        var perto = cubos.some(function (c) { return Math.hypot(c.x - x, c.y - y, c.z - z) < (c.tam + tam) * 0.43; });
        if (perto) continue;
        cubos.push({ x: x, y: y, z: z, tam: tam, rx: r() * Math.PI, ry: r() * Math.PI, rz: r() * Math.PI });
        n--;
      }
    };
    colocar(19, 2.7, TAMPA_Y + 0.56, 0.45, 0.95, 1.2);
    colocar(10, 1.95, TAMPA_Y + 1.35, 0.55, 0.95, 1.2);
    colocar(4, 1.0, TAMPA_Y + 2.15, 0.25, 0.9, 1.1);
    this.cubos = cubos;
    var geoCubo = this.caixaArredondada(1, 0.2, 5);
    var matGelo = new T.MeshPhysicalMaterial({ color: 0xf4faff, emissive: 0xc9d8e2, emissiveIntensity: 0.32, transparent: true, opacity: 0.4, roughness: 0.06, metalness: 0, clearcoat: 1, envMapIntensity: 3, depthWrite: false });
    var gelo = new T.InstancedMesh(geoCubo, matGelo, cubos.length);
    var geloBorda = new T.InstancedMesh(geoCubo, this.borda(0x6c7f8e, 0.48, 1.9), cubos.length);
    var d = this.dummy;
    cubos.forEach(function (c, i) {
      d.position.set(c.x, c.y, c.z); d.rotation.set(c.rx, c.ry, c.rz); d.scale.setScalar(c.tam); d.updateMatrix();
      gelo.setMatrixAt(i, d.matrix); geloBorda.setMatrixAt(i, d.matrix);
    });
    gelo.renderOrder = 3; geloBorda.renderOrder = 6;
    var grupoGelo = new T.Group();
    grupoGelo.add(gelo, geloBorda);
    this.gelo = grupoGelo;
    tampa.add(grupoGelo);

    /* Luzinhas (pisca-pisca) sobre o gelo */
    var monte = function (rr) { return TAMPA_Y + 0.56 + 1.25 + 1.15 * Math.max(0, 1 - (rr / 3) * (rr / 3)); };
    var pts = [];
    for (var k = 0; k <= 40; k++) {
      var t = k / 40, ang = -0.5 + t * Math.PI * 2 * 1.18, rr2 = 2.95 - t * 1.85;
      pts.push(new T.Vector3(rr2 * Math.sin(ang), monte(rr2) + 0.12 + Math.sin(t * 19) * 0.12, rr2 * Math.cos(ang)));
    }
    var curva = new T.CatmullRomCurve3(pts);
    var luzes = new T.Group();
    luzes.add(new T.Mesh(new T.TubeGeometry(curva, 260, 0.035, 6), new T.MeshStandardMaterial({ color: 0x3d6b3f, roughness: 0.5 })));
    var perfilLampada = [[0, 0], [0.12, 0.02], [0.19, 0.14], [0.21, 0.3], [0.17, 0.48], [0.09, 0.62], [0, 0.68]].map(function (p) { return new T.Vector2(p[0] * 1.1, p[1] * 1.1); });
    var geoLampada = new T.LatheGeometry(perfilLampada, 20);
    var geoBocal = new T.CylinderGeometry(0.1, 0.12, 0.24, 14);
    var matBocal = new T.MeshStandardMaterial({ color: 0x1d1b19, roughness: 0.5 });
    var cs = canvas(64, 64), cx = cs.getContext('2d');
    var gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    var texBrilho = new T.CanvasTexture(cs);
    var cores = ['#F4C400', '#22A94B', '#2465EE', '#FF7A1A', '#E3283B'];
    var cima = new T.Vector3(0, 1, 0);
    for (var b = 0; b < 9; b++) {
      var pt = curva.getPointAt(0.05 + b * 0.11);
      var cor = new T.Color(cores[b % cores.length]);
      var lamp = new T.Group();
      var bocal = new T.Mesh(geoBocal, matBocal);
      var bulbo = new T.Mesh(geoLampada, new T.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.9, roughness: 0.25, transparent: true, opacity: 0.95 }));
      bulbo.position.y = 0.1;
      var brilho = new T.Sprite(new T.SpriteMaterial({ map: texBrilho, color: cor, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
      brilho.scale.setScalar(1.1);
      brilho.position.y = 0.42;
      lamp.add(bocal, bulbo, brilho);
      var dir = new T.Vector3(pt.x, 1.6, pt.z).normalize();
      dir.x += (r() - 0.5) * 0.6; dir.z += (r() - 0.5) * 0.6; dir.normalize();
      lamp.quaternion.setFromUnitVectors(cima, dir);
      lamp.position.copy(pt);
      luzes.add(lamp);
    }
    this.luzes = luzes;
    tampa.add(luzes);
    void self;
  };

  Cup3D.prototype.caixaArredondada = function (s, raio, seg) {
    var T = this.T;
    var g = new T.BoxGeometry(s, s, s, seg, seg, seg);
    var p = g.attributes.position, n = g.attributes.normal, h = s / 2 - raio;
    var v = new T.Vector3(), c = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(lim(v.x, -h, h), lim(v.y, -h, h), lim(v.z, -h, h));
      v.sub(c).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(raio).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  };

  Cup3D.prototype.trocarTampa = function () {
    var t = this.opts.tampa;
    this.gelo.visible = t !== 'lisa';
    this.luzes.visible = t === 'gelo-luzes';
    this.aroLiso.visible = t === 'lisa';
  };

  /* --------------------------- Partículas --------------------------- */
  Cup3D.prototype.gerarParticulas = function () {
    var T = this.T, o = this.opts, r = rng(o.seed || 31), f = this.f;
    var neve = o.preenchimento === 'neve', cristal = o.preenchimento === 'cristal';
    var n = cristal ? 0 : neve ? 1150 : 1600;
    this.camadaNeve.visible = neve;
    this.matFloco.metalness = neve ? 0 : 0.45;
    this.matFloco.roughness = neve ? 0.85 : 0.38;
    this.matFloco.emissive.set(neve ? 0x8c949c : 0x000000);
    var paleta = (o.glitter && o.glitter.length ? o.glitter : ['dourado']).map(function (id) {
      var g = (L.GLITTER || []).filter(function (x) { return x.id === id; })[0];
      return g ? g.cor : '#D4A53A';
    });
    var cor = new T.Color();
    for (var i = 0; i < n; i++) {
      var tipo, u = r();
      if (neve) tipo = u < 0.62 ? 0 : 2;
      else tipo = u < 0.5 ? 0 : u < 0.68 ? 1 : 2;
      f.tipo[i] = tipo;
      f.th[i] = r() * Math.PI * 2;
      f.tam[i] = neve ? 0.05 + r() * 0.07 : 0.06 + r() * 0.08;
      if (tipo === 0) f.repouso[i] = 0.14 + Math.pow(r(), 1.7) * (neve ? 0.5 : 0.78);
      else if (tipo === 1) f.repouso[i] = 12.08 - Math.pow(r(), 1.5) * 0.75;
      else f.repouso[i] = 1.3 + r() * 9.6;
      f.y[i] = f.repouso[i];
      f.r[i] = RI + 0.07 + r() * (raioExterno(f.y[i]) - 0.08 - RI - 0.07);
      f.vy[i] = 0; f.vth[i] = 0;
      f.vt[i] = tipo === 0 ? -(0.7 + r() * 1.3) : tipo === 1 ? 0.6 + r() * 1.0 : 0;
      f.parado[i] = tipo === 2 ? 0 : 1;
      f.rx[i] = tipo === 2 ? r() * 6.28 : Math.PI / 2 + (r() - 0.5) * 0.9;
      f.rz[i] = r() * 6.28;
      f.gx[i] = (r() - 0.5) * 2.4; f.gz[i] = (r() - 0.5) * 2.4;
      f.fase[i] = r() * 6.28;
      if (neve) cor.setRGB(1, 1, 1).offsetHSL(0.55, 0.1, -r() * 0.06);
      else {
        var c = paleta[Math.floor(r() * paleta.length)];
        if (c === 'holo') cor.setHSL(r(), 0.85, 0.6);
        else cor.set(c).offsetHSL(0, 0, (r() - 0.5) * 0.22);
      }
      this.flocos.setColorAt(i, cor);
    }
    this.flocos.count = n;
    if (this.flocos.instanceColor) this.flocos.instanceColor.needsUpdate = true;
    this.passoParticulas(0);
  };

  Cup3D.prototype.passoParticulas = function (dt) {
    var f = this.f, n = this.flocos.count, d = this.dummy, t = this.tempo;
    if (!n) return;
    var k1 = Math.min(1, dt / 0.5), k2 = Math.min(1, dt / 1.6), k3 = Math.min(1, dt / 0.9);
    var mexe = reduzido ? 0 : 1;
    for (var i = 0; i < n; i++) {
      var tipo = f.tipo[i], y = f.y[i], vy = f.vy[i];
      if (tipo === 2) {
        var alvo = (f.repouso[i] - y) * 0.18 + Math.sin(t * 0.6 + f.fase[i]) * 0.1 * mexe;
        vy += (alvo - vy) * k3;
        y += vy * dt;
      } else if (!f.parado[i]) {
        vy += (f.vt[i] - vy) * k1;
        y += vy * dt;
        if ((tipo === 0 && y <= f.repouso[i] && vy <= 0) || (tipo === 1 && y >= f.repouso[i] && vy >= 0)) {
          y = f.repouso[i]; vy = 0; f.parado[i] = 1;
        }
      }
      if (y > 12.1) { y = 12.1; vy = -Math.abs(vy) * 0.3; }
      if (y < 0.12) { y = 0.12; vy = Math.abs(vy) * 0.2; }
      f.y[i] = y; f.vy[i] = vy;
      f.vth[i] += ((tipo === 2 ? 0.025 * Math.sin(f.fase[i]) * mexe : 0) - f.vth[i]) * k2;
      f.th[i] += f.vth[i] * dt;
      var rmax = raioExterno(y) - 0.08, rr = lim(f.r[i], RI + 0.07, rmax);
      var mov = Math.min(1, Math.abs(vy) * 0.4 + Math.abs(f.vth[i]) * 0.8) + (tipo === 2 ? 0.08 : 0);
      f.rx[i] += f.gx[i] * dt * mov; f.rz[i] += f.gz[i] * dt * mov;
      var th = f.th[i];
      d.position.set(rr * Math.sin(th), y, rr * Math.cos(th));
      d.rotation.set(f.rx[i], th, f.rz[i]);
      d.scale.setScalar(f.tam[i]);
      d.updateMatrix();
      this.flocos.setMatrixAt(i, d.matrix);
    }
    this.flocos.instanceMatrix.needsUpdate = true;
  };

  Cup3D.prototype.shake = function (forca) {
    var f = this.f, n = this.flocos.count, r = Math.random;
    forca = forca || 1;
    for (var i = 0; i < n; i++) {
      var tipo = f.tipo[i];
      f.parado[i] = 0;
      if (tipo === 0) f.vy[i] = (5 + r() * 11) * forca;
      else if (tipo === 1) f.vy[i] = -(3 + r() * 8) * forca;
      else { f.vy[i] = (r() - 0.5) * 9 * forca; f.repouso[i] = 1.3 + r() * 9.6; }
      f.vth[i] = (r() < 0.5 ? -1 : 1) * (1 + r() * 2.2) * forca;
    }
    if (!reduzido) this.balanco = 0;
  };

  /* ------------------------------ Arte ------------------------------ */
  Cup3D.prototype.foto = function (im) {
    var self = this, k = im.id;
    var el = this.fotos[k];
    if (!el) {
      el = new Image();
      el.onload = function () { self.desenharArte(); };
      el.src = im.url;
      this.fotos[k] = el;
    }
    return el.complete && el.naturalWidth ? el : null;
  };

  Cup3D.prototype.fonte = function () {
    var o = this.opts;
    return (L.FONTES || []).filter(function (x) { return x.id === o.fonte; })[0] || { familia: 'Dancing Script', peso: 700, fallback: 'cursive' };
  };

  Cup3D.prototype.desenharArte = function () {
    var o = this.opts, self = this, ctx = this.cvArte.getContext('2d'), W = WRAP_W, H = WRAP_H;
    var ed = this.edit ? this.edit.id : null;
    this.artePendente = false;
    ctx.clearRect(0, 0, W, H);
    var lista = (o.imagens || []).filter(function (im) { return im.noCopo; });
    var editada = ed ? lista.filter(function (im) { return im.id === ed; })[0] : null;
    var pintar = function (im) {
      var el = self.foto(im);
      if (!el) return;
      var r = retangulo(im);
      [-W, 0, W].forEach(function (dx) {
        var x = r.cx + dx - r.w / 2;
        if (x < W && x + r.w > 0) ctx.drawImage(el, x, r.cy - r.h / 2, r.w, r.h);
      });
    };
    lista.forEach(function (im) { if (im !== editada) pintar(im); });
    var linhas = linhasTexto(o.texto);
    if (linhas.length) {
      var fnt = this.fonte();
      var base = H * (linhas.length > 1 ? 0.105 : 0.135);
      var claro = /^#f/i.test(o.corTexto);
      var familia = fnt.peso + ' ' + '%PX%px "' + fnt.familia + '", ' + fnt.fallback;
      ctx.font = familia.replace('%PX%', base);
      var larg = Math.max.apply(null, linhas.map(function (l) { return ctx.measureText(l).width; }));
      var fs = larg > W * 0.3 ? base * W * 0.3 / larg : base;
      ctx.font = familia.replace('%PX%', fs);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = fs * (claro ? 0.0625 : 0.125);
      ctx.strokeStyle = claro ? 'rgba(40,30,22,.55)' : '#FFFFFF';
      ctx.fillStyle = o.corTexto;
      var y0 = H * ({ topo: 0.11, centro: 0.49, base: 0.85 }[o.posTexto] || 0.49);
      linhas.forEach(function (ln, i) {
        var y = y0 + (linhas.length > 1 ? (i === 0 ? -0.5 : 0.55) * fs : 0);
        ctx.strokeText(ln, W / 2, y);
        ctx.fillText(ln, W / 2, y);
      });
      if (document.fonts && document.fonts.load && !this['_f' + fnt.familia]) {
        this['_f' + fnt.familia] = true;
        document.fonts.load(fnt.peso + ' 40px "' + fnt.familia + '"').then(function () { self.desenharArte(); }, function () {});
      }
    }
    if (editada) {
      /* Em edição: o resto fica esmaecido e a imagem escolhida vem por cima, com moldura e alças */
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(248,243,236,.62)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      pintar(editada);
      var r = retangulo(editada), p = 12;
      [-W, 0, W].forEach(function (dx) {
        var x = r.cx + dx - r.w / 2 - p, y = r.cy - r.h / 2 - p, w = r.w + 2 * p, h = r.h + 2 * p;
        if (x > W || x + w < 0) return;
        ctx.setLineDash([]); ctx.lineWidth = 11; ctx.strokeStyle = 'rgba(30,26,22,.6)'; ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([28, 18]); ctx.lineWidth = 6; ctx.strokeStyle = '#FFFFFF'; ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = 'rgba(30,26,22,.75)'; ctx.lineWidth = 5;
        [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0], c[1], 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      });
    }
    this.texArte.needsUpdate = true;
  };

  Cup3D.prototype.update = function (patch) {
    if (patch) Object.assign(this.opts, patch);
    var o = this.opts;
    var s1 = o.preenchimento + '|' + (o.glitter || []).join(',') + '|' + o.seed;
    if (s1 !== this.sig.p) { this.sig.p = s1; this.gerarParticulas(); }
    if (o.tampa !== this.sig.l) { this.sig.l = o.tampa; this.trocarTampa(); }
    var s3 = (o.imagens || []).map(function (im) { return [im.id, im.noCopo ? 1 : 0, im.escala, im.posY, im.giro].join(':'); }).join(',') +
      '|' + o.texto + '|' + o.fonte + '|' + o.corTexto + '|' + o.posTexto;
    if (s3 !== this.sig.a) {
      this.sig.a = s3;
      // durante o arrasto redesenha no máximo uma vez por quadro
      if (this.rodando) this.artePendente = true; else this.desenharArte();
    }
    if (this.edit && !this.imagemEditada()) {
      var resto = this.imagensNoCopo();
      if (resto.length) this.selecionar(resto[0].id, true);
      else this.sairEdicao();
    } else if (this.edit) this.marcarEdicao();
  };

  /* ---------------------------- Câmera ------------------------------ */
  /* "folga": fração da altura da tela reservada embaixo (barra de vistas) */
  Cup3D.prototype.distancia = function (aspecto, folga) {
    var tg = Math.tan(VISTA.fov * Math.PI / 360);
    return Math.max((VISTA.cima - VISTA.baixo) / 2 / (tg * (1 - (folga || 0))), VISTA.largura / 2 / (tg * aspecto));
  };
  Cup3D.prototype.limitarAlvo = function (alvo, zoom) {
    var meia = (VISTA.cima - VISTA.baixo) / 2 * zoom;
    var a = VISTA.baixo + meia, b = VISTA.cima - meia;
    return a > b ? CENTRO : lim(alvo, a, b);
  };
  Cup3D.prototype.posicionar = function (c, aspecto, folga) {
    folga = folga || 0;
    var cam = this.camera, d = this.distancia(aspecto, folga) * c.zoom;
    var olhar = c.alvo - folga * d * Math.tan(VISTA.fov * Math.PI / 360);
    cam.aspect = aspecto;
    cam.updateProjectionMatrix();
    cam.position.set(0, olhar + Math.sin(c.pitch) * d, Math.cos(c.pitch) * d);
    cam.lookAt(0, olhar, 0);
    this.copo.rotation.y = c.yaw;
  };

  Cup3D.prototype.vista = function (nome) {
    var v = VISTAS[nome];
    if (!v) return;
    this.pararGiro();
    var m = this.meta;
    if (v.yaw !== null) m.yaw = this.maisPerto(v.yaw);
    m.pitch = v.pitch; m.zoom = v.zoom; m.alvo = v.alvo;
    this.velYaw = 0;
    this.marcarVista(nome);
  };
  /* Gira o copo até a imagem que está em "giro" graus ficar de frente */
  Cup3D.prototype.focar = function (giro) {
    this.pararGiro();
    this.meta.yaw = this.maisPerto(-(giro || 0) * Math.PI / 180);
    if (this.meta.pitch > 0.5) { this.meta.pitch = 0.1; this.meta.zoom = 1; this.meta.alvo = CENTRO; }
    this.velYaw = 0;
    this.marcarVista(null);
  };
  Cup3D.prototype.maisPerto = function (alvo) {
    var atual = this.meta.yaw, dois = Math.PI * 2;
    return alvo + Math.round((atual - alvo) / dois) * dois;
  };
  Cup3D.prototype.zoomPor = function (fator, yTela) {
    var m = this.meta, antes = m.zoom;
    m.zoom = lim(m.zoom * fator, 0.3, 1.12);
    if (yTela != null) {
      var meia = (VISTA.cima - VISTA.baixo) / 2 * antes;
      var yMundo = m.alvo + (0.5 - yTela) * 2 * meia;
      m.alvo += (yMundo - m.alvo) * (1 - m.zoom / antes);
    }
    m.alvo = this.limitarAlvo(m.alvo, m.zoom);
    this.marcarVista(null);
  };

  /* ----------------------- Interface e controles -------------------- */
  Cup3D.prototype.montarInterface = function () {
    var el = this.el, ic = L.icon || function () { return ''; };
    el.classList.add('is-3d');
    var ui = document.createElement('div');
    ui.className = 'c3d-ui';
    ui.innerHTML =
      '<span class="c3d-badge">3D</span>' +
      '<div class="c3d-side">' +
      '<button type="button" class="c3d-btn" data-c3d="mais" aria-label="Aproximar">' + ic('plus') + '</button>' +
      '<button type="button" class="c3d-btn" data-c3d="menos" aria-label="Afastar">' + ic('minus') + '</button>' +
      '<button type="button" class="c3d-btn" data-c3d="girar" aria-label="Girar sozinho" aria-pressed="' + this.girando + '">' + ic('rotate') + '</button>' +
      '<button type="button" class="c3d-btn" data-c3d="ampliar" aria-label="Ampliar a prévia">' + ic('expand') + '</button>' +
      '</div>' +
      '<button type="button" class="c3d-btn c3d-fechar" data-c3d="fechar" aria-label="Fechar a prévia ampliada">' + ic('close') + '</button>' +
      '<p class="c3d-hint">' + ic('rotate') + '<span>Arraste para girar o copo</span></p>' +
      '<div class="c3d-views" role="group" aria-label="Ver o copo de">' +
      ['frente', 'lado', 'verso', 'tampa'].map(function (v) {
        return '<button type="button" data-vista="' + v + '" aria-pressed="false">' + v.charAt(0).toUpperCase() + v.slice(1) + '</button>';
      }).join('') + '</div>' +
      /* Modo de edição de uma imagem */
      '<div class="c3d-edit" role="group" aria-label="Ajustar a imagem no copo">' +
      '<div class="c3d-edit-top">' +
      '<button type="button" class="c3d-seta" data-c3d="ant" aria-label="Imagem anterior">' + ic('chevron-left') + '</button>' +
      '<span class="c3d-edit-tit" aria-live="polite"></span>' +
      '<button type="button" class="c3d-seta" data-c3d="prox" aria-label="Próxima imagem">' + ic('chevron') + '</button>' +
      '</div>' +
      '<p class="c3d-edit-dica">' + ic('hand') + '<span>Arraste a imagem para mover</span></p>' +
      '<p class="c3d-edit-aviso" role="status" hidden></p>' +
      '<div class="c3d-edit-bar">' +
      '<div class="c3d-edit-lugar" role="group" aria-label="Levar a imagem para">' +
      [['0', 'Frente'], ['90', 'Lado dir.'], ['180', 'Verso'], ['-90', 'Lado esq.']].map(function (l) {
        return '<button type="button" data-lugar="' + l[0] + '" aria-pressed="false">' + l[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="c3d-edit-acoes">' +
      '<div class="c3d-edit-tam">' +
      '<button type="button" class="c3d-btn" data-c3d="img-menos" aria-label="Diminuir a imagem">' + ic('minus') + '</button>' +
      '<span>Tamanho</span>' +
      '<button type="button" class="c3d-btn" data-c3d="img-mais" aria-label="Aumentar a imagem">' + ic('plus') + '</button>' +
      '</div>' +
      '<button type="button" class="c3d-ok" data-c3d="concluir">' + ic('check') + '<span>Pronto</span></button>' +
      '</div></div></div>';
    el.appendChild(this.renderer.domElement);
    el.appendChild(ui);
    this.ui = ui;
  };

  Cup3D.prototype.marcarVista = function (nome) {
    Array.prototype.forEach.call(this.ui.querySelectorAll('[data-vista]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-vista') === nome));
    });
  };
  Cup3D.prototype.pararGiro = function () {
    if (!this.girando) return;
    this.girando = false;
    this.ui.querySelector('[data-c3d="girar"]').setAttribute('aria-pressed', 'false');
  };
  Cup3D.prototype.interagiu = function () {
    this.pararGiro();
    if (!this._dica) { this._dica = true; this.ui.querySelector('.c3d-hint').classList.add('is-gone'); }
  };
  Cup3D.prototype.ampliar = function (sim) {
    var el = this.el;
    if (!sim && this.edit && this.edit.abriuTela) this.edit.abriuTela = false;
    el.classList.toggle('is-full', sim);
    document.documentElement.classList.toggle('c3d-aberto', sim);
    if (sim) this.renderer.domElement.focus({ preventScroll: true });
    this.redimensionar();
  };

  /* ----------------------- Edição das imagens ---------------------- */
  Cup3D.prototype.imagensNoCopo = function () {
    return (this.opts.imagens || []).filter(function (im) { return im.noCopo; });
  };
  Cup3D.prototype.imagemEditada = function () {
    var id = this.edit && this.edit.id;
    return id ? this.imagensNoCopo().filter(function (im) { return im.id === id; })[0] || null : null;
  };
  /* Entra no modo de edição da imagem "id" (em tela cheia, se pedido) */
  Cup3D.prototype.editar = function (id, telaCheia) {
    var antes = this.edit;
    this.edit = { id: id, abriuTela: antes ? antes.abriuTela : false };
    if (!this.imagemEditada()) { this.edit = antes; return false; }
    this.interagiu();
    this.arrasto = null;
    this.el.classList.add('is-editando');
    if (telaCheia && !this.el.classList.contains('is-full')) { this.ampliar(true); this.edit.abriuTela = true; }
    this.ui.querySelector('.c3d-edit-dica').classList.remove('is-gone');
    this.marcarEdicao();
    this.enquadrar(true);
    this.desenharArte();
    return true;
  };
  Cup3D.prototype.sairEdicao = function () {
    if (!this.edit) return;
    var abriu = this.edit.abriuTela;
    this.edit = null;
    this.arrasto = null;
    this.el.classList.remove('is-editando');
    if (abriu) this.ampliar(false);
    var m = this.meta;
    m.zoom = 1; m.alvo = CENTRO; m.pitch = 0.1;
    this.desenharArte();
    if (this.opts.aoSairEdicao) this.opts.aoSairEdicao();
  };
  Cup3D.prototype.selecionar = function (id, enquadrar) {
    if (!this.edit) return;
    this.edit.id = id;
    this.marcarEdicao();
    if (enquadrar) this.enquadrar(true);
    this.desenharArte();
    if (this.opts.aoSelecionar) this.opts.aoSelecionar(id);
  };
  Cup3D.prototype.marcarEdicao = function () {
    var im = this.imagemEditada(), ui = this.ui;
    if (!im) return;
    var todas = this.opts.imagens || [];
    ui.querySelector('.c3d-edit-tit').textContent = this.opts.descreverImagem ? this.opts.descreverImagem(im) : 'Imagem ' + (todas.indexOf(im) + 1);
    var varias = this.imagensNoCopo().length > 1;
    Array.prototype.forEach.call(ui.querySelectorAll('.c3d-seta'), function (b) { b.hidden = !varias; });
    /* Avisa quando a imagem encosta em outra (a pessoa decide se quer assim) */
    var a = retangulo(im), toca = [];
    this.imagensNoCopo().forEach(function (o) {
      if (o === im) return;
      var b = retangulo(o);
      var dx = Math.abs(((a.cx - b.cx) % WRAP_W + WRAP_W * 1.5) % WRAP_W - WRAP_W / 2);
      if (dx < (a.w + b.w) / 2 - 6 && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 - 6) toca.push(todas.indexOf(o) + 1);
    });
    var aviso = ui.querySelector('.c3d-edit-aviso');
    aviso.hidden = !toca.length;
    if (toca.length) {
      aviso.textContent = 'Está por cima ' + (toca.length > 1 ? 'das imagens ' + toca.slice(0, -1).join(', ') + ' e ' + toca[toca.length - 1] : 'da imagem ' + toca[0]);
    }
    var g = im.giro || 0;
    Array.prototype.forEach.call(ui.querySelectorAll('[data-lugar]'), function (b) {
      var d = Math.abs((((g - +b.getAttribute('data-lugar')) % 360) + 540) % 360 - 180);
      b.setAttribute('aria-pressed', String(d < 1));
    });
  };
  /* Gira o copo e aproxima a câmera para a imagem em edição ficar de frente e bem visível */
  Cup3D.prototype.enquadrar = function (comZoom) {
    var im = this.imagemEditada();
    if (!im) return;
    var r = retangulo(im), m = this.meta, faixa = ART_Y1 - ART_Y0;
    m.yaw = this.maisPerto(-(r.cx / WRAP_W - 0.5) * Math.PI * 2);
    m.pitch = 0.05;
    if (comZoom) {
      var alto = Math.max(r.h, r.w * 0.8) / WRAP_H * faixa;
      m.zoom = lim(alto / 0.36 / (VISTA.cima - VISTA.baixo), 0.72, 0.95);
    }
    m.alvo = this.limitarAlvo(ART_Y1 - r.cy / WRAP_H * faixa, m.zoom);
    this.velYaw = 0;
    this.marcarVista(null);
  };
  /* Aplica a mudança (giro, posY, escala) pela página, que guarda o estado */
  Cup3D.prototype.mudarImagem = function (patch, final) {
    var im = this.imagemEditada();
    if (!im) return;
    if (patch.escala != null) patch.escala = Math.round(lim(patch.escala, 0.25, 1.6) * 1000) / 1000;
    if (patch.posY != null) patch.posY = Math.round(lim(patch.posY, 0.04, 0.96) * 1000) / 1000;
    if (patch.giro != null) patch.giro = Math.round(((((patch.giro % 360) + 540) % 360) - 180) * 10) / 10;
    if (this.opts.aoEditar) this.opts.aoEditar(im.id, patch, !!final);
    else { Object.assign(im, patch); this.update(); }
    if (final) this.marcarEdicao();
  };
  /* Quantos pixels da tela valem 1 cm na frente do copo */
  Cup3D.prototype.pxPorCm = function () {
    var d = this.distancia(this._w / this._h, this.folgaAtual()) * this.cam.zoom;
    return this._h / (2 * Math.max(1, d - RA) * Math.tan(VISTA.fov * Math.PI / 360));
  };
  /* Qual imagem está sob o dedo / mouse (ou null) */
  Cup3D.prototype.acertar = function (x, y) {
    var box = this.renderer.domElement.getBoundingClientRect();
    this.ponteiro.set((x - box.left) / box.width * 2 - 1, -((y - box.top) / box.height) * 2 + 1);
    this.raio.setFromCamera(this.ponteiro, this.camera);
    var hit = this.raio.intersectObject(this.malhaArte, false)[0];
    if (!hit || !hit.uv) return null;
    var px = hit.uv.x * WRAP_W, py = (1 - hit.uv.y) * WRAP_H, ed = this.edit && this.edit.id;
    var lista = this.imagensNoCopo().slice().reverse();
    lista.sort(function (a, b) { return (b.id === ed) - (a.id === ed); });
    for (var i = 0; i < lista.length; i++) {
      var r = retangulo(lista[i]);
      var dx = ((px - r.cx) % WRAP_W + WRAP_W * 1.5) % WRAP_W - WRAP_W / 2;
      if (Math.abs(dx) <= r.w / 2 + 26 && Math.abs(py - r.cy) <= r.h / 2 + 26) return lista[i].id;
    }
    return null;
  };
  Cup3D.prototype.folgaAtual = function () {
    var h = this._h || 400;
    return this.edit ? Math.min(0.3, 104 / h) : Math.min(0.15, 64 / h);
  };

  Cup3D.prototype.ligarControles = function () {
    var self = this, cv = this.renderer.domElement, el = this.el;
    var toques = {}, ultimo = 0, pinca = 0;
    var tamanho = function () { return cv.getBoundingClientRect(); };

    this.ui.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var acao = b.getAttribute('data-c3d'), v = b.getAttribute('data-vista');
      if (v) { self.interagiu(); self.vista(v); return; }
      if (acao === 'mais') { self.interagiu(); self.zoomPor(1 / 1.3); }
      if (acao === 'menos') { self.interagiu(); self.zoomPor(1.3); }
      if (acao === 'girar') {
        self.girando = !self.girando;
        b.setAttribute('aria-pressed', String(self.girando));
        if (self.girando) { self.meta.pitch = 0.1; self.meta.zoom = 1; self.meta.alvo = CENTRO; self.marcarVista(null); }
      }
      if (acao === 'ampliar') self.ampliar(!el.classList.contains('is-full'));
      if (acao === 'fechar') self.ampliar(false);
      var im = self.imagemEditada();
      if (!im) return;
      var lugar = b.getAttribute('data-lugar');
      if (lugar !== null) { self.mudarImagem({ giro: +lugar }, true); self.enquadrar(false); }
      if (acao === 'img-mais' || acao === 'img-menos') {
        self.mudarImagem({ escala: (im.escala || 0.9) * (acao === 'img-mais' ? 1.12 : 1 / 1.12) }, true);
        self.enquadrar(false);
      }
      if (acao === 'ant' || acao === 'prox') {
        var lista = self.imagensNoCopo(), k = lista.indexOf(im), n = lista.length;
        self.selecionar(lista[(k + (acao === 'prox' ? 1 : -1) + n) % n].id, true);
      }
      if (acao === 'concluir') self.sairEdicao();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (self.edit) self.sairEdicao();
      else if (el.classList.contains('is-full')) self.ampliar(false);
    });

    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      toques[e.pointerId] = { x: e.clientX, y: e.clientY };
      self.ativo = true;
      self.velYaw = 0;
      self.interagiu();
      ultimo = performance.now();
      pinca = 0;
      self._toque = Object.keys(toques).length === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: ultimo } : null;
      if (!self.edit) return;
      var n = Object.keys(toques).length;
      if (n === 1) {
        var id = self.acertar(e.clientX, e.clientY);
        if (id) {
          var trocou = id !== self.edit.id;
          if (trocou) self.selecionar(id, false);
          var im = self.imagemEditada();
          self.arrasto = { id: e.pointerId, x0: e.clientX, y0: e.clientY, giro0: im.giro || 0, posY0: im.posY == null ? 0.5 : im.posY, trocou: trocou, mexeu: false };
        }
      } else if (n === 2) {
        // dois dedos na edição: pinça muda o tamanho da imagem
        self.arrasto = { pinca: true, mexeu: false };
      }
    });
    cv.addEventListener('pointermove', function (e) {
      var p = toques[e.pointerId];
      if (!p) return;
      var ids = Object.keys(toques), box = tamanho(), m = self.meta, c = self.cam;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      var arr = self.arrasto;
      if (self.edit && arr) {
        p.x = e.clientX; p.y = e.clientY;
        if (arr.pinca && ids.length >= 2) {
          var t1 = toques[ids[0]], t2 = toques[ids[1]], d = Math.hypot(t1.x - t2.x, t1.y - t2.y);
          var im1 = self.imagemEditada();
          if (pinca && im1) { self.mudarImagem({ escala: (im1.escala || 0.9) * d / pinca }, false); arr.mexeu = true; }
          pinca = d;
        } else if (!arr.pinca && String(arr.id) === String(e.pointerId)) {
          var ppc = self.pxPorCm(), mx = e.clientX - arr.x0, my = e.clientY - arr.y0;
          if (Math.abs(mx) + Math.abs(my) > 3) arr.mexeu = true;
          if (arr.mexeu) {
            self.mudarImagem({
              giro: arr.giro0 + mx / ppc / RA * 180 / Math.PI,
              posY: arr.posY0 + my / ppc / (ART_Y1 - ART_Y0)
            }, false);
            var dica = self.ui.querySelector('.c3d-edit-dica');
            if (dica) dica.classList.add('is-gone');
          }
        }
        return;
      }
      if (ids.length >= 2) {
        p.x = e.clientX; p.y = e.clientY;
        var a = toques[ids[0]], b = toques[ids[1]];
        var dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinca) self.zoomPor(pinca / dist, ((a.y + b.y) / 2 - box.top) / box.height);
        pinca = dist;
        if (ids[0] === String(e.pointerId)) { m.alvo = self.limitarAlvo(m.alvo + dy * (VISTA.cima - VISTA.baixo) * m.zoom / box.height, m.zoom); }
        return;
      }
      p.x = e.clientX; p.y = e.clientY;
      var agora = performance.now(), dtp = Math.max(8, agora - ultimo) / 1000;
      ultimo = agora;
      var giro = dx * 7 / Math.max(260, box.width);
      m.yaw += giro; c.yaw += giro;
      self.velYaw = giro / dtp;
      if (m.zoom < 0.85) {
        m.alvo = self.limitarAlvo(m.alvo + dy * (VISTA.cima - VISTA.baixo) * m.zoom / box.height, m.zoom);
        c.alvo = m.alvo;
      } else {
        m.pitch = lim(m.pitch + dy * 0.006, -0.15, 1.25);
        c.pitch = m.pitch;
      }
      self.marcarVista(null);
    });
    var soltar = function (e) {
      if (!toques[e.pointerId]) return;
      delete toques[e.pointerId];
      pinca = 0;
      if (performance.now() - ultimo > 90) self.velYaw = 0;
      var tq = self._toque;
      self._toque = null;
      if (!self.edit && tq && tq.id === e.pointerId && !Object.keys(toques).length && self.opts.aoTocarImagem &&
        Math.hypot(e.clientX - tq.x, e.clientY - tq.y) < 8 && performance.now() - tq.t < 500) {
        var tocada = self.acertar(e.clientX, e.clientY);
        if (tocada) { self.velYaw = 0; self.opts.aoTocarImagem(tocada); return; }
      }
      var arr = self.arrasto;
      if (self.edit && arr && !Object.keys(toques).length) {
        self.arrasto = null;
        self.mudarImagem({}, true);
        // no fim, o copo gira para deixar a imagem de frente de novo
        if (arr.mexeu || arr.trocou) self.enquadrar(arr.trocou);
      }
    };
    cv.addEventListener('pointerup', soltar);
    cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('pointerleave', function () { self.ativo = false; });
    cv.addEventListener('wheel', function (e) {
      /* Só aproxima com a roda depois de clicar no copo (ou na tela cheia):
         assim a página continua rolando normalmente por cima da prévia */
      if (!(self.ativo || e.ctrlKey || el.classList.contains('is-full'))) return;
      e.preventDefault();
      var box = tamanho();
      self.interagiu();
      var imr = self.imagemEditada();
      if (imr) {
        self.mudarImagem({ escala: (imr.escala || 0.9) * Math.exp(-e.deltaY * 0.0015) }, false);
        clearTimeout(self._rodaFim);
        self._rodaFim = setTimeout(function () { self.mudarImagem({}, true); }, 350);
        return;
      }
      self.zoomPor(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), (e.clientY - box.top) / box.height);
    }, { passive: false });
    cv.addEventListener('keydown', function (e) {
      var m = self.meta, k = e.key, im = self.imagemEditada();
      if (im) {
        var g = im.giro || 0, y = im.posY == null ? 0.5 : im.posY, es = im.escala || 0.9;
        if (k === 'ArrowLeft' || k === 'ArrowRight') self.mudarImagem({ giro: g + (k === 'ArrowLeft' ? -5 : 5) }, true);
        else if (k === 'ArrowUp' || k === 'ArrowDown') self.mudarImagem({ posY: y + (k === 'ArrowUp' ? -0.03 : 0.03) }, true);
        else if (k === '+' || k === '=') self.mudarImagem({ escala: es * 1.08 }, true);
        else if (k === '-') self.mudarImagem({ escala: es / 1.08 }, true);
        else return;
        e.preventDefault();
        self.enquadrar(false);
        return;
      }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { m.yaw += (k === 'ArrowLeft' ? -1 : 1) * Math.PI / 8; }
      else if (k === 'ArrowUp' || k === 'ArrowDown') { m.pitch = lim(m.pitch + (k === 'ArrowUp' ? 0.15 : -0.15), -0.15, 1.25); }
      else if (k === '+' || k === '=') self.zoomPor(1 / 1.25);
      else if (k === '-') self.zoomPor(1.25);
      else if (k === '0') self.vista('frente');
      else return;
      e.preventDefault();
      self.interagiu();
    });
  };

  /* ----------------------------- Laço ------------------------------- */
  Cup3D.prototype.redimensionar = function () {
    var box = this.el.getBoundingClientRect();
    var w = Math.max(1, Math.round(box.width)), h = Math.max(1, Math.round(box.height));
    if (w === this._w && h === this._h) return;
    this._w = w; this._h = h;
    this.renderer.setSize(w, h, false);
    this.pintarFundo(w, h);
  };

  Cup3D.prototype.pintarFundo = function (w, h) {
    var cv = this.cvFundo, s = Math.min(1, 900 / Math.max(w, h));
    var nw = Math.max(2, Math.round(w * s)), nh = Math.max(2, Math.round(h * s));
    if (nw !== cv.width || nh !== cv.height) {
      // mudou de tamanho: a textura precisa ser recriada na GPU
      cv.width = nw; cv.height = nh;
      this.texFundo.dispose();
      this.texFundo = new this.T.CanvasTexture(cv);
      this.texFundo.colorSpace = this.T.SRGBColorSpace;
      if (this.cena.background && this.cena.background.isTexture) this.cena.background = this.texFundo;
    }
    w = cv.width; h = cv.height;
    var x = cv.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#F8F1E7'); g.addColorStop(0.72, '#EFE3D3'); g.addColorStop(1, '#E5D4BF');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    var m = Math.max(w, h);
    [[0.12, 0.12, 0.1, '242,207,142', 0.5], [0.86, 0.09, 0.08, '245,221,170', 0.55], [0.95, 0.31, 0.12, '237,194,126', 0.32],
      [0.05, 0.46, 0.07, '244,218,168', 0.38], [0.9, 0.62, 0.06, '245,224,182', 0.4], [0.16, 0.76, 0.05, '242,210,156', 0.3]].forEach(function (b) {
      var rg = x.createRadialGradient(b[0] * w, b[1] * h, 0, b[0] * w, b[1] * h, b[2] * m);
      rg.addColorStop(0, 'rgba(' + b[3] + ',' + b[4] + ')'); rg.addColorStop(1, 'rgba(' + b[3] + ',0)');
      x.fillStyle = rg; x.fillRect(0, 0, w, h);
    });
    var chao = x.createLinearGradient(0, h * 0.74, 0, h);
    chao.addColorStop(0, 'rgba(201,162,122,0)'); chao.addColorStop(1, 'rgba(201,162,122,.22)');
    x.fillStyle = chao; x.fillRect(0, h * 0.74, w, h * 0.26);
    this.texFundo.needsUpdate = true;
  };

  Cup3D.prototype.passoCamera = function (dt) {
    var m = this.meta, c = this.cam;
    if (this.girando) m.yaw += dt * 0.38;
    if (Math.abs(this.velYaw) > 0.01) {
      m.yaw += this.velYaw * dt;
      this.velYaw *= Math.exp(-dt * 3.2);
    } else this.velYaw = 0;
    var k = 1 - Math.exp(-dt * 9);
    c.yaw += (m.yaw - c.yaw) * k;
    c.pitch += (m.pitch - c.pitch) * k;
    c.zoom += (m.zoom - c.zoom) * k;
    c.alvo += (m.alvo - c.alvo) * k;
    if (this.balanco >= 0) {
      this.balanco += dt;
      var b = this.balanco;
      this.copo.rotation.z = Math.sin(b * 11) * 0.07 * Math.exp(-b * 3.2);
      if (b > 1.6) { this.balanco = -1; this.copo.rotation.z = 0; }
    }
  };

  Cup3D.prototype.quadro = function (t) {
    if (!this.rodando) return;
    this._raf = requestAnimationFrame(this._quadro);
    var dt = this._t ? Math.min(0.05, (t - this._t) / 1000) : 0.016;
    this._t = t;
    this.tempo += dt;
    this.redimensionar();
    this.passoCamera(dt);
    this.passoParticulas(dt);
    if (this.artePendente) this.desenharArte();
    this.posicionar(this.cam, this._w / this._h, this.folgaAtual());
    this.renderer.render(this.cena, this.camera);
  };

  Cup3D.prototype.ligarLaco = function () {
    var self = this;
    this._quadro = this.quadro.bind(this);
    var visivel = true;
    var atualizar = function () {
      var rodar = visivel && !document.hidden;
      if (rodar && !self.rodando) { self.rodando = true; self._t = 0; self._raf = requestAnimationFrame(self._quadro); }
      if (!rodar && self.rodando) { self.rodando = false; cancelAnimationFrame(self._raf); }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visivel = en[0].isIntersecting || self.el.classList.contains('is-full'); atualizar(); }).observe(this.el);
    }
    document.addEventListener('visibilitychange', atualizar);
    this.redimensionar();
    this.posicionar(this.cam, this._w / this._h, this.folgaAtual());
    this.renderer.render(this.cena, this.camera);
    atualizar();
  };

  /* ---------------- Exporta frente, lado e verso numa imagem -------- */
  Cup3D.prototype.toBlob = function (scale) {
    scale = scale || 2;
    var T = this.T, R3 = this.renderer, self = this;
    var pw = Math.round(300 * scale), ph = Math.round(460 * scale), gap = Math.round(14 * scale);
    var topo = Math.round(18 * scale), legenda = Math.round(40 * scale), rodape = this.opts.label ? Math.round(30 * scale) : Math.round(10 * scale);
    var folha = canvas(pw * 3 + gap * 4, topo + ph + legenda + rodape);
    var ctx = folha.getContext('2d');
    ctx.fillStyle = '#F4ECE1';
    ctx.fillRect(0, 0, folha.width, folha.height);
    var antesTam = R3.getSize(new T.Vector2()), antesPR = R3.getPixelRatio(), antesFundo = this.cena.background;
    var antesZ = this.copo.rotation.z, antesEd = this.edit;
    this.copo.rotation.z = 0;
    this.edit = null;          // a imagem salva sai sem a moldura de edição
    this.desenharArte();
    this.cena.background = new T.Color('#F4ECE1');
    R3.setPixelRatio(1);
    R3.setSize(pw, ph, false);
    var vistas = [['Frente', 0], ['Lado', -Math.PI / 2], ['Verso', Math.PI]];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    vistas.forEach(function (v, i) {
      self.posicionar({ yaw: v[1], pitch: 0.08, zoom: 1, alvo: CENTRO }, pw / ph);
      R3.render(self.cena, self.camera);
      var x = gap + i * (pw + gap);
      ctx.drawImage(R3.domElement, x, topo, pw, ph);
      ctx.font = '700 ' + Math.round(15 * scale) + 'px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#2A221C';
      ctx.fillText(v[0], x + pw / 2, topo + ph + legenda / 2);
    });
    if (this.opts.label) {
      ctx.font = '600 ' + Math.round(11 * scale) + 'px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(92,74,58,.75)';
      ctx.fillText(this.opts.label, folha.width / 2, folha.height - rodape / 2 - 2 * scale);
    }
    this.cena.background = antesFundo;
    this.copo.rotation.z = antesZ;
    this.edit = antesEd;
    if (antesEd) this.desenharArte();
    R3.setPixelRatio(antesPR);
    R3.setSize(antesTam.x, antesTam.y, false);
    this.posicionar(this.cam, antesTam.x / antesTam.y, this.folgaAtual());
    R3.render(this.cena, this.camera);
    return new Promise(function (resolve, reject) {
      try { folha.toBlob(function (b) { if (b) resolve(b); else reject(new Error('Falha ao gerar imagem')); }, 'image/png'); } catch (e) { reject(e); }
    });
  };

  L.Cup3D = {
    disponivel: function () { return temWebGL(); },
    criar: function (el, opts) {
      return carregarThree().then(function (T) { return new Cup3D(T, el, opts); });
    }
  };
})();
