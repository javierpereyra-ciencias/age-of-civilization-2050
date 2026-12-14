import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const skip=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const key=k=>page.keyboard.press(k)
 const button=k=>page.click('[data-key="'+k+'"]',{timeout:3000})
 const click=async(e,button='left')=>page.mouse.click(e.screen.x,e.screen.y,{button})
 const own=async type=>(await state()).entities.filter(e=>e.type===type&&!e.team)
 await page.click('#start')
 const map=await page.locator('#mini').boundingBox()
 const mapAt=(e,button='left')=>page.mouse.click(map.x+map.width*e.x/120,map.y+map.height*e.z/120,{button})
 await button('worker');await button('worker')
 await skip(14000)
 const metal=(await state()).entities.find(e=>e.type==='metal')
 for(const w of (await own('worker')).slice(3)){
   await click(w);await mapAt(metal,'right')
 }
 for(const [name,x,y] of [['tower',851,531],['house',850,210],['wind',698,160]]){
   await key('b');await button(name);await mapAt({x:28,z:60});await skip(100);await page.mouse.click(x,y);if((await state()).build&&name==='tower')await page.mouse.click(937,586);assert.equal((await state()).build,null);await skip(18000)
   console.log(name,(await own(name)).length)
   await mapAt(metal,'right')
 }
 for(let i=0;i<16;i++){
   const s=await state()
   if(s.winner!==null)break
   const f=(await own('factory'))[0]
   if(!f)break
   await key('Space');await skip(200);await click((await own('factory'))[0])
   for(let n=0;n<Math.min(5-f.queue.length,Math.floor(s.teams[0].metal/105));n++)await button('tank')
   console.log(Math.floor(s.seconds),s.teams[0].pop,s.teams[0].cap,Math.floor(s.teams[0].metal),(await own('tank')).length)
   if((await own('tank')).length>=13)break
   await skip(16700)
 }
 for(let i=0;i<30;i++){
   const s=await state()
   if(s.winner!==null)break
   const h=s.entities.find(e=>e.type==='hq'&&e.team>0)
   await key('m');await skip(100);await mapAt(h,'right');await mapAt(h)
   console.log(h.team,h.hp,s.selected.length)
   await skip(5100)
   if(i===5)await page.screenshot({path:'output/battle.jpg'})
 }
 await page.screenshot({path:'output/victory.jpg'})
 assert.equal((await state()).winner,0)
 assert.deepEqual(errors,[])
 console.log('Victoria desde la interfaz')
}finally{await browser.close()}



