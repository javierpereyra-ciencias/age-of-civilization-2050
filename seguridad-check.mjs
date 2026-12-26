// El juego publicado no se conecta a nada y resiste partidas guardadas manipuladas.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {createGame} from './sim.js'

const file=await readFile('publicar/index.html')
assert.ok(file.equals(await readFile('Jugar.html')),'publicar/ está desactualizada: npm run build')
assert.ok(!/[\w.+-]+@(gmail|hotmail|outlook|yahoo)\.|[A-Z]:\\\\?Users/i.test(file.toString()),'Hay datos personales')
const server=createServer((q,r)=>q.url.split('?')[0]==='/juego/'?
 r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(file):r.writeHead(404).end())
await new Promise(done=>server.listen(0,'127.0.0.1',done))
const url='http://127.0.0.1:'+server.address().port+'/juego/'
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
const evil='<img src=x onerror="window.hacked=1">'
const base=()=>{const g=createGame(0);g.step(40);return {game:g.save(),camera:{x:30,z:60,a:.5,d:39},groups:{}}}
const attacks={
 clima:s=>{s.game.weather.kind=evil},
 equipo:s=>{s.game.teams[0].name=evil;s.game.teams[1].tech=[evil]},
 unidad:s=>{s.game.entities[0].task=evil},
 grupo:s=>{s.groups={[evil]:[1]}}
}
async function open(save,options){
 const context=await browser.newContext({viewport:{width:1280,height:720},...options}),page=await context.newPage()
 const outside=[],errors=[]
 page.on('request',r=>{if(!r.url().startsWith(url)&&!/^(data|blob):/.test(r.url()))outside.push(r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(value=>{if(value)localStorage.setItem('austral-partida-valle',value)},save)
 await page.goto(url)
 return {page,context,outside,errors}
}
try{
 // Uso normal en computadora, celular y tablet: sin conexiones externas ni bloqueos de la política.
 for(const o of [{},{viewport:{width:390,height:844},hasTouch:true,isMobile:true},{viewport:{width:1180,height:820},hasTouch:true,isMobile:true}]){
  const t=await open(JSON.stringify(base()),o)
  await t.page.click('#resume')
  await t.page.waitForFunction(()=>JSON.parse(render_game_to_text()).audio.radio.ready,null,{timeout:8000})
  assert.equal(await t.page.evaluate(()=>JSON.parse(render_game_to_text()).mode),'play')
  // Aunque algo lograra insertar HTML, el navegador no lo ejecuta ni deja salir datos.
  await t.page.evaluate(html=>{const o=document.createElement('div');o.innerHTML=html;document.body.append(o)},evil)
  const sent=await t.page.evaluate(()=>fetch('https://example.com/').then(()=>true,()=>false))
  await t.page.waitForTimeout(400)
  assert.equal(sent,false)
  assert.equal(await t.page.evaluate(()=>window.hacked),undefined)
  assert.deepEqual(t.outside.filter(u=>!u.startsWith('https://example.com')),[])
  assert.deepEqual(t.errors.filter(e=>!/Content Security Policy|Content-Security-Policy|Failed to load/.test(e)),[])
  assert.ok(t.errors.every(e=>/inline event|example\.com|\/x'|\/x"|juego\/x/.test(e)),'La política bloqueó algo del juego: '+t.errors)
  await t.context.close()
 }
 for(const [name,attack] of Object.entries(attacks)){
  const save=base();attack(save)
  const t=await open(JSON.stringify(save))
  assert.ok(await t.page.locator('#resume').isHidden(),name+': se aceptó un guardado manipulado')
  await t.page.click('#start')
  assert.equal(await t.page.evaluate(()=>window.hacked),undefined)
  assert.deepEqual(t.errors,[])
  await t.context.close()
 }
 const proto=JSON.stringify(base()).replace('"groups":{}','"groups":{"__proto__":{"x":1}}')
 const t=await open(proto)
 assert.ok(await t.page.locator('#resume').isHidden())
 console.log('Seguridad verificada: sin conexiones externas y guardados manipulados rechazados')
}finally{await browser.close();server.close()}
