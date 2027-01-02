// Artillero de racimo en el juego: uniforme junto al común, apertura en el aire, bombas y panel.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'
await mkdir('output/racimo',{recursive:true})
function prepared(close){
 const g=createGame(1),t=g.teams[0],own=(type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
 Object.assign(t,{metal:5000,crystal:5000})
 t.tech.push('weapons')
 const hq=own('hq')[0]
 const put=(e,type,x,z,yaw=0)=>Object.assign(e,{type,x,z,yaw,hp:defs[type].hp,maxHp:defs[type].hp,task:'idle',target:null,path:[],cool:0})
 const [a,b]=own('tank'),heli=own('heli')[0]
 put(a,'cluster',hq.x+(close?22:15),hq.z+(close?1:-1),.5)
 const rivals=g.entities.filter(e=>e.team===1&&defs[e.type].unit)
 let alive=0
 if(close){
  put(b,'gunner',hq.x+23.6,hq.z+1,.5);put(heli,'soldier',hq.x+20.4,hq.z+1,.5)
 }else{
  for(const [dx,dz] of [[0,0],[1.8,1.6],[-1.6,1.8],[1.8,-1.8]])Object.assign(put(rivals[alive++],'soldier',hq.x+24+dx,hq.z-1+dz),{cool:900})
  heli.hp=b.hp=0
 }
 for(const e of g.entities)if(e.team>0&&defs[e.type].unit&&!rivals.slice(0,alive).includes(e))e.hp=0
 for(const r of g.teams.slice(1))r.wave=1e9
 return JSON.stringify({game:g.save(),camera:close?{x:hq.x+22,z:hq.z+1,a:.1,d:6}:{x:hq.x+20,z:hq.z,a:.1,d:22},groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
async function open(options,close){
 const context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },prepared(close))
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 return {page,errors,step,shot:name=>page.screenshot({path:'output/racimo/'+name+'.jpg',quality:92})}
}
async function uniform(){
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}},true)
 await page.click('#resume');await step(50)
 await page.keyboard.press('Escape');await step(50);await shot('uniforme')
 assert.deepEqual(errors,[])
}
async function battle(){
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}})
 await page.click('#resume')
 const foes=s=>s.entities.filter(e=>e.team===1&&e.type==='soldier').reduce((n,e)=>n+e.hp,0)
 let s=await step(50)
 const before=foes(s)
 for(let i=0;i<80&&!s.bomblets;i++)s=await step(50)
 assert.equal(s.bomblets,8)
 await step(150);await shot('apertura')
 await step(400);await shot('estallidos')
 s=await step(1000)
 assert.ok(foes(s)<before)
 await page.keyboard.press('Escape');await page.keyboard.press('r');await step(50)
 await page.hover('[data-key=cluster]');await shot('reclutar')
 await page.click('[data-key=cluster]');s=await step(50)
 assert.ok(s.entities.some(e=>!e.team&&e.queue?.some(q=>q.key==='cluster')))
 // El panel con ocho unidades no puede salirse de la pantalla ni tapar los botones de la derecha.
 const [dock,quick]=await Promise.all(['#commands','#quick'].map(k=>page.locator(k).boundingBox()))
 assert.ok(dock.x+dock.width<=quick.x,JSON.stringify({dock,quick}))
 assert.deepEqual(errors,[])
}
async function small(name,width,height,touch){
 const {page,errors,step,shot}=await open({viewport:{width,height},hasTouch:touch,isMobile:touch})
 await page.click('#resume');await step(50)
 await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',bubbles:true})));await step(50)
 const button=page.locator('[data-key=cluster]')
 await button.scrollIntoViewIfNeeded()
 const box=await button.boundingBox()
 assert.ok(box&&box.x>=0&&box.x+box.width<=width&&box.y+box.height<=height,JSON.stringify(box))
 await shot(name)
 assert.deepEqual(errors,[])
}
try{
 const done=await Promise.allSettled([uniform(),battle(),small('movil',390,844,true),small('notebook',1280,720,false)])
 for(const r of done)if(r.status==='rejected')console.error(r.reason)
 if(done.some(r=>r.status==='rejected'))process.exitCode=1
 else console.log('Artillero de racimo verificado')
}finally{await browser.close()}
