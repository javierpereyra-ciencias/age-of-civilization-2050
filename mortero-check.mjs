// Mortero desplegado, tiro en arco, explosión y caída de la infantería.
// Reúne la secuencia en output/mortero/mortero.jpg.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'

function scene(){
 const g=createGame(0)
 g.step(3)
 const s=g.save(),hq=s.entities.find(e=>!e.team&&e.type==='hq')
 s.entities=s.entities.filter(e=>!defs[e.type].unit||!defs[e.type].hit)
 const x0=hq.x+9,z0=hq.z-6,ids={}
 const put=(name,type,team,x,z,hp,cool=0)=>{
  ids[name]=s.inner.counter++
  s.entities.push({id:ids[name],type,team,x,z,yaw:0,hp,maxHp:hp,progress:1,queue:[],task:team?'quieto':'idle',target:null,path:[],cool,repath:0})
 }
 put('gunner','gunner',0,x0+8,z0+6,80)
 put('second','gunner',0,x0+5.8,z0+6.4,80)
 // Tres soldados frágiles para el mortero y uno para el fusil. No responden el fuego.
 for(let i=0;i<3;i++)put('foe'+i,'soldier',1,x0+9.5+i*.9,z0-4+(i-1)*.8,8,900)
 put('rifle','soldier',0,x0+12,z0+6,80)
 put('target','soldier',1,x0+13.5,z0+1.5,6,900)
 for(const t of s.teams.slice(1))t.wave=s.time+900
 return {ids,save:JSON.stringify({game:s,camera:{x:x0+9.5,z:z0+1.5,a:.35,d:15},groups:{}})}
}
const {ids,save}=scene()
await mkdir('output/mortero',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(value=>{
  localStorage.setItem('austral-partida-valle',value)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },save)
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#resume')
 await page.addStyleTag({content:'body>*:not(#world):not(:has(#world)){visibility:hidden!important}'})
 const shots=[],bodies=new Map()
 let clock=0,peak=0,setup=0
 const step=async ms=>{
  clock+=ms
  const s=await page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
  peak=Math.max(peak,s.shells)
  for(const b of s.bodies)bodies.set(b.id,b)
  setup=Math.max(setup,s.entities.find(e=>e.id===ids.gunner)?.setup||0)
  return s
 }
 for(const at of [0,500,1000,1400,1700,2000,2400,2800,3000,3200,3400,3700,4000,4600,6000]){
  while(clock<at)await step(Math.min(100,at-clock))
  shots.push([at,(await page.screenshot({type:'jpeg',quality:88})).toString('base64')])
 }
 const sheet=await browser.newPage({viewport:{width:1920,height:1900}})
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px);font:14px sans-serif;background:#111;color:#fff">'+
  shots.map(([t,b])=>'<div><img width=640 height=360 src="data:image/jpeg;base64,'+b+'"><br>'+t/1000+' s</div>').join(''))
 await sheet.waitForTimeout(300)
 await sheet.screenshot({path:'output/mortero/mortero.jpg',type:'jpeg',quality:85})
 const fell=[...bodies.values()]
 console.log({peak,setup,fell})
 assert.equal(setup,1)
 assert.ok(peak>=1)
 assert.ok(fell.some(b=>b.blast)&&fell.some(b=>!b.blast),'Falta una de las dos caídas')
 for(let i=0;i<80;i++)await step(100)
 const end=await step(0)
 assert.equal(end.bodies.length,0)
 assert.deepEqual(errors,[])
 console.log('Mortero y caídas verificados')
}finally{await browser.close()}
