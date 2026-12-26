// Arquitecto, ingeniero, minero y clima, con teclado, mouse y panel.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/defensa',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const key=async k=>{await page.keyboard.press(k);await step(0)}


 const shot=name=>page.screenshot({path:'output/defensa/'+name+'.jpg',quality:90})
 const own=async type=>(await state()).entities.filter(e=>!e.team&&e.type===type)
 await page.click('#start');await step(100)
 await key('g')
 await page.click('[data-key=tower]')
 await page.mouse.move(365,360);await step(0)
 assert.equal((await state()).defenseRange,13)
 await key('Escape')
 await page.click('[data-key=turret]')
 await page.mouse.move(365,360);await step(0)
 assert.equal((await state()).defenseRange,8)
 await shot('colocar')
 await page.mouse.click(365,360);await step(21000)
 const [t]=await own('turret')
 assert.equal(t.progress,1)
 const map=await page.locator('#mini').boundingBox()
 await page.mouse.click(map.x+map.width*t.x/120,map.y+map.height*t.z/120)
 await step(0)
 const {screen}=(await own('turret'))[0]
 await page.mouse.click(screen.x,screen.y);await step(0)
 assert.equal((await state()).defenseRange,8)
 await shot('alcance')
 await page.mouse.move(600,340);await page.mouse.wheel(0,-1100)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<18)
 await step(100);await shot('torreta')
 assert.deepEqual(errors,[])
 console.log('Torre y torreta con alcance, colocación y selección verificadas')
}finally{await browser.close()}
