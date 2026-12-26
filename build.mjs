import {build} from 'vite'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
// Un HTML autónomo, incluidas las tipografías. No hay solicitudes en ejecución.
const result=await build({build:{assetsInlineLimit:1000000,chunkSizeWarningLimit:1200,modulePreload:false}})
const files=result.output
const script=files.find(f=>f.type==='chunk').code
const css=files.find(f=>f.fileName.endsWith('.css')).source
const code='<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script>'
// Solo se ejecuta este código exacto y no se permite ninguna conexión externa.
const hash=createHash('sha256').update(code.slice(22,-9)).digest('base64')
const policy="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"
const html=(await readFile('dist/index.html','utf8'))
 .replace(/<script[^>]*src=[^>]+><\/script>/,'')
 .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+css+'</style>')
 .replace('<meta charset="utf-8">',m=>m+'<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">')
 .replace('</body>',()=>code+'</body>')
const licenses=await Promise.all(['three','lucide','@fontsource/barlow','@fontsource/barlow-condensed'].map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
const credits=licenses.join('\n\n')
await writeFile('LICENCIAS.txt',credits)
const page=html+'\n<!--\n'+credits.replaceAll('--','—')+'\n-->'
await writeFile('Jugar.html',page)
// Carpeta lista para subir a un alojamiento web.
await mkdir('publicar',{recursive:true})
await writeFile('publicar/index.html',page)
await writeFile('publicar/LICENCIAS.txt',credits)

