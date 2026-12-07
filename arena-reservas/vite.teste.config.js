// Build da versão de teste: um único arquivo HTML (sem service worker), que abre com dados de exemplo.
// Uso: npm run build:teste  →  dist-teste/arena-reservas-teste.html
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: { 'import.meta.env.VITE_MODO_TESTE': JSON.stringify('1') },
  build: {
    outDir: 'dist-teste/build',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
})
