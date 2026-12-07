import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// SEM_PWA=1 gera uma versão sem service worker (útil para pré-visualizações).
const semPwa = process.env.SEM_PWA === "1";

export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [
    react(),
    !semPwa &&
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["icon.svg", "apple-touch-icon.png"],
        manifest: {
          name: "Rota da Aprovação — Estudos para Concursos",
          short_name: "Rota",
          description: "Plano de estudos por banca, vídeos, leituras e simulados para concursos públicos.",
          id: "/",
          lang: "pt-BR",
          categories: ["education", "productivity"],
          theme_color: "#141414",
          background_color: "#efefea",
          display: "standalone",
          orientation: "portrait",
          scope: "/",
          start_url: "/",
          icons: [
            { src: "icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          navigateFallbackDenylist: [/^\/api\//],
          importScripts: ["push-sw.js"],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "StaleWhileRevalidate",
              options: { cacheName: "fontes-css" },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: { cacheName: "fontes-arquivos", expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              urlPattern: /^https:\/\/i\.ytimg\.com\/.*/i,
              handler: "CacheFirst",
              options: { cacheName: "miniaturas-youtube", expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 } },
            },
          ],
        },
      }),
  ].filter(Boolean),
});
