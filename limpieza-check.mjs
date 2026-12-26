import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame} from './sim.js'
await mkdir('output/limpieza',{recursive:true})

// Una zona radiactiva en campo abierto, al este de la capital, y dos ingenieros sobre el camino.
const g=createGame(1),e=g.entities.find(e=>!e.team&&e.type==='engineer')
for(const t of g.teams)t.wave=1e9
Object.assign(e,{x:50,z:82,path:[]})
g.entities.push({...e,id:5000,x:52,path:[],queue:[]})
const zone={x:49,z:70,r:9,start:g.time,until:g.time+90,warned:true}
g.zones.push(zone)
const save=JSON.stringify({game:g.save(),camera:{x:48,z:77,a:.1,d:26},groups:{}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
async function visit(name,options,touch){
 const context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },save)
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text())
 },ms)
 const shot=part=>page.screenshot({path:'output/limpieza/'+name+'-'+part+'.jpg',quality:90})
 const tap=(x,y)=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y)
 await (touch?page.tap('#resume'):page.click('#resume'))
 let s=await step(100)
 // El botón rápido elige un ingeniero y centra la cámara en él.
 await tap(...await page.locator('#quick [data-act=engineer]').boundingBox().then(b=>[b.x+b.width/2,b.y+b.height/2]))
 s=await step(50)
 assert.deepEqual(s.selected.length,1)
 await shot('seleccion')
 const mark=options.point
 if(touch)await page.touchscreen.tap(...mark)
 else await page.mouse.click(...mark,{button:'right'})
 await shot('orden')
 s=await step(50)
 const worker=s.entities.find(e=>e.id===s.selected[0])
 assert.equal(worker.task,'clean')
 assert.match(await page.locator('#toast').innerText(),/descontaminar/i)
 s=await step(7000)
 assert.match(await page.locator('.info').innerText(),/Limpiando · Faltan \d+ s/)
 assert.ok(await page.locator('.info .sub').isVisible(),'el tiempo restante se ve')
 await shot('trabajo')
 if(!touch){
  // Primer plano del chorro.
  await page.mouse.move(683,384)
  for(let i=0;i<6;i++)await page.mouse.wheel(0,-400)
  s=await step(50)
  await shot('chorro')
 }
 const left=()=>s.zones[0].until-s.seconds,before=left()
 s=await step(5000)
 assert.ok(before-left()>14,'triplica el ritmo: '+(before-left()))
 s=await step(20000)
 assert.equal(s.zones.length,0)
 assert.ok(s.entities.find(e=>e.id===worker.id).hp>0)
 await shot('limpia')
 assert.deepEqual(errors,[])
 console.log(name+': orden, avance y final de la limpieza verificados')
}
try{
 await Promise.all([
  visit('escritorio',{viewport:{width:1366,height:768},point:[683,250]},false),
  visit('vertical',{viewport:{width:390,height:844},hasTouch:true,isMobile:true,point:[190,310]},true)
 ])
}finally{await browser.close()}
