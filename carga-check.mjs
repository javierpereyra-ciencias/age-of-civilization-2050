// La página llega despacio: primero la carga, después la portada completa. Un toque en la espera habilita la música.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('output/carga',{recursive:true})
const page=await readFile('Jugar.html'),cut=page.indexOf('<script type="module">')
let release
const server=createServer((_,res)=>{
 res.writeHead(200,{'content-type':'text/html; charset=utf-8'})
 res.write(page.subarray(0,cut))
 release=()=>res.end(page.subarray(cut))
}).listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required']})
try{
 for(const [name,viewport,touch] of [['escritorio',{width:1280,height:720},true],['celular',{width:390,height:844},false]]){
  const tab=await browser.newPage({viewport}),errors=[]
  tab.setDefaultTimeout(10000)
  tab.on('pageerror',e=>errors.push(e.message))
  await tab.addInitScript(()=>{
   const Native=window.Audio
   window.Audio=class extends Native{constructor(src){
    super(src);window.track=this
    this.addEventListener('timeupdate',()=>{if(this.currentTime>.1)window.heard=true})
   }}
   // Playwright cuenta como un gesto al consultar la página: se anota antes de la primera consulta.
   window.seen=[]
   const look=()=>{
    const shown=q=>{const e=document.querySelector(q);return !!e?.checkVisibility({visibilityProperty:true})}
    seen.push([shown('#loader'),shown('#start')].join())
    setTimeout(look,100)
   }
   look()
  })
  await tab.goto(url,{waitUntil:'commit'})
  await tab.waitForTimeout(1500)
  if(touch)await tab.mouse.click(300,300)
  release()
  await tab.waitForTimeout(5000)
  const {seen,heard}=await tab.evaluate(()=>({seen:[...new Set(window.seen)],heard:!!window.heard}))
  // Primero solo la carga, después solo la portada: nunca juntas ni a medio armar.
  assert.deepEqual(seen.filter(s=>s!=='false,false'),['true,false','false,true'])
  assert.equal(heard,touch,'La música suena sola solo si hubo un toque en la espera')
  await tab.waitForSelector('#start:visible')
  assert.equal(await tab.locator('#loader').isVisible(),false)
  assert.notEqual(await tab.locator('#level').innerText(),'')
  await tab.waitForTimeout(1300)
  await tab.screenshot({path:'output/carga/'+name+'-portada.jpg',quality:92})
  await tab.click('#start')
  assert.equal(await tab.evaluate(()=>JSON.parse(render_game_to_text()).mode),'play')
  assert.deepEqual(errors,[])
  await tab.close()
  const view=await browser.newPage({viewport})
  await view.goto(url,{waitUntil:'commit'})
  await view.waitForSelector('#loader:visible')
  await view.waitForTimeout(500)
  await view.screenshot({path:'output/carga/'+name+'-espera.jpg',quality:92})
  release()
  await view.close()
 }
 // Sin gráficos 3D se avisa, en lugar de cargar para siempre.
 const tab=await browser.newPage()
 await tab.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
 await tab.goto(url,{waitUntil:'commit'})
 await tab.waitForSelector('#loader:visible');release()
 await tab.waitForFunction(()=>/No se pudo iniciar/.test(document.querySelector('#loader').innerText),null,{timeout:10000})
 console.log('Carga, música tras un toque en la espera y aviso de falla verificados')
}finally{await browser.close();server.close()}
