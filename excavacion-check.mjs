// Minero que excava, y próximos pasos visibles para drones, helicópteros, central y silo.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/excavacion',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [name,viewport] of [['escritorio',{width:1366,height:768}],['celular',{width:844,height:390}]]){
  const page=await browser.newPage({viewport,offline:true}),errors=[]
  page.setDefaultTimeout(7000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  })
  await page.goto(new URL('./Jugar.html',import.meta.url).href)
  const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
  const shot=n=>page.screenshot({path:'output/excavacion/'+name+'-'+n+'.jpg',quality:92})
  const need=k=>page.locator('#commands [data-for="'+k+'"]').innerText()
  await page.click('#start')
  await step(100)
  await page.keyboard.press('b');await step(100)
  assert.match(await need('nuclear'),/Falta laboratorio/)
  assert.equal(await need('barracks'),'Forma tropas')
  assert.equal(await page.locator('#commands [data-key]').first().getAttribute('data-key'),'nuclear')
  assert.match(await need('silo'),/Sin central[^]*Falta laboratorio/)
  await shot('arquitecto')
  await page.click('[data-key=silo]');await step(100)
  assert.match(await page.locator('#toast').innerText(),/laboratorio.*Armamento I/)
  await page.keyboard.press('Escape');await page.keyboard.press('r');await step(100)
  assert.match(await need('heli'),/Falta laboratorio/)
  assert.match(await need('drone'),/Falta laboratorio/)
  await shot('reclutar')
  await page.keyboard.press('Escape')
  await page.keyboard.press('n')
  let s=await step(100)
  const id=s.selected[0],find=()=>s.entities.find(e=>e.id===id)
  assert.equal(find().type,'worker')
  // Llevar la cámara con el minimapa y marcar el terreno con un clic común.
  const mini=await page.locator('#mini').boundingBox()
  await page.mouse.click(mini.x+mini.width*46/120,mini.y+mini.height*63/120)
  await step(300)
  await page.mouse.click(viewport.width/2,viewport.height*.42)
  for(let i=0;i<60&&!(find().dug>5);i++)s=await step(500)
  assert.ok(find().dug>5,'excava donde se lo mandó')
  assert.match(await page.locator('#commands').innerText(),/excavando/i)
  await shot('excavando')
  for(let i=0;i<30&&!s.entities.some(e=>e.foundBy===0);i++)s=await step(500)
  const ore=s.entities.find(e=>e.foundBy===0)
  assert.equal(find().target,ore.id)
  s=await step(4000)
  assert.ok(s.entities.find(e=>e.id===ore.id).amount<600)
  await shot('extrayendo')
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('Excavación del minero y requisitos visibles verificados')
}finally{await browser.close()}
