import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/pampa',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('[data-map=pampa]')
 await page.waitForSelector('[data-map=pampa][aria-pressed=true]')
 await page.screenshot({path:'output/pampa/menu.jpg'})
 await page.click('#start')
 assert.equal((await state()).map.size,180)
 await page.click('[data-act=army]')
 for(const z of [18,54,90,126,162,null]){
  await page.keyboard.press('j')
  assert.equal((await state()).map.viaZ,z)
 }
 const mini=page.locator('#mini')
 await mini.click()
 await page.mouse.move(650,340)
 await page.mouse.wheel(0,2350)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d===99)
 await page.evaluate(()=>window.advanceTime(31000))
 await page.screenshot({path:'output/pampa/rio.jpg',quality:93})
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('austral-partida-pampa')).game.map),'pampa')
 await page.evaluate(()=>window.advanceTime(128000))
 const before=await state()
 console.log('Ofensiva',before.teams[1].lastPlan)
 assert.ok(before.teams[1].lastPlan)
 await page.reload()
 await page.click('#resume')
 const after=await state()
 assert.equal(after.map.id,'pampa')
 assert.deepEqual(after.teams[1].lastPlan,before.teams[1].lastPlan)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
