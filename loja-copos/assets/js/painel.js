/* =====================================================================
   PAINEL DA LOJA — pausar e reabrir os pedidos (painel.html)
   Conversa com /api/painel (Cloudflare Pages). A senha fica guardada
   na Cloudflare (ADMIN_SENHA); aqui ela só é lembrada no aparelho se a
   dona marcar "Lembrar neste aparelho".
   ===================================================================== */
(function () {
  'use strict';
  var C = (window.LOJA && LOJA.config) || {};
  var KEY = 'loja:painel:v1';
  var $ = function (s) { return document.querySelector(s); };
  var entrar = $('#entrar'), controle = $('#controle'), msg = $('#msg');
  var senha = '', estado = null, ocupado = false;

  function aviso(texto, erro) { msg.textContent = texto || ''; msg.classList.toggle('is-erro', !!erro); }
  function lembrada() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function lembrar(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }

  function chamar(dados) {
    return fetch('/api/painel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(dados)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var e = new Error(j.mensagem || (r.status === 404 ? 'O painel só funciona no site publicado na Cloudflare.' : 'O servidor não respondeu. Tente de novo.'));
          e.codigo = j.erro || r.status;
          throw e;
        }
        return j;
      });
    }, function () { throw new Error('Sem conexão. Confira a internet e tente de novo.'); });
  }

  function quando(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return 'desde ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function mostrar(j) {
    estado = j;
    entrar.hidden = true;
    controle.hidden = false;
    var box = $('#situacao');
    box.className = 'situacao ' + (j.abertos ? 'is-aberta' : 'is-pausada');
    $('#situacao-texto').innerHTML = (j.abertos ? 'Pedidos ABERTOS' : 'Pedidos PAUSADOS') +
      '<small>' + (j.abertos ? 'Os clientes podem comprar normalmente.' : 'Ninguém consegue fazer pedido agora.') + (j.atualizado ? ' · ' + quando(j.atualizado) : '') + '</small>';
    if (document.activeElement !== $('#mensagem')) $('#mensagem').value = j.mensagem || C.pedidos && C.pedidos.mensagemPausa || '';
    var bt = $('#alternar');
    bt.textContent = j.abertos ? '⏸  Pausar os pedidos' : '▶  Reabrir os pedidos';
    bt.className = 'btn btn-lg btn-block ' + (j.abertos ? 'btn-dark' : 'btn-accent');
  }

  function login(s, silencioso) {
    if (ocupado) return;
    ocupado = true;
    aviso(silencioso ? '' : 'Entrando…');
    chamar({ senha: s }).then(function (j) {
      senha = s;
      if ($('#lembrar').checked) lembrar(s);
      aviso('');
      mostrar(j);
    }, function (e) {
      if (e.codigo === 'senha') lembrar('');
      entrar.hidden = false;
      controle.hidden = true;
      aviso(e.message, true);
    }).then(function () { ocupado = false; });
  }

  entrar.addEventListener('submit', function (e) {
    e.preventDefault();
    var s = $('#senha').value.trim();
    if (s.length < 8) { aviso('A senha tem pelo menos 8 caracteres.', true); return; }
    login(s);
  });

  $('#alternar').addEventListener('click', function () {
    if (ocupado || !estado) return;
    var abrir = !estado.abertos;
    if (!abrir && !confirm('Pausar os pedidos? Ninguém vai conseguir comprar até você reabrir.')) return;
    ocupado = true;
    var bt = $('#alternar');
    bt.disabled = true;
    aviso(abrir ? 'Reabrindo…' : 'Pausando…');
    chamar({ senha: senha, abertos: abrir, mensagem: $('#mensagem').value }).then(function (j) {
      mostrar(j);
      aviso(j.abertos ? 'Pronto! Os pedidos estão abertos de novo.' : 'Pronto! Os pedidos estão pausados.');
    }, function (e) {
      aviso(e.message, true);
      if (e.codigo === 'senha') { lembrar(''); controle.hidden = true; entrar.hidden = false; }
    }).then(function () { ocupado = false; bt.disabled = false; });
  });

  $('#sair').addEventListener('click', function () {
    lembrar('');
    senha = ''; estado = null;
    $('#senha').value = '';
    controle.hidden = true;
    entrar.hidden = false;
    aviso('Você saiu deste aparelho.');
  });

  var salva = lembrada();
  if (salva) { $('#lembrar').checked = true; login(salva, true); }
})();
