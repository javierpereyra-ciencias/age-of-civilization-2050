import {build} from 'vite'
import {writeFile,readFile} from 'node:fs/promises'
// Un HTML autónomo, incluidas las tipografías. No hay solicitudes en ejecución.
const result=await build({build:{assetsInlineLimit:1000000,chunkSizeWarningLimit:1200,modulePreload:false}})
const files=result.output
const script=files.find(f=>f.type==='chunk').code
const css=files.find(f=>f.fileName.endsWith('.css')).source
const html=(await readFile('dist/index.html','utf8'))
 .replace(/<script[^>]*src=[^>]+><\/script>/,'')
 .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
 .replace('</body>',()=>'<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script></body>')
const licenses=await Promise.all(['three','lucide','@fontsource/barlow','@fontsource/barlow-condensed'].map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
const credits=licenses.join('\n\n')
await writeFile('LICENCIAS.txt',credits)
await writeFile('Jugar.html',html+'\n<!--\n'+credits.replaceAll('--','—')+'\n-->')

