#!/bin/sh
# Cloudflare Pages: junta só os arquivos do site na pasta "publicar".
# No painel: Build command = sh publicar.sh · Build output directory = publicar
# (as funções de pagamento e frete ficam na pasta functions/ e são lidas à parte)
set -e
rm -rf publicar
mkdir publicar
for f in *; do
  case "$f" in
    publicar|publicar.sh|functions|netlify|netlify.toml|README.md|node_modules) ;;
    *) cp -R "$f" publicar/ ;;
  esac
done

# Endereço do site: SITE_URL (para um domínio próprio, opcional) ou o endereço
# .pages.dev do projeto, que a Cloudflare informa durante a publicação.
SITE="${SITE_URL:-}"
if [ -z "$SITE" ] && [ -n "${CF_PAGES_URL:-}" ]; then
  host=${CF_PAGES_URL#https://}
  host=${host%%/*}
  case "$host" in
    *.*.pages.dev) host=${host#*.} ;;   # tira o código da publicação: abc123.loja.pages.dev → loja.pages.dev
  esac
  SITE="https://$host"
fi
SITE=${SITE%/}

if [ -n "$SITE" ]; then
  # A foto que aparece quando o link é enviado no WhatsApp/Instagram precisa do endereço completo
  for h in publicar/*.html; do
    sed "s|content=\"assets/img/og-image.jpg\"|content=\"$SITE/assets/img/og-image.jpg\"|" "$h" > "$h.tmp" && mv "$h.tmp" "$h"
  done

  # Para o Google encontrar todas as páginas e copos
  hoje=$(date -u +%Y-%m-%d)
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    for pg in "" pronta-entrega encomenda crie-seu-copo politicas; do
      echo "  <url><loc>$SITE/$pg</loc><lastmod>$hoje</lastmod></url>"
    done
    sed -n "s/^    id: '\([a-z0-9-]*\)',.*/\1/p" assets/js/produtos.js | while read -r id; do
      echo "  <url><loc>$SITE/produto?id=$id</loc><lastmod>$hoje</lastmod></url>"
    done
    echo '</urlset>'
  } > publicar/sitemap.xml
  printf 'User-agent: *\nDisallow: /sacola\nDisallow: /pedido\nDisallow: /painel\nSitemap: %s/sitemap.xml\n' "$SITE" > publicar/robots.txt
fi

echo "Site pronto em publicar/ ($(find publicar -type f | wc -l) arquivos) · endereço: ${SITE:-desconhecido}"
