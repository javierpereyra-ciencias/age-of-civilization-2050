import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#start')
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const drag=async(button,x,y)=>{
  await page.mouse.move(640,360)
  await page.mouse.down({button})
  await page.mouse.move(x,y,{steps:6})
  await page.mouse.up({button})
 }
 await page.keyboard.press('m')
 const initial=await state()
 const check=async()=>{
  const s=await state()
  assert.deepEqual(s.selected,initial.selected)
  assert.ok(s.entities.filter(e=>s.selected.includes(e.id)).every(e=>e.task==='idle'))
  assert.ok(await page.locator('#box').isHidden())
  return s.camera
 }
 await drag('right',320,430)
 const pan=await check()
 assert.ok(pan.x>initial.camera.x+3&&pan.z<initial.camera.z)
 assert.equal(pan.a,initial.camera.a)
 await drag('middle',400,360)
 const rotated=await check()
 assert.ok(rotated.a>pan.a+1)
 await page.mouse.wheel(0,400)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d>40)
 await drag('right',360,360)
 const zoomed=await check()
 assert.ok(zoomed.z<pan.z-3)
 for(let i=0;i<5;i++)await drag('right',280,360)
 assert.equal((await check()).z,5)
 await page.mouse.click(800,440,{button:'right'})
 const moved=await state()
 assert.ok(moved.entities.filter(e=>moved.selected.includes(e.id)).every(e=>e.task==='move'))
 await page.keyboard.press('b')
 await page.click('[data-key=lab]')
 await drag('right',880,480)
 assert.equal((await state()).build,'lab')
 await page.mouse.click(800,440,{button:'right'})
 assert.equal((await state()).build,null)
 assert.deepEqual(errors,[])
 console.log('Cámara, límite, selección, giro, zoom, orden corta y construcción verificados')
}finally{await browser.close()}
