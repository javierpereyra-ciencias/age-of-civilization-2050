import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/fuego',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const shot=name=>page.screenshot({path:'output/fuego/'+name+'.jpg',quality:94})
 for(const [kind,seconds,x,z] of [['heli',16.2,80,28],['tank',25.7,82,30],['truck',16.45,90,25]]){
  await page.click('#start');await step(0)
  if(kind==='truck'){
   const factory=(await state()).entities.find(e=>!e.team&&e.type==='factory')
   await page.mouse.click(factory.screen.x,factory.screen.y)
   await page.click('[data-key=truck]')
   await step(10000)
  }
  const s=await state(),unit=s.entities.find(e=>!e.team&&e.type===kind)
  const map=await page.locator('#mini').boundingBox()
  const go=(a,b,button)=>page.mouse.click(map.x+map.width*a/120,map.y+map.height*b/120,{button})
  await page.mouse.click(unit.screen.x,unit.screen.y)
  assert.deepEqual((await state()).selected,[unit.id])
  await go(94,28,'right');await go(x,z,'left')
  await page.mouse.move(670,390);await page.mouse.wheel(0,-930)
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<18)
  if(kind==='truck'){
   // Ver la calle desde el lado opuesto para que la capital no tape el camión.
   await page.keyboard.down('q');await step(1963);await page.keyboard.up('q')
  }
  await step(seconds*1000-400-(kind==='truck'?1963:0))
  await shot(kind+'-antes')
  await step(550)
  const destroyed=await state()
  assert.ok(!destroyed.entities.some(e=>e.id===unit.id))
  assert.ok(destroyed.wrecks.some(e=>e.id===unit.id&&e.kind===kind))
  await shot(kind+'-explosion')
  await step(1700)
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.sources.includes('fire'))
  await shot(kind+'-fuego')
  await page.keyboard.press('p')
  const paused=await state()
  assert.ok(!paused.audio.sources.includes('fire'))
  await step(4000)
  assert.deepEqual((await state()).wrecks,paused.wrecks)
  await page.keyboard.press('p')
  await step(4100)
  await shot(kind+'-humo')
  await step(1400)
  assert.equal((await state()).wrecks.length,0)
  await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).audio.sources.includes('fire'))
  await shot(kind+'-final')
  console.log(kind,'verificado')
  await page.reload()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
