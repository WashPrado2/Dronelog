/* =====================================================================
   FRETE AUTOMÁTICO
   A partir do CEP, calcula as opções de entrega:
   • Entrega local (faixa de CEPs da cidade da loja), se ativada;
   • Cotação real dos Correios e transportadoras pelo Melhor Envio
     (modo 'melhorenvio', precisa da função /api/frete — veja o README);
   • Tabela própria por região/estado (modo 'tabela', ou reserva se a
     cotação real falhar).
   Frete grátis acima de um valor é aplicado à opção mais barata.
   ===================================================================== */
(function () {
  'use strict';
  /* Este arquivo também roda no servidor de pagamento (para recalcular o
     frete com segurança), por isso não depende de nada do navegador aqui. */
  var L = globalThis.LOJA, C = L.config, U = L.util;
  var F = C.frete || {};
  function digits(s) { return String(s == null ? '' : s).replace(/\D+/g, ''); }

  /* Faixas oficiais de CEP por estado */
  var FAIXAS = [
    ['01000000', '19999999', 'SP'], ['20000000', '28999999', 'RJ'], ['29000000', '29999999', 'ES'],
    ['30000000', '39999999', 'MG'], ['40000000', '48999999', 'BA'], ['49000000', '49999999', 'SE'],
    ['50000000', '56999999', 'PE'], ['57000000', '57999999', 'AL'], ['58000000', '58999999', 'PB'],
    ['59000000', '59999999', 'RN'], ['60000000', '63999999', 'CE'], ['64000000', '64999999', 'PI'],
    ['65000000', '65999999', 'MA'], ['66000000', '68899999', 'PA'], ['68900000', '68999999', 'AP'],
    ['69000000', '69299999', 'AM'], ['69300000', '69399999', 'RR'], ['69400000', '69899999', 'AM'],
    ['69900000', '69999999', 'AC'], ['70000000', '72799999', 'DF'], ['72800000', '72999999', 'GO'],
    ['73000000', '73699999', 'DF'], ['73700000', '76799999', 'GO'], ['76800000', '76999999', 'RO'],
    ['77000000', '77999999', 'TO'], ['78000000', '78899999', 'MT'], ['79000000', '79999999', 'MS'],
    ['80000000', '87999999', 'PR'], ['88000000', '89999999', 'SC'], ['90000000', '99999999', 'RS']
  ];
  var REGIAO = {
    AC: 'Norte', AM: 'Norte', AP: 'Norte', PA: 'Norte', RO: 'Norte', RR: 'Norte', TO: 'Norte',
    AL: 'Nordeste', BA: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', PE: 'Nordeste', PI: 'Nordeste', RN: 'Nordeste', SE: 'Nordeste',
    DF: 'Centro-Oeste', GO: 'Centro-Oeste', MS: 'Centro-Oeste', MT: 'Centro-Oeste',
    ES: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', SP: 'Sudeste',
    PR: 'Sul', RS: 'Sul', SC: 'Sul'
  };

  function ufDoCep(cep) {
    var n = digits(cep);
    if (n.length !== 8) return null;
    for (var i = 0; i < FAIXAS.length; i++) if (n >= FAIXAS[i][0] && n <= FAIXAS[i][1]) return FAIXAS[i][2];
    return null;
  }
  function round2(v) { return Math.round(v * 100) / 100; }

  function opcaoLocal(cep, qtd) {
    var lc = F.local;
    if (!lc || !lc.ativo) return null;
    var n = digits(cep);
    var ok = (lc.faixas || []).some(function (f) { return n >= digits(f[0]) && n <= digits(f[1]); });
    if (!ok) return null;
    return {
      id: 'local', nome: lc.nome || 'Entrega local', detalhe: lc.detalhe || '',
      valor: round2(lc.valor + (lc.porCopoAdicional || 0) * Math.max(0, qtd - 1)), prazo: lc.prazo || [1, 2]
    };
  }

  function opcaoTabela(uf, qtd) {
    var t = (F.porEstado && F.porEstado[uf]) || (F.tabela && F.tabela[REGIAO[uf]]);
    if (!t) return null;
    return {
      id: 'tabela', nome: F.nomeEnvio || 'Envio', detalhe: F.detalheEnvio || '',
      valor: round2(t.valor + (t.adicional || 0) * Math.max(0, qtd - 1)), prazo: t.prazo || [5, 10]
    };
  }

  /* Converte a resposta de /api/frete nas opções exibidas: soma o acréscimo,
     mostra as mais baratas e garante que a mais rápida apareça. */
  function ajustarCotacao(lista) {
    var ops = (lista || []).map(function (o) {
      return { id: 'me-' + o.id, nome: o.nome, detalhe: 'Com rastreio', valor: round2(+o.valor + (+F.acrescimo || 0)), prazo: o.prazo };
    }).filter(function (o) { return o.valor > 0 && o.prazo && o.prazo[1] > 0; });
    if (!ops.length) return ops;
    ops.sort(function (a, b) { return a.valor - b.valor; });
    var max = Math.max(1, +F.maxOpcoes || 4);
    var lista2 = ops.slice(0, max);
    var rapida = ops.reduce(function (a, b) { return b.prazo[1] < a.prazo[1] ? b : a; });
    if (lista2.indexOf(rapida) < 0) lista2[lista2.length - 1] = rapida;
    return lista2;
  }

  function cotacaoReal(cep, qtd, subtotal) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 9000);
    return fetch(F.endpoint || '/api/frete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl ? ctrl.signal : undefined,
      body: JSON.stringify({
        cepOrigem: digits(F.cepOrigem), cepDestino: digits(cep),
        quantidade: qtd, valorUnitario: round2(subtotal / Math.max(1, qtd)), pacote: F.pacote
      })
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var ops = ajustarCotacao(j && j.opcoes);
      if (!ops.length) throw new Error('sem opções');
      return ops;
    });
  }

  function aplicarGratis(opcoes, subtotal) {
    var lim = +F.gratisAcimaDe || 0;
    if (!lim || subtotal < lim || !opcoes.length) return opcoes;
    var menor = opcoes.reduce(function (a, b) { return b.valor < a.valor ? b : a; });
    menor.valorOriginal = menor.valor;
    menor.valor = 0;
    menor.gratis = true;
    return opcoes;
  }

  var cache = {};

  L.frete = {
    ativo: F.ativo !== false,
    gratisAcimaDe: +F.gratisAcimaDe || 0,
    ufDoCep: ufDoCep,
    regiao: function (uf) { return REGIAO[uf]; },

    /* Devolve uma Promise com { uf, opcoes: [{ id, nome, detalhe, valor, prazo:[min,max], gratis }], fonte } */
    cotar: function (cep, qtd, subtotal) {
      qtd = Math.max(1, qtd || 1);
      var uf = ufDoCep(cep);
      if (!uf) return Promise.reject(new Error('cep'));
      var key = digits(cep) + '|' + qtd + '|' + round2(subtotal);
      if (cache[key]) return cache[key].then(function (r) { return JSON.parse(JSON.stringify(r)); });
      var local = opcaoLocal(cep, qtd);
      var base = local ? [local] : [];
      var tabela = function () { var t = opcaoTabela(uf, qtd); return { opcoes: t ? [t] : [], fonte: 'tabela' }; };
      var p = (local && F.local.exclusivo
        ? Promise.resolve({ opcoes: [], fonte: 'local' })
        : F.modo === 'melhorenvio'
        ? cotacaoReal(cep, qtd, subtotal).then(function (ops) { return { opcoes: ops, fonte: 'melhorenvio' }; }, tabela)
        : Promise.resolve(tabela())
      ).then(function (r) {
        var opcoes = aplicarGratis(base.concat(r.opcoes), subtotal).sort(function (a, b) { return a.valor - b.valor; });
        return { uf: uf, opcoes: opcoes, fonte: r.fonte };
      });
      cache[key] = p;
      p.catch(function () { delete cache[key]; });
      return p.then(function (r) { return JSON.parse(JSON.stringify(r)); });
    },

    /* "R$ 23,90" ou "Grátis" */
    valorTexto: function (o) { return o.valor === 0 ? 'Grátis' : L.fmtBRL(o.valor); },
    prazoTexto: function (o) {
      var a = o.prazo[0], b = o.prazo[1];
      return (a === b ? a : a + ' a ' + b) + (b === 1 ? ' dia útil' : ' dias úteis');
    },
    /* Data estimada de entrega: data em que o pedido sai + prazo máximo de transporte */
    chegaAte: function (o, saida) { return U.addBusinessDays(o.prazo[1], saida, true); },

    /* Cálculos puros, usados também pelo servidor de pagamento */
    _calc: { opcaoLocal: opcaoLocal, opcaoTabela: opcaoTabela, ajustarCotacao: ajustarCotacao, aplicarGratis: aplicarGratis, round2: round2 }
  };
})();
