import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/rivales',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.addInitScript(()=>{
  Element.prototype.requestFullscreen=async()=>{}
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text())
 },ms)
 const shot=name=>page.screenshot({path:'output/rivales/'+name+'.jpg',quality:90})
 const profiles=s=>s.teams.slice(1).map(t=>t.personality)
 const select=page.locator('.rival-setting select')
 await page.goto(new URL('Jugar.html',import.meta.url).href)
 await page.click('#rivals')
 assert.equal(await select.count(),2)
 assert.equal(await select.first().locator('option').count(),6)
 await select.first().selectOption('tecnologica')
 await select.last().selectOption('oportunista')
 await shot('perfiles')
 await page.click('article [data-act=close]')
 await page.reload()
 await page.setViewportSize({width:360,height:640})
 await page.tap('#rivals')
 assert.equal(await select.first().inputValue(),'tecnologica')
 await shot('movil')
 await page.tap('article [data-act=close]')
 await page.tap('#start')
 const original=await step(115000)
 assert.deepEqual(profiles(original),['tecnologica','oportunista'])
 assert.ok(original.teams[1].intel.sources.length)
 await page.keyboard.press('p')
 assert.match(await page.locator('article').innerText(),/Tecnológica/)
 await shot('pausa')
 await page.reload()
 await page.tap('#rivals')
 for(const el of await select.all())await el.selectOption('auto')
 await page.tap('article [data-act=close]')
 await page.tap('#resume')
 const restored=await step(0)
 assert.deepEqual(profiles(restored),profiles(original))
 assert.deepEqual(restored.teams[1].intel,original.teams[1].intel)
 let prev
 for(let i=0;i<2;i++){
  await page.reload()
  await page.tap('#start')
  const ids=profiles(await step(100))
  assert.ok(ids.every(Boolean)&&ids[0]!==ids[1])
  assert.notDeepEqual(ids,prev)
  prev=ids
 }
 assert.deepEqual(errors,[])
 console.log('Rivales verificados en Chrome sin red. Selección, rotación, reconocimiento, pausa y guardado correctos.')
}finally{await browser.close()}
