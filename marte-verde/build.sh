#!/usr/bin/env bash
# Gera index.html (página completa, abre direto no navegador) a partir de jogo.html.
# jogo.html é a fonte: edite só ele e rode ./build.sh de novo.
set -euo pipefail
cd "$(dirname "$0")"
{
  echo '<!doctype html>'
  echo '<html lang="pt-BR">'
  echo '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head>'
  echo '<body>'
  cat jogo.html
  echo '</body>'
  echo '</html>'
} > index.html
echo "index.html gerado"
