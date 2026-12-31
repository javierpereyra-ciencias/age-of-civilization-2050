import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame} from './sim.js'

const dir='output/fase5'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1200,height:720}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  window.Audio=class extends Audio{
   constructor(src){super(src);window.introAudio=this}
  }
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 const step=ms=>page.evaluate(ms=>{advanceTime(ms);return JSON.parse(render_game_to_text())},ms)
 const click=k=>page.click(k,{timeout:15000})
 const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:85})
 const key=k=>page.keyboard.press(k)
 const op=(k,i)=>click('[data-op='+k+'][data-team="'+i+'"]')
 await page.goto(new URL('Jugar.html',import.meta.url).href)
 await click('[data-act=campaign]')
 assert.equal(await page.locator('[data-mission]').count(),1)
 await shot('campana')
 await click('[data-mission=valle]')
 assert.equal((await step(200)).mission.id,'valle')
 const silentIntro=()=>page.evaluate(()=>introAudio.paused&&introAudio.volume===0)
 assert.ok(await silentIntro())
 await key('o')
 await op('trade',1)
 await op('truce',2)
 await shot('operaciones')
 await page.setViewportSize({width:360,height:740})
 await shot('movil')
 assert.equal(await page.evaluate(()=>{const p=document.querySelector('article');return p.scrollWidth<=p.clientWidth}),true)
 await key('Escape')
 const state=await step(300)
 assert.ok(await silentIntro())
 assert.ok(state.teams[2].truceUntil>59&&state.teams[1].nextTrade>44)
 console.log('Diplomacia y panel móvil OK')
 await page.setViewportSize({width:1200,height:720})
 const g=createGame()
 g.startMission()
 g.teams[0].tech.push('auto','flight','grid','shield')
 const find=(team,type)=>g.entities.find(e=>e.team===team&&e.type===type)
 find(0,'barracks').type='lab'
 find(1,'barracks').type='tower'
 for(let i=0;i<4;i++)g.entities.push({...structuredClone(find(0,'solar')),id:900+i,x:15+i*5,z:43})
 const load=async()=>{
  await page.reload()
  await page.evaluate(data=>localStorage.setItem('austral-partida-valle',JSON.stringify(data)),{game:g.save()})
  await page.reload()
  await click('#resume')
  await step(100)
 }
 await load()
 assert.equal((await step(100)).city.level,3)
 await shot('metropolis')
 await click('[data-act=operations]')
 await op('satellite',1)
 await key('Escape')
 assert.ok((await step(8500)).teams[0].spy.reports[1])
 await key('o')
 await op('jam',1)
 await shot('informe')
 await key('Escape')
 assert.ok((await step(100)).teams[0].spy.jam[1]>20)
 console.log('Reconocimiento e interferencia OK')
 Object.assign(g.stats.totals[0],{metal:1400,crystal:420})
 await load()
 assert.equal((await step(200)).winner,0)
 await shot('victoria')
 await Promise.all([page.waitForEvent('load'),click('[data-act=next]')])
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).mission?.id==='cordillera')
 await step(200)
 await click('[data-act=pass]')
 assert.ok(await silentIntro())
 assert.equal((await step(200)).camera.z,80)
 await shot('paso')
 assert.deepEqual(errors,[])
 console.log('Campaña, victoria y cambio de mapa OK')
}finally{await browser.close()}
