import {chromium} from 'playwright'
import {createGame} from './sim.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/hack',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const g=createGame()
 g.teams[0].tech.push('auto','flight')
 g.entities.find(e=>!e.team&&e.type==='barracks').type='lab'
 const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(game=>{
  localStorage.setItem('austral-partida-'+game.map,JSON.stringify({game,camera:{x:94,z:60,a:0,d:49}}))
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },g.save())
 page.setDefaultTimeout(10000)
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#resume')
 const advance=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 const op=action=>page.click('[data-team="1"][data-op="'+action+'"]')
 await page.keyboard.press('o')
 await op('hack')
 assert.match(await page.locator('[role=status]').last().innerText(),/Reconocé/)
 await op('satellite')
 await page.click('[data-back]')
 await advance(8300)
 await page.keyboard.press('o')
 await op('hack')
 const status=await page.locator('[data-hack-status]').innerText()
 console.log(status)
 assert.match(status,/Carmín → Índigo.*45 s/)
 await page.screenshot({path:'output/hack/panel.jpg'})
 await page.click('[data-back]')
 const s=await advance(8100)
 const h=s.teams[0].spy.hack
 assert.equal(h.team,1)
 for(const id of h.ids){
  const u=s.entities.find(e=>e.id===id)
  assert.ok(s.entities.some(e=>e.id===u.target&&e.team===2&&e.type==='hq'))
 }
 await page.screenshot({path:'output/hack/avance.jpg'})
 assert.equal((await advance(38000)).teams[0].spy.hack,null)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
