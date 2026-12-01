import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// A página pública não deve oferecer "instalar" o app da arena
const semPwaNaPaginaPublica = {
  name: 'sem-pwa-na-pagina-publica',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      if (!ctx.path.includes('reservar')) return html
      return html.replace(/<link rel="manifest"[^>]*>/g, '').replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>/g, '')
    }
  }
}

export default defineConfig({
  // dois apps: o da arena (/) e a página pública de reservas (/reservar/)
  build: {
    rollupOptions: {
      input: { arena: 'index.html', reservar: 'reservar/index.html' }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Arena Vôlei - Gestão',
        short_name: 'Arena Vôlei',
        description: 'Gestão de arena de vôlei de areia: aulas, reposições, aluguel de quadras e financeiro',
        lang: 'pt-BR',
        theme_color: '#061518',
        background_color: '#061518',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        globIgnores: ['reservar/**', '**/reservar-*.js'],
        navigateFallbackDenylist: [/^\/reservar/],
        // guarda as fontes para o app continuar bonito sem internet
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'fontes', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } }
          }
        ]
      }
    }),
    semPwaNaPaginaPublica
  ],
  test: {
    environment: 'node'
  }
})
