// Salvar e compartilhar arquivos (planilha, KML, cópia de segurança) e imprimir/gerar PDF.

/** Compartilha (WhatsApp, e-mail, Drive...) quando o celular deixa; senão, baixa o arquivo. */
export async function salvarArquivo(nome, conteudo, tipo = 'text/plain', { compartilhar = false } = {}) {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  if (compartilhar && typeof File !== 'undefined' && navigator.canShare) {
    try {
      const file = new File([blob], nome, { type: tipo });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: nome });
        return 'compartilhado';
      }
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'baixado';
}

/** Espera as imagens da folha (mapa de satélite) carregarem antes de imprimir. */
export async function imprimir(raiz = document.getElementById('impressao')) {
  const imgs = raiz ? [...raiz.querySelectorAll('img')] : [];
  await Promise.race([
    Promise.all(imgs.map((i) => (i.complete ? null : new Promise((ok) => { i.onload = ok; i.onerror = ok; })))),
    new Promise((ok) => setTimeout(ok, 5000)),
  ]);
  window.print();
}

/** Nome de arquivo sem acentos nem símbolos. */
export const nomeArquivo = (s) => String(s || 'arquivo').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
