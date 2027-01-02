// Arquitecto, ingeniero, minero y clima, con teclado, mouse y panel.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/oficios',{recursive:true})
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
 const info=()=>page.locator('#commands .info').innerText()
 const options=()=>page.locator('#commands [data-key]').evaluateAll(b=>b.map(x=>x.dataset.key))
 const shot=name=>page.screenshot({path:'output/oficios/'+name+'.jpg',quality:90})
 const own=async type=>(await state()).entities.filter(e=>!e.team&&e.type===type)
 await page.click('#start');await step(100)
 assert.deepEqual(await options(),['worker','architect','engineer','geologist','soldier','gunner','cluster'])
 await shot('centro')

 await key('n');assert.match(await info(),/Minero/);assert.deepEqual(await options(),[])
 await key('g');assert.match(await info(),/Ingeniero/);assert.deepEqual(await options(),['tower','turret','mine','siren'])
 await key('b');assert.match(await info(),/Arquitecto/)
 assert.ok((await options()).includes('barracks')&&!(await options()).includes('tower'))

 // Obra a martillazos, vista de cerca.
 await page.click('[data-key=barracks]')
 await page.mouse.click(965,523);await step(4300)
 const [architect]=await own('architect')
 assert.equal(architect.task,'build')
 await key('b')
 await page.mouse.move(640,330);await page.mouse.wheel(0,-1200)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<18)
 await step(550);await shot('arquitecto')
 await page.mouse.move(640,330);await page.mouse.wheel(0,900);await step(100)

 // El ingeniero acompaña al pedido de la fábrica.
 const [factory]=await own('factory')
 const map=await page.locator('#mini').boundingBox()
 await page.mouse.click(map.x+map.width*factory.x/120,map.y+map.height*factory.z/120);await step(50)
 const at=(await own('factory'))[0].screen
 await key('Escape')
 await page.mouse.click(at.x,at.y);await page.click('[data-key=tank]');await step(2500)
 assert.equal((await own('engineer'))[0].task,'assemble')
 await key('g');await page.mouse.move(640,330);await page.mouse.wheel(0,-900)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<18)
 await step(450);await shot('ingeniero')
 await page.mouse.wheel(0,900)
 await step(12000)
 assert.equal((await own('tank')).length,3)

 // Recorre el pronóstico hasta ver temporal, sin depender de una hora fija.
 const seen=new Set()
 for(let i=0;i<60&&(await state()).winner===null;i++){
  const {weather}=await state()
  if(!seen.has(weather.kind)&&(weather.rain>.5||weather.kind==='viento'||weather.kind==='nublado'&&weather.cloud>.55)){
   seen.add(weather.kind);await key(' ');await step(600);await shot('clima-'+weather.kind)
  }
  if(weather.rain>.5)assert.ok((await state()).audio.environment.rain>.4)
  await step(5000)
 }
 assert.ok(seen.has('lluvia')||seen.has('tormenta'),'Llueve durante la partida')
 assert.match(await page.locator('#time').innerText(),/·/i)
 assert.deepEqual(errors,[])
 console.log('Oficios, taller y clima verificados:',[...seen].join(', '))
}finally{await browser.close()}
