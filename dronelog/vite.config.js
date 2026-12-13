import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// versão mostrada em Ajustes: data do build + commit
function versao() {
  let sha = process.env.VERCEL_GIT_COMMIT_SHA || '';
  if (!sha) { try { sha = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = ''; } }
  const d = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `${d}${sha ? ' · ' + sha.slice(0, 7) : ''}`;
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(versao()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['logo.svg', 'apple-touch-icon.png', 'favicon-64.png'],
      manifest: {
        name: 'DroneLog — pulverização com drone',
        short_name: 'DroneLog',
        description: 'Janela de pulverização, talhões no mapa, calculadora de calda e caderno de aplicações (Portaria MAPA 298/2021).',
        lang: 'pt-BR',
        theme_color: '#123a26',
        background_color: '#f3f5f0',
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
        navigateFallbackDenylist: [/^\/data\//],
        runtimeCaching: [
          {
            // base de municípios (para achar o município sem internet)
            urlPattern: ({ url }) => url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'dados', expiration: { maxEntries: 10 } },
          },
          {
            // imagens de satélite vistas ficam no celular: dá para abrir o talhão sem sinal na roça
            urlPattern: /^https:\/\/server\.arcgisonline\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'satelite', expiration: { maxEntries: 6000, maxAgeSeconds: 60 * 60 * 24 * 60 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1100,
    rollupOptions: { output: { manualChunks: { maplibre: ['maplibre-gl'] } } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
