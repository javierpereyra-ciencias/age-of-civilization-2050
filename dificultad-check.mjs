import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/dificultad',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 page.setDefaultTimeout(8000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text())
 },ms)
 const button=page.locator('#level')
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 assert.equal(await button.innerText(),'Dificultad · Normal')
 await button.click()
 assert.equal(await button.innerText(),'Dificultad · Difícil')
 await page.reload()
 assert.equal(await button.innerText(),'Dificultad · Difícil','Recuerda la elección')
 await page.click('#start')
 assert.equal((await step(40000)).level,'dificil')
 await page.keyboard.press('p')
 assert.match(await page.locator('#overlay').innerText(),/Difícil/)
 await page.reload()
 await button.click()
 assert.equal(await button.innerText(),'Dificultad · Tranquila')
 // Con partida guardada la portada tiene cuatro botones: el caso más apretado.
 for(const [name,width,height] of [['escritorio',1280,720],['vertical',390,844],['horizontal',740,360],['chico',360,640]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(1300)
  await page.screenshot({path:'output/dificultad/'+name+'.jpg'})
  const boxes=await page.locator('#intro button:visible, #intro h1').evaluateAll(list=>list.map(e=>{
   const {left,right,top,bottom}=e.getBoundingClientRect()
   return {id:e.id||e.dataset.map||e.dataset.act||'título',left,right,top,bottom}
  }))
  for(const [i,a] of boxes.entries()){
   assert.ok(a.left>=0&&a.top>=0&&a.right<=width+.5&&a.bottom<=height+.5,name+': '+a.id+' fuera de pantalla')
   for(const b of boxes.slice(i+1))assert.ok(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,name+': '+a.id+' tapa a '+b.id)
  }
 }
 await page.click('#resume')
 assert.equal((await step(0)).level,'dificil','La guardada conserva la suya')
 assert.deepEqual(errors,[])
 console.log('Dificultad verificada en Chrome')
}finally{await browser.close()}
