import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/geologia',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const map of ['valle','cordillera','delta']){
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  })
  await page.goto(new URL('./Jugar.html#'+map,import.meta.url).href)
  const step=ms=>page.evaluate(ms=>{
   window.advanceTime(ms)
   return JSON.parse(window.render_game_to_text())
  },ms)
  await page.click('#start')
  await step(0)
  await page.click('[data-key="geologist"]')
  const state=await step(18000)
  const geo=state.entities.find(e=>e.type==='geologist')
  console.log(map,state.map.id,geo?.dug,geo?.screen)
  assert.ok(geo.dug>0)
  await page.mouse.click(geo.screen.x,geo.screen.y)
  await step(0)
  await page.screenshot({path:'output/geologia/'+map+'.jpg',quality:94})
  assert.match(await page.locator('#commands').innerText(),/excavando/i)
  const after=await step(12000)
  assert.ok(after.entities.some(e=>e.foundBy===0&&e.amount===600))
  assert.match(await page.locator('#commands').innerText(),/nueva búsqueda|buscando|excavar|explorando|excavando/i)
  if(map==='valle'){
   // Sigue abriendo minas hasta el tope y después ayuda a los mineros.
   let s=after
   for(let i=0;i<24&&!(s.entities.find(e=>e.id===geo.id).task==='study'&&/Estudiando/.test(await page.locator('#commands').innerText()));i++)s=await step(6000)
   assert.equal(s.entities.filter(e=>e.foundBy===0).length,6)
   assert.match(await page.locator('#commands').innerText(),/Estudiando · Extracción \+25 %/)
   await page.screenshot({path:'output/geologia/estudio.jpg',quality:94})
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
