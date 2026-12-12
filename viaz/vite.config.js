import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// versão mostrada em Ajustes e no "Relatar problema": data do build + commit
function appVersion() {
  let sha = process.env.VERCEL_GIT_COMMIT_SHA || '';
  if (!sha) { try { sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = ''; } }
  const d = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `teste ${d}${sha ? ' · ' + sha.slice(0, 7) : ''}`;
}

const APP_VERSION = appVersion();
// endereço fixo do site na Vercel (o que sempre mostra a versão mais nova)
const PROD_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION), __PROD_URL__: JSON.stringify(PROD_URL) },
  plugins: [
    react(),
    // version.json: o app pergunta ao servidor se há versão nova (não entra no cache offline)
    { name: 'viaz-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: APP_VERSION }) }); } },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon-64.png', 'apple-touch-icon.png', 'logo-mark.png'],
      manifest: {
        name: 'VIAZ — seu copiloto de estrada',
        short_name: 'VIAZ',
        description: 'Copiloto de estrada: 3 rotas, roteiro com paradas e chegada real, custo da viagem, postos baratos, radares, trechos perigosos, clima, modo caminhoneiro e navegação sem sinal.',
        lang: 'pt-BR',
        theme_color: '#ffffff',
        background_color: '#00163f',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/data\//, /^\/lugares\//, /^\/api\//],
        globIgnores: ['lugares/**'],
        runtimeCaching: [
          {
            // busca própria: a lista de pedaços é conferida a cada abertura; os pedaços (com a versão no endereço) ficam guardados
            urlPattern: ({ url }) => url.pathname === '/lugares/index.json',
            handler: 'NetworkFirst',
            options: { cacheName: 'lugares-indice', networkTimeoutSeconds: 5, expiration: { maxEntries: 2 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/lugares/'),
            handler: 'CacheFirst',
            options: { cacheName: 'lugares', expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 45 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // base de municípios e preços da ANP: usa a versão em cache se estiver sem internet
            urlPattern: ({ url }) => url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'dados', expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 14 } },
          },
          {
            // estilo e índice do mapa: tenta a versão nova, mas sem internet usa a guardada
            urlPattern: ({ url }) => url.hostname === 'tiles.openfreemap.org' && !/\.(pbf|png|jpe?g|webp)$/i.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'mapa-estilo', networkTimeoutSeconds: 4, expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 60 }, cacheableResponse: { statuses: [0, 200] } },
          },
          {
            // pedaços do mapa (os vistos e os baixados em "Baixar mapa da rota") ficam no celular para funcionar sem sinal
            urlPattern: /^https:\/\/(tiles\.openfreemap\.org|server\.arcgisonline\.com|[abc]\.tile\.opentopomap\.org|basemaps\.cartocdn\.com|tiles\.basemaps\.cartocdn\.com)\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'mapa', expiration: { maxEntries: 15000, maxAgeSeconds: 60 * 60 * 24 * 30 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
  build: {
    // a biblioteca do mapa é grande e muda pouco: fica num arquivo separado (melhor para o cache)
    chunkSizeWarningLimit: 1100,
    rollupOptions: { output: { manualChunks: { maplibre: ['maplibre-gl'] } } },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
