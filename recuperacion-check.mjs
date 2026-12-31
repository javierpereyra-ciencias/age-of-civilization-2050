import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'

// El proyectil ya está en vuelo. La capital cae en un segundo, con ingeniero y energía.
function nearDefeat(campaign){
 const g=createGame(0)
 if(campaign)g.startMission()
 const hq=g.entities.find(e=>!e.team&&e.type==='hq')
 hq.hp=1
 g.shells.push({x:hq.x+14,z:hq.z,tx:hq.x,tz:hq.z,at:1,power:defs.gunner.hit,team:1,from:999,target:hq.id})
 return JSON.stringify({game:g.save(),camera:{x:hq.x,z:hq.z,a:.1,d:46},groups:{}})
}

await mkdir('output/dialogo',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 for(const campaign of [false,true]){
  const page=await browser.newPage({offline:true,viewport:campaign?{width:390,height:844}:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },nearDefeat(campaign))
  await page.goto(new URL('./Jugar.html',import.meta.url).href)
  await page.click('#resume')
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.ready,null,{timeout:10000})
  const step=ms=>page.evaluate(ms=>{
   window.advanceTime(ms)
   return JSON.parse(window.render_game_to_text())
  },ms)
  const before=await step(900)
  assert.equal(before.winner,null)
  const base=page.locator('#quick [data-act=home]')
  assert.equal(await base.getAttribute('data-health'),'1')
  await base.click()
  assert.equal(!!before.mission,campaign)
  assert.ok(before.entities.some(e=>!e.team&&e.type==='engineer'))
  assert.ok(before.teams[0].sources>0)
  const fallen=await step(200)
  assert.equal(fallen.winner,-1)
  assert.ok(fallen.ending)
  assert.equal(fallen.mode,'play')
  await page.keyboard.press('p')
  assert.equal((await step(0)).mode,'play')
  assert.ok(fallen.entities.some(e=>!e.team&&e.type==='engineer'))
  assert.ok(!fallen.entities.some(e=>!e.team&&e.type==='hq'))
  assert.equal(await page.evaluate(()=>localStorage.getItem('austral-partida-valle')),null)
  assert.equal((await step(2000)).seconds,fallen.seconds)
  const end=await step(4000)
  assert.equal(end.mode,'end')
  assert.equal(end.seconds,fallen.seconds)
  assert.equal(end.audio.radio.last,'loss')
  assert.match(end.lossReason,/centro cívico|capital/i)
  assert.match(await page.locator('article').innerText(),/Derrota/i)
  assert.equal(await page.locator('[data-act=rebuild],[data-act=recover],[data-act=next]').count(),0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('austral-campana-1')),null)
  await page.screenshot({path:'output/dialogo/derrota-'+(campaign?'campana':'libre')+'.jpg'})
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('Derrota inmediata, animación y cierre de partida en libre y campaña verificados en Chrome')
}finally{await browser.close()}
