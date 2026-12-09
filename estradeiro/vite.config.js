import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Estradeiro — seu parceiro de estrada',
        short_name: 'Estradeiro',
        description: '3 melhores rotas, custo de combustível, postos mais baratos, radares, buracos e melhores horários para sair.',
        lang: 'pt-BR',
        theme_color: '#ffffff',
        background_color: '#ffffff',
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
            // base de municípios e preços da ANP: usa a versão em cache se estiver sem internet
            urlPattern: ({ url }) => url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'dados', expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 14 } },
          },
          {
            // pedaços do mapa já vistos ficam guardados para funcionar com sinal fraco
            urlPattern: /^https:\/\/(tiles\.openfreemap\.org|server\.arcgisonline\.com|[abc]\.tile\.opentopomap\.org|basemaps\.cartocdn\.com|tiles\.basemaps\.cartocdn\.com)\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'mapa', expiration: { maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 30 }, cacheableResponse: { statuses: [0, 200] } },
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
