import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/fuego',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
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
 for(const [kind,x,z] of [['heli',80,28],['tank',82,30]]){
  await page.click('#start');await step(0)
  const s=await state(),unit=s.entities.find(e=>!e.team&&e.type===kind)
  const map=await page.locator('#mini').boundingBox()
  const go=(a,b,button)=>page.mouse.click(map.x+map.width*a/120,map.y+map.height*b/120,{button})
  await page.mouse.click(unit.screen.x,unit.screen.y)
  assert.deepEqual((await state()).selected,[unit.id])
  await go(94,28,'right');await go(x,z,'left')
  await page.mouse.move(670,390);await page.mouse.wheel(0,-930)
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<18)
  // El instante de la caída depende de dónde forma el rival. Se espera el estado, no una hora fija.
  const until=limit=>page.evaluate(([id,limit])=>{
   for(let i=0;i<600;i++){
    const e=JSON.parse(window.render_game_to_text()).entities.find(e=>e.id===id)
    if(!e||e.hp/e.maxHp<limit)return true
    window.advanceTime(100)
   }
   return false
  },[unit.id,limit])
  assert.ok(await until(.4),'La unidad recibe daño')
  await shot(kind+'-antes')
  assert.ok(await until(0),'La unidad cae')
  await step(150)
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
  // Con el fuego apagado el casco sigue humeando unos segundos más.
  assert.equal((await state()).wrecks.length,1)
  await shot(kind+'-casco')
  await step(7700)
  assert.equal((await state()).wrecks.length,0)
  await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).audio.sources.includes('fire'))
  await shot(kind+'-final')
  console.log(kind,'verificado')
  await page.reload()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
