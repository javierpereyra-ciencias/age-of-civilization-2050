import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const shot=async name=>{await page.waitForTimeout(300);await page.screenshot({path:'output/'+name+'.jpg',quality:89})}
 const skip=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const key=k=>page.keyboard.press(k)
 const button=k=>page.click('[data-key="'+k+'"]',{timeout:4500})
 const entity=async(type,team=0)=>(await state()).entities.find(e=>e.type===type&&e.team===team)
 const click=async(type,opts={})=>{const {x,y}=(await entity(type)).screen;await page.mouse.click(x,y,opts)}
 await skip(9000);await page.waitForTimeout(1300);await shot('intro')
 await page.click('#start')
 await shot('game')
 const audio=async()=> (await state()).audio
 assert.equal((await audio()).context,'running')
 assert.ok((await audio()).loops>0)
 assert.ok((await audio()).wind && (await audio()).sources.includes('factory'))
 assert.ok((await audio()).environment.urban>0)
 await page.click('[data-act=sound]')
 assert.ok((await audio()).muted && (await audio()).loops===0 && !(await audio()).wind)
 await page.click('[data-act=sound]')
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.loops>0)
 await key('p')
 assert.ok((await audio()).paused && (await audio()).loops===0)
 await key('p')
 assert.equal((await audio()).paused,false)
 await button('worker');await skip(6500)
 assert.equal((await state()).teams[0].pop,9)
 await key('b');await shot('worker')
 await button('lab');await page.mouse.move(965,523);await shot('ghost')
 // Prueba lugares hasta dar con terreno libre.
 for(const [x,y] of [[965,523],[1010,450],[900,560],[1050,400],[420,470],[700,560]]){
  if(!(await state()).build)break
  await page.mouse.click(x,y);await page.evaluate(()=>window.advanceTime(50))
 }
 assert.equal((await state()).build,null,'La obra encuentra lugar')
 for(let i=0;i<60&&(await entity('lab')).progress<1;i++)await skip(1000)
 await skip(1000)
 assert.equal((await entity('lab')).progress,1)
 await click('lab');await shot('lab')
 await button('auto');await skip(19000)
 assert.ok((await state()).teams[0].tech.includes('auto'))
 await key('Space');await skip(150);await click('factory');await button('drone')
 const waitForSource=kind=>page.waitForFunction(k=>JSON.parse(window.render_game_to_text()).audio.sources.includes(k),kind,{timeout:4500})
 await waitForSource('press')
 await skip(10000)
 await waitForSource('factory')
 assert.ok(await entity('drone'))
 await key('p');await page.click('[data-act=quality]');const t=(await state()).seconds;await skip(5000);assert.equal((await state()).seconds,t);await key('p')
 await key('h');await shot('help');await key('Escape')
 await page.mouse.move(400,270);await page.mouse.down();await page.mouse.move(810,570,{steps:3});await page.mouse.up()
 assert.ok((await state()).selected.length>1)
 await key('m');await key('Control+1');await key('Space');await key('1')
 assert.equal((await state()).selected.length,4)
 const map=await page.locator('#mini').boundingBox()
 const moveMap=(x,z,button='left')=>page.mouse.click(map.x+map.width*x/120,map.y+map.height*z/120,{button})
 await moveMap(7,6)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.environment.relief>.6,null,{timeout:4500})
 await moveMap(72,60,'right');await moveMap(60,60)
 await waitForSource('river')
 await skip(8100);await shot('bridge')
 assert.ok((await entity('tank')).x>42)
 await page.keyboard.down('q');await skip(400);await page.keyboard.up('q')
 await page.mouse.move(680,380);await page.mouse.wheel(0,400);await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d>39);await skip(1000)
 assert.ok((await state()).camera.d>39&&(await state()).camera.a<.55)
 await moveMap(94,28,'right');await moveMap(94,28);await skip(8500);await shot('attack')
 await skip(40000);await key('Space');await shot('night')
 await skip(600000)
 if((await state()).mode==='recovery'){await page.click('[data-act=close]');await skip(600000)}
 await shot('end')
 assert.equal((await state()).winner,-1)
 await page.click('[data-act=restart]');await page.waitForSelector('#start')
 assert.equal((await state()).mode,'intro')
 assert.deepEqual(errors,[])
 console.log('Prueba completa sin errores ni solicitudes externas')
}finally{await browser.close()}




