// Junta o build de teste de um app num único arquivo HTML (CSS e JS embutidos).
// Uso: node scripts/montar-teste.mjs <arena|reservar>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pagina = process.argv[2] === 'reservar' ? 'reservar' : 'arena'
const dir = `dist-teste/build-${pagina}/assets`
const arquivos = readdirSync(dir)
const js = arquivos.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
const css = arquivos.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
const titulo = pagina === 'reservar' ? 'Reservar Quadra' : 'Arena Vôlei'
const saida = pagina === 'reservar' ? 'dist-teste/reservar-teste.html' : 'dist-teste/arena-volei-teste.html'

const html = `<title>${titulo}</title>
<meta name="theme-color" content="#061518">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Unbounded:wght@400;500;600;700&display=swap">
<style>
${css}
</style>
<div id="root"></div>
<script type="module">
${js.replace(/<\/script/gi, '<\\/script')}
</script>
`
writeFileSync(saida, html)
console.log(`${saida} (${Math.round(html.length / 1024)} KB)`)
