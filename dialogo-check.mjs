import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/dialogo',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  localStorage.setItem('austral-clima','0')
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#start')
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.ready,null,{timeout:6000})
 // Sin órdenes, la primera oleada alcanza la residencia. El helicóptero responde.
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  const s=JSON.parse(window.render_game_to_text())
  const home=s.entities.find(e=>e.team===0&&e.type==='barracks')
  return {hp:home.hp,max:home.maxHp,radio:s.audio.radio,toast:document.querySelector('#toast').textContent}
 },ms)
 const report=await step(135500)
 console.log(report)
 assert.ok(report.hp>0&&report.hp<report.max)
 assert.match(report.toast,/¡Defiendan, boludos! · Complejo militar bajo ataque/)
 assert.equal(report.radio.last,'defiendan')
 assert.equal(report.radio.queued,'strike')
 await page.screenshot({path:'output/dialogo/aviso.jpg',quality:90})
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.last==='strike',null,{timeout:4500})
 assert.equal((await step(0)).radio.queued,null)
 // Las dos primeras oleadas se repliegan: el segundo llamado llega con la incursión sobre la residencia.
 let second=await step(500)
 for(let i=0;i<400&&!/Fuego en el hoyo/.test(second.toast);i++)second=await step(500)
 assert.match(second.toast,/¡Fuego en el hoyo! · .+ bajo ataque/)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.last==='fuego',null,{timeout:6000})
 assert.deepEqual(errors,[])
 console.log('Central y piloto verificados en el primer ataque')
}finally{await browser.close()}
