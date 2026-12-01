// Junta o build da versão de teste num único arquivo HTML (CSS e JS embutidos).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'dist-teste/build/assets'
const arquivos = readdirSync(dir)
const js = arquivos.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
const css = arquivos.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')

const html = `<title>Arena Vôlei</title>
<meta name="theme-color" content="#0E7C86">
<style>
${css}
</style>
<div id="root"></div>
<script type="module">
${js.replace(/<\/script/gi, '<\\/script')}
</script>
`
writeFileSync('dist-teste/arena-volei-teste.html', html)
console.log(`dist-teste/arena-volei-teste.html (${Math.round(html.length / 1024)} KB)`)
