import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame} from './sim.js'

// Parte de una partida nueva sin saltos: nadie defiende la ciudad y los paracaidistas
// voltean la última fuente, que hace falta para reconstruir.
const g=createGame(0)
for(const t of g.teams)t.nextDrop=1e9
const save=JSON.stringify({game:g.save(),camera:{x:28,z:60,a:.1,d:46},groups:{}})

await mkdir('output/dialogo',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-clima','0')
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },save)
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#resume')
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.ready,null,{timeout:6000})
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text())
 },ms)
 const hq=s=>s.entities.find(u=>!u.team&&u.type==='hq')
 // El ingeniero espera a salvo: los rivales también lo buscan antes del asalto final.
 const refuge=await page.locator('#mini').boundingBox()
 await page.keyboard.press('g')
 await page.mouse.click(refuge.x+refuge.width*21/120,refuge.y+refuge.height*46/120,{button:'right'})
 let s=await step(440000)
 for(let i=0;i<60&&!s.teams[0].recovering&&s.winner===null;i++)s=await step(1000)
 assert.equal(s.mode,'recovery')
 const frozen=s.seconds
 assert.equal((await step(30000)).seconds,frozen)
 assert.equal(s.teams[0].recovering,true)
 assert.equal(hq(s),undefined)
 assert.notEqual(s.audio.radio.last,'loss')
 await page.screenshot({path:'output/dialogo/resistencia.jpg'})
 await page.click('[data-act=rebuild]',{timeout:4000})
 assert.equal((await step(30000)).seconds,frozen)
 assert.equal((await step(0)).build,'hq')
 const b=await page.locator('#mini').boundingBox()
 await page.mouse.click(b.x+b.width*15/120,b.y+b.height*46/120)
 await step(0)
 await page.mouse.click(640,380)
 s=await step(1000)
 console.log('Obra',hq(s)?.x,hq(s)?.z,s.build)
 assert.ok(hq(s)?.progress<1)
 s=await step(23000)
 assert.equal(s.winner,null)
 assert.equal(hq(s)?.progress,1)
 assert.equal(s.teams[0].recovering,false)
 await page.keyboard.press('Space')
 await step(0)
 await page.screenshot({path:'output/dialogo/recuperada.jpg'})
 await page.reload()
 await page.click('#resume')
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.ready)
 // Sin replegar al ingeniero, la derrota es directa.
 s=await step(480000)
 assert.equal(s.winner,-1)
 assert.equal(s.mode,'end')
 assert.equal((await step(3000)).seconds,s.seconds)
 assert.match(s.lossReason,/ingenieros/)
 assert.equal(s.audio.radio.last,'loss')
 // Con el ingeniero protegido también se puede decidir seguir al mando.
 await page.reload()
 await page.click('#resume')
 await page.keyboard.press('g')
 await page.mouse.click(refuge.x+refuge.width*21/120,refuge.y+refuge.height*46/120,{button:'right'})
 s=await step(500000)
 assert.equal(s.mode,'recovery')
 await page.setViewportSize({width:390,height:844})
 await page.screenshot({path:'output/dialogo/resistencia-movil.jpg'})
 await page.click('[data-act=close]')
 const resumed=await step(500)
 assert.equal(resumed.mode,'play')
 assert.ok(resumed.seconds>s.seconds)
 assert.deepEqual(errors,[])
 console.log('Resistencia, reconstrucción y derrota verificadas en Chrome')
}finally{await browser.close()}
