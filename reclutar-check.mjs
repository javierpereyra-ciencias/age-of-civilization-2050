// Panel de personal de guerra: pedidos múltiples y faltantes visibles.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/reclutar',{recursive:true})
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
 const own=async type=>(await state()).entities.filter(e=>!e.team&&e.type===type)
 const need=k=>page.locator('.need[data-for='+k+']')
 const shot=name=>page.screenshot({path:'output/reclutar/'+name+'.jpg',quality:92})
 await page.click('#start');await step(100)
 await page.keyboard.press('r');await step(50)
 assert.equal((await state()).war,true)
 assert.equal(await page.locator('#commands [data-key]').count(),6)
 assert.equal(await need('tank').getAttribute('data-state'),'yes')
 assert.equal(await need('heli').getAttribute('data-state'),'no')
 assert.match(await need('heli').innerText(),/laboratorio|Automatización|Aeronáutica/)
 await page.hover('[data-key=heli]')
 assert.match(await page.locator('#tip').innerText(),/Te falta[\s\S]*Construí un laboratorio/)
 await shot('faltantes')

 // De a tres: alcanza justo para tres blindados y el resto queda marcado en rojo.
 await page.click('[data-act=batch]')
 assert.equal((await state()).batch,3)
 await page.click('[data-key=tank]');await step(50)
 assert.equal((await own('factory'))[0].queue.length,3)
 assert.match(await need('tank').innerText(),/metal/)
 assert.match(await page.locator('#toast').innerText(),/3 × Blindado/)
 await page.click('[data-key=gunner]');await step(50)
 assert.match(await page.locator('#toast').innerText(),/Artillero.*Faltan \d+ de metal/)
 await shot('pedido')

 // Al juntar metal el mismo panel habilita el pedido, sin volver a abrirlo.
 for(let i=0;i<40&&(await need('gunner').getAttribute('data-state'))!=='yes';i++)await step(1000)
 await page.click('[data-key=gunner]')
 for(let i=0;i<60&&(!(await own('gunner')).length||(await own('tank')).length<5);i++)await step(1000)
 assert.equal((await own('tank')).length,5)
 const [gunner]=await own('gunner')
 assert.ok(gunner)
 await page.keyboard.press('Escape');assert.equal((await state()).war,false)
 await page.keyboard.press('m')
 assert.ok((await state()).selected.includes(gunner.id))
 const map=await page.locator('#mini').boundingBox()
 await page.mouse.click(map.x+map.width*gunner.x/120,map.y+map.height*gunner.z/120)
 await page.mouse.move(640,330);await page.mouse.wheel(0,-1200)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<17)
 await step(200);await shot('artillero')
 assert.deepEqual(errors,[])
 console.log('Reclutamiento múltiple, faltantes y artillero verificados')
}finally{await browser.close()}
