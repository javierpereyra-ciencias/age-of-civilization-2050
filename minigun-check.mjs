// Soldado con minigun M134: modelo de cerca, ráfaga de seis balas y cañones que giran al disparar.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'
await mkdir('output/minigun',{recursive:true})
function prepared(){
 const g=createGame(1),own=(type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
 const hq=own('hq')[0],x=hq.x+21,z=hq.z+1
 const put=(e,type,x,z,yaw)=>Object.assign(e,{type,x,z,yaw,hp:defs[type].hp,maxHp:defs[type].hp,task:'idle',target:null,path:[],cool:0})
 const [a,b]=own('tank'),foe=own('tank',1)[0]
 put(a,'soldier',x,z,Math.PI/2);put(b,'soldier',x-.4,z+1.6,Math.PI/2)
 Object.assign(put(foe,'tank',x+4.6,z+.4,0),{cool:900})
 for(const e of g.entities)if(defs[e.type].unit&&![a,b,foe].includes(e)&&(e.team>0||e.type==='heli'))e.hp=0
 for(const r of g.teams.slice(1))r.wave=1e9
 return JSON.stringify({game:g.save(),camera:{x:x+1.8,z:z+3.4,a:0,d:6},groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
async function open(options){
 const context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },prepared())
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 return {page,errors,step,shot:name=>page.screenshot({path:'output/minigun/'+name+'.jpg',quality:92})}
}
try{
 const {page,errors,step,shot}=await open({viewport:{width:1366,height:768}})
 await page.click('#resume')
 let s=await step(50)
 const hp=()=>s.entities.find(e=>e.team===1&&e.type==='tank').hp,before=hp()
 await page.keyboard.press('Escape');await shot('listo')
 for(let i=0;i<60&&hp()===before;i++)s=await step(50)
 assert.ok(hp()<before,'El soldado debe disparar')
 await step(50);await shot('rafaga')
 await step(50);await shot('rafaga2')
 s=await step(800)
 // Dos soldados, una o dos ráfagas completas cada uno: el daño por ráfaga no cambió.
 assert.ok(before-hp()>=defs.soldier.hit*2*.7,String(before-hp()))
 assert.deepEqual(errors,[])
 console.log('Minigun verificada')
}finally{await browser.close()}
