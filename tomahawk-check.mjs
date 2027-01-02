// Lanzador Tomahawk en el juego: pedido, despliegue, vuelo e impacto en tierra y en el aire.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'
await mkdir('output/tomahawk',{recursive:true})
function prepared(air,zoom){
 const g=createGame(1),t=g.teams[0],own=(type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
 Object.assign(t,{metal:5000,crystal:5000})
 t.tech.push('weapons','advanced')
 const hq=own('hq')[0]
 const put=(e,type,x,z,yaw=0)=>Object.assign(e,{type,x,z,yaw,hp:defs[type].hp,maxHp:defs[type].hp,task:'idle',target:null,path:[],cool:0})
 put(own('tank')[0],'tomahawk',hq.x+9,hq.z-3,1.57)
 const rivals=g.entities.filter(e=>e.team===1&&defs[e.type].unit)
 const all=air?[['heli',20,-2]]:[['tank',23,-4],['tank',24.4,-3]]
 all.forEach(([type,dx,dz],i)=>Object.assign(put(rivals[i],type,hq.x+dx,hq.z+dz),{cool:900}))
 for(const e of g.entities)if(e.team>0&&defs[e.type].unit&&!rivals.slice(0,all.length).includes(e))e.hp=0
 for(const r of g.teams.slice(1))r.wave=1e9
 return JSON.stringify({game:g.save(),camera:zoom?{x:hq.x+10,z:hq.z-3,a:.7,d:13}:{x:hq.x+14,z:hq.z,a:.1,d:30},groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
async function open(options,air,zoom){
 const context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },prepared(air,zoom))
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 return {page,errors,step,shot:name=>page.screenshot({path:'output/tomahawk/'+name+'.jpg',quality:90})}
}
async function desktop(){
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}})
 await page.click('#resume')
 let s=await step(50)
 const mine=()=>s.entities.find(e=>!e.team&&e.type==='tomahawk')
 await page.mouse.click(mine().screen.x,mine().screen.y)
 s=await step(50)
 assert.ok(s.selected.includes(mine().id))
 assert.equal(s.defenseRange>10,true)
 await shot('seleccion')
 let flew=false,boom=false
 for(let i=0;i<120&&!boom;i++){
  s=await step(100)
  if(s.cruisers&&!flew){flew=true;await shot('lanzamiento');s=await step(700);await shot('vuelo')}
  else if(flew&&!s.cruisers){boom=true;await step(200);await shot('impacto')}
 }
 assert.ok(flew&&boom)
 await page.keyboard.press('Escape');await page.keyboard.press('r');await step(50)
 assert.equal(await page.locator('[data-key=tomahawk]').count(),1)
 await page.hover('[data-key=tomahawk]');await shot('reclutar')
 await page.click('[data-key=tomahawk]');s=await step(50)
 assert.ok(s.entities.some(e=>!e.team&&e.type==='factory'&&e.queue.some(q=>q.key==='tomahawk')))
 assert.deepEqual(errors,[])
}
async function sky(){
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}},true)
 await page.click('#resume')
 const heli=s=>s.entities.some(e=>e.team===1&&e.type==='heli')
 let s=await step(50)
 for(let i=0;i<80&&heli(s);i++)s=await step(100)
 assert.ok(!heli(s))
 await step(200);await shot('aire')
 assert.deepEqual(errors,[])
}
async function closeup(){
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}},true,true)
 await page.click('#resume');await step(50);await shot('modelo')
 let s=await step(50)
 for(let i=0;i<60&&!s.cruisers;i++)s=await step(50)
 await step(150);await shot('disparo')
 assert.deepEqual(errors,[])
}
async function mobile(){
 const {page,errors,step,shot}=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await page.tap('#resume');await step(50)
 await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',bubbles:true})));await step(50)
 const button=page.locator('[data-key=tomahawk]')
 await button.scrollIntoViewIfNeeded()
 const box=await button.boundingBox()
 assert.ok(box&&box.x>=0&&box.x+box.width<=390&&box.y+box.height<=844,JSON.stringify(box))
 await shot('movil')
 assert.deepEqual(errors,[])
}
try{
 const done=await Promise.allSettled([desktop(),sky(),closeup(),mobile()])
 for(const r of done)if(r.status==='rejected')console.error(r.reason)
 if(done.some(r=>r.status==='rejected'))process.exitCode=1
 else console.log('Tomahawk verificado en escritorio y móvil')
}finally{await browser.close()}
