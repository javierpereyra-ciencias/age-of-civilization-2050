// Hackeo de vehículos en el juego: botón, aro, cambio de color y el mismo ataque hecho por un rival.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs,levels} from './sim.js'
await mkdir('output/secuestro',{recursive:true})
function prepared(by){
 const g=createGame(1),all=(type,team)=>g.entities.filter(e=>e.team===team&&e.type===type),from=by?0:1
 const hq=all('hq',0)[0],x=hq.x+20,z=hq.z+1
 const put=(e,type,x,z)=>Object.assign(e,{type,x,z,hp:defs[type].hp,maxHp:defs[type].hp,task:'quieto',target:null,path:[],cool:900})
 const u=put(all('tank',from)[0],'tank',x,z),mate=put(all('tank',from)[1],'tank',x+4,z+2),near=put(all('tank',by)[0],'soldier',x-7,z)
 for(const e of g.entities)if(defs[e.type].unit&&![u,mate,near].includes(e))e.hp=0
 all('barracks',by)[0].type='lab'
 Object.assign(g.teams[by],{metal:900,crystal:900});g.teams[by].tech.push('auto')
 if(by)g.time=levels.normal.hijack
 for(const t of g.teams.slice(1))t.wave=1e9
 return {id:u.id,save:JSON.stringify({game:g.save(),camera:{x:x,z:z+2,a:0,d:16},groups:{}})}
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
async function open(by,options={viewport:{width:1366,height:768}}){
 const {id,save}=prepared(by),context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },save)
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 await page.click('#resume');await step(50)
 return {page,errors,step,id,unit:s=>s.entities.find(e=>e.id===id),shot:n=>page.screenshot({path:'output/secuestro/'+n+'.jpg',quality:92})}
}
// Elige el vehículo enemigo con un clic sobre el mapa, buscándolo cerca del centro.
async function pick(o,tap){
 const {width,height}=o.page.viewportSize()
 await o.page.keyboard.press('Escape');await o.step(50)
 for(const dy of [0,-.05,.05,-.1,.1,-.15])for(const dx of [0,-.04,.04]){
  const x=width*(.5+dx),y=height*(.5+dy)
  await (tap?o.page.touchscreen.tap(x,y):o.page.mouse.click(x,y));await o.step(50)
  if(await o.page.locator('[data-act=hijack]').count())return
 }
 throw Error('No se pudo elegir el vehículo enemigo')
}
async function mine(){
 const o=await open(0),{page,step,shot,unit}=o
 await pick(o);await shot('panel')
 assert.match(await page.locator('#hijack').innerText(),/150 M/)
 await page.click('[data-act=hijack]');await step(1000)
 assert.match(await page.locator('#hijack').innerText(),/Enlace/);await shot('enlace')
 const s=await step(3400)
 const linked=s.teams[0].hijack
 const taken=s.entities.find(e=>e.type==='tank'&&!e.team)
 assert.equal(linked.link,null);assert.ok(taken,'El blindado debe ser de Austral')
 assert.equal(taken.task,'attack');await step(100);await shot('logrado')
 await page.keyboard.press('o');await step(50)
 assert.match(await page.locator('[data-team="1"][data-op=hijack]').innerText(),/\d+ s/);await shot('operaciones')
 assert.deepEqual(o.errors,[])
}
async function theirs(){
 const o=await open(1),{step,shot}=o
 let s=await step(50),i=0
 while(!s.teams[1].hijack?.link&&i++<80)s=await step(100)
 assert.ok(s.teams[1].hijack?.link,'El rival debe hackear')
 const id=s.teams[1].hijack.link.id
 await step(600);await shot('aviso')
 s=await step(4000)
 assert.equal(s.entities.find(e=>e.id===id).team,1);await shot('perdido')
 assert.deepEqual(o.errors,[])
}
async function phone(){
 const o=await open(0,{viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 await pick(o,true)
 const box=await o.page.locator('[data-act=hijack]').boundingBox()
 assert.ok(box.x>=0&&box.x+box.width<=390&&box.y+box.height<=844,JSON.stringify(box));await o.shot('movil')
 assert.deepEqual(o.errors,[])
}
try{
 const done=await Promise.allSettled([mine(),theirs(),phone()])
 for(const r of done)if(r.status==='rejected')console.error(r.reason)
 if(done.some(r=>r.status==='rejected'))process.exitCode=1
 else console.log('Hackeo de vehículos verificado')
}finally{await browser.close()}
