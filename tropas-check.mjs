import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/tropas',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const key=async k=>{await page.keyboard.press(k);await step(0)}
 const button=k=>page.click('[data-key="'+k+'"]')
 const own=async type=>(await state()).entities.filter(e=>!e.team&&e.type===type)
 const first=async type=>(await own(type))[0]
 const click=async(type,button='left')=>{
  const {screen}=await first(type)
  await page.mouse.click(screen.x,screen.y,{button})
 }
 const shot=name=>page.screenshot({path:'output/tropas/'+name+'.jpg',quality:88})
 await page.click('#start');await step(100)
 await shot('base')
 const bars=()=>page.locator('#bars div[data-entity]:not([hidden])').count()
 await key('l')
 const before=await bars()
 assert.ok(before>=8)
 await key('v');assert.equal(await bars(),0)
 await key('v')
 await key('l')
 assert.ok(before>await bars())
 await key('l')
 assert.equal(await bars(),before)
 for(let i=0;i<4;i++)await button('soldier')
 await click('factory');await button('truck')
 await step(24000)
 const ids=(await own('soldier')).map(s=>s.id)
 assert.equal(ids.length,4)
 await key('i');await shot('infanteria')
 await click('truck','right');await step(14000)
 await key('t');await shot('embarque')
 assert.equal((await first('truck')).cargo.length,4)
 const map=await page.locator('#mini').boundingBox()
 const go=(x,z,button)=>page.mouse.click(map.x+map.width*x/120,map.y+map.height*z/120,{button})
 await go(46,60,'right');await step(12000)
 assert.ok((await first('truck')).x>40)
 await go(46,60,'left');await step(0)
 await page.mouse.move(680,380);await page.mouse.wheel(0,-980)
 await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).camera.d<20)
 await step(0);await page.click('[data-act=unload]');await step(300)
 await shot('desembarque')
 assert.deepEqual((await state()).selected.sort(),ids.sort())
 assert.equal((await first('truck')).cargo.length,0)
 await page.reload();await page.click('#start');await step(100)
 await key('l')
 await key('b');await button('lab')
 // Prueba lugares hasta dar con terreno libre.
 for(const [x,y] of [[965,523],[1010,450],[900,560],[1050,400],[420,470],[700,560]]){
  if(!(await state()).build)break
  await page.mouse.click(x,y);await page.evaluate(()=>window.advanceTime(50))
 }
 assert.equal((await state()).build,null,'La obra encuentra lugar')
 for(let i=0;i<60&&(await first('lab')).progress<1;i++)await step(1000)
 await step(1000)
 await click('lab');await shot('lab')
 await button('advanced')
 assert.equal((await first('lab')).queue.length,0)
 await button('weapons');await step(21000)
 assert.equal((await first('tank')).damage,28.8)
 for(let i=0;i<12;i++){
  const team=(await state()).teams[0]
  if(team.crystal>=125&&team.metal>=220)break
  await step(5000)
 }
 await button('advanced')
 assert.equal((await first('lab')).queue[0]?.key,'advanced')
 await step(50000)
 assert.equal((await first('tank')).damage,33.6)
 await shot('mejoras')
 await go(94,28,'left');await step(0);await shot('rival')
 assert.ok(await bars()>1)
 assert.deepEqual(errors,[])
 console.log('Barras, transporte, desembarque y dos mejoras verificados offline')
}finally{await browser.close()}
