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
          lang: "pt-BR",
          theme_color: "#3651d4",
          background_color: "#f5f6fa",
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
          runtimeCaching: [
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
