import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/cordillera',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const shot=name=>page.screenshot({path:'output/cordillera/'+name+'.jpg',quality:90})
 const change=async id=>{
  await page.click('[data-map='+id+']')
  await page.waitForSelector('[data-map='+id+'][aria-pressed=true]')
  assert.equal((await state()).map.id,id)
 }
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 assert.equal((await state()).map.size,120)
 await change('cordillera')
 await page.waitForTimeout(1300)
 await shot('intro')
 for(const [width,height] of [[375,667],[667,320],[1366,768]]){
  await page.setViewportSize({width,height})
  const b=await page.locator('footer').boundingBox()
  assert.ok(b.y+b.height<=height+1&&b.x+b.width<=width+1)
 }
 await page.click('#start')
 await page.keyboard.press('m')
 const box=await page.locator('#mini').boundingBox()
 const map=(x,z,button)=>page.mouse.click(box.x+box.width*x/160,box.y+box.height*z/160,{button})
 for(const z of [24,80,136,null]){
  if(z===24)await page.click('[data-act=route]')
  else await page.keyboard.press('j')
  await map(140,135,'right')
  const s=await state()
  assert.equal(s.map.viaZ,z)
  const tank=s.entities.find(e=>e.team===0&&e.type==='tank')
  assert.equal(tank.task,'move')
  assert.equal(tank.via?.z??null,z)
  if(z===136){
   await map(140,135,'left')
   const {camera}=await state()
   assert.ok(Math.hypot(camera.x-140,camera.z-135)<2)
   await map(80,136,'left')
   await page.mouse.wheel(0,1500)
   await page.evaluate(()=>window.advanceTime(100))
   await shot('sur')
  }
 }
 await page.reload()
 await change('valle')
 assert.equal((await state()).map.size,120)
 assert.deepEqual(errors,[])
 console.log('Selector, rutas, cámara y minimapa verificados sin conexión')
}finally{await browser.close()}
