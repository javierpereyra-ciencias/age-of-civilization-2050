// Ataque con dos clics izquierdos: una unidad propia y después un rival.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/ataque',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 // Solo avanza el reloj de prueba, para que el rival no se mueva entre la lectura y el clic.
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const find=async id=>(await state()).entities.find(e=>e.id===id)
 const click=e=>page.mouse.click(e.screen.x,e.screen.y)
 await page.click('#start');await step(100)
 const map=await page.locator('#mini').boundingBox()
 const look=async(x,z)=>{await page.mouse.click(map.x+map.width*x/120,map.y+map.height*z/120);await step(100)}
 const start=await state()
 const tank=start.entities.find(e=>!e.team&&e.type==='tank')
 const worker=start.entities.find(e=>!e.team&&e.type==='worker')
 const enemy=start.entities.find(e=>e.team===1&&e.type==='tank')
 const hq=start.entities.find(e=>e.team===1&&e.type==='hq')

 // Sin tropas armadas en la selección, el clic consulta los datos del rival.
 await look(worker.x,worker.z);await click(await find(worker.id))
 assert.deepEqual((await state()).selected,[worker.id])
 await look(hq.x,hq.z);await click(await find(hq.id))
 assert.deepEqual((await state()).selected,[hq.id])
 await page.keyboard.press('Escape')

 await look(tank.x,tank.z);await click(await find(tank.id))
 assert.deepEqual((await state()).selected,[tank.id])
 await look(enemy.x,enemy.z);await click(await find(enemy.id))
 let own=await find(tank.id)
 assert.equal(own.task,'attack')
 assert.equal(own.target,enemy.id)
 assert.deepEqual((await state()).selected,[tank.id],'La unidad sigue seleccionada')

 let hurtEnemy=false,hurtOwn=false
 for(let i=0;i<120&&!(hurtEnemy&&hurtOwn);i++){
  await step(500)
  own=await find(tank.id)
  const rival=await find(enemy.id)
  hurtEnemy||=!rival||rival.hp<rival.maxHp
  hurtOwn||=!own||own.hp<own.maxHp
  if(!own||!rival)break
 }
 await page.screenshot({path:'output/ataque/combate.jpg',quality:88})
 assert.ok(hurtEnemy,'El rival recibe daño')
 assert.ok(hurtOwn,'El rival responde')
 assert.deepEqual(errors,[])
 console.log('Ataque con clic izquierdo, daño mutuo y consulta de rivales verificados')
}finally{await browser.close()}
