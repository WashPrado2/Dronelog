/* =====================================================================
   PÁGINA DE POLÍTICAS: dados da loja e "apagar meus dados"
   ===================================================================== */
(function () {
  'use strict';
  var L = window.LOJA, C = L.config, U = L.util;
  var E = C.empresa || {};

  if (!C.recebimento.retirada.ativo) U.$$('[data-se-retirada]').forEach(function (el) { el.remove(); });

  var linhas = [];
  linhas.push('<p><strong>' + U.esc(E.razaoSocial || C.marca.nomeCompleto) + '</strong></p>');
  if (E.documento) linhas.push('<p>' + (U.onlyDigits(E.documento).length === 11 ? 'CPF ' : 'CNPJ ') + U.esc(E.documento) + '</p>');
  if (E.endereco) linhas.push('<p>' + U.esc(E.endereco) + '</p>');
  var wa = L.whatsappUrl('Olá! Vim pela página de políticas do site.');
  var cont = [];
  if (wa) cont.push('<a href="' + wa + '" target="_blank" rel="noopener">WhatsApp</a>');
  cont.push('<a href="' + L.instagramUrl() + '" target="_blank" rel="noopener">Instagram @' + U.esc(C.marca.instagram) + '</a>');
  if (C.contato.email) cont.push('<a href="mailto:' + U.esc(C.contato.email) + '">' + U.esc(C.contato.email) + '</a>');
  linhas.push('<p>' + cont.join(' · ') + '</p>');
  U.$('#dados-loja').innerHTML = linhas.join('');

  U.$('#apagar-dados').addEventListener('click', function () {
    try {
      ['loja:cliente:v1', 'loja:criar:v1'].forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { /* navegador sem armazenamento */ }
    L.Cart.clear();
    L.toast('Pronto! Seus dados foram apagados deste navegador.');
  });
})();
