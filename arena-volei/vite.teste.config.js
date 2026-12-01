// Build das versões de teste: cada app vira um único arquivo HTML (sem service worker).
// PAGINA=arena (padrão) → app da arena · PAGINA=reservar → página pública de reservas.
// Uso: npm run build:teste  →  dist-teste/arena-volei-teste.html e dist-teste/reservar-teste.html
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pagina = process.env.PAGINA === 'reservar' ? 'reservar' : 'arena'

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_MODO_TESTE': JSON.stringify('1'),
    'import.meta.env.VITE_LINK_RESERVAS': JSON.stringify(process.env.LINK_RESERVAS || '')
  },
  build: {
    outDir: `dist-teste/build-${pagina}`,
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: pagina === 'reservar' ? 'reservar/index.html' : 'index.html',
      output: { inlineDynamicImports: true }
    }
  }
})
