// Complejo militar y tormenta con granizo, rayos y charcos, de día y de noche.
import {chromium} from 'playwright'
import {createGame} from './sim.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const folder='output/tormenta'
await mkdir(folder,{recursive:true})
function saved(time,camera){
 const g=createGame(0)
 for(const t of g.teams)t.wave=t.nextDrop=1e9
 Object.assign(g.teams[0],{metal:900,crystal:400})
 const game=g.save()
 // Los tramos pares de tormenta traen granizo cuando la semilla es par.
 const slot=2*Math.round(time/110)
 game.time=slot*55+2
 Object.assign(game.inner,{sky:'tormenta',before:'lluvia',skyAt:slot*55,boltAt:game.time+24,nextAI:game.time+3})
 for(const t of game.teams)t.wave=t.nextDrop=1e9
 return JSON.stringify({game,camera,groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [name,profile,time,camera,viewport] of [
  ['dia','realista',0,{x:36,z:64,d:34,a:.3},{width:1366,height:768}],
  ['noche','realista',110,{x:36,z:64,d:34,a:.3},{width:1366,height:768}],
  ['celular','rendimiento',0,{x:36,z:64,d:34,a:.3},{width:844,height:390}]
 ]){
  const errors=[],page=await browser.newPage({offline:true,viewport})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },saved(time,camera))
  await page.goto(new URL('./Jugar.html?perfil='+profile,import.meta.url).href)
  const step=(ms,n=1)=>page.evaluate(([ms,n])=>{
   for(let i=0;i<n;i++)window.advanceTime(ms)
   return JSON.parse(window.render_game_to_text())
  },[ms,n])
  const shot=n=>page.screenshot({path:folder+'/'+name+'-'+n+'.jpg',quality:92})
  await page.click('#resume')
  let s=await step(100)
  assert.ok(s.entities.some(e=>e.type==='barracks'&&!e.team))
  await shot('antes')
  s=await step(500,42)
  assert.ok(s.weather.hail>.9)
  assert.match(await page.locator('#time').innerText(),/granizo/i)
  await shot('granizo')
  // El rayo cae a los 24 segundos de cargar la partida.
  const fall=2*Math.round(time/110)*55+26
  for(let i=0;i<80&&s.seconds<fall;i++)s=await step(50)
  await step(50)
  await shot('rayo')
  await step(500,30)
  await shot('charcos')
  if(name==='dia'){
   const home=(await step(0)).entities.find(e=>e.type==='barracks'&&!e.team)
   await page.mouse.click(home.screen.x,home.screen.y);await step(100)
   assert.match(await page.locator('#commands').innerText(),/Complejo militar/)
   await page.click('[data-key=gunner]')
   s=await step(100)
   assert.equal(s.entities.find(e=>e.id===home.id).queue[0].key,'gunner')
   await page.mouse.move(home.screen.x,home.screen.y);await page.mouse.wheel(0,-900)
   await step(100,12)
   await shot('complejo')
  }
  assert.deepEqual(errors,[])
  console.log(name,s.weather.kind,s.weather.hail)
  await page.close()
 }
}finally{await browser.close()}
