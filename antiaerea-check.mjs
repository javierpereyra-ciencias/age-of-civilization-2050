import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'
await mkdir('output/antiaerea',{recursive:true})

// Una antiaérea con un helicóptero, un blindado y un paracaidista rivales a su alcance,
// y otro helicóptero fuera de él.
const g=createGame(1)
for(const t of g.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
const data=g.save(),base=data.entities.find(e=>e.type==='tank')
const add=(type,team,x,z,extra)=>{
 const id=data.inner.counter++,{hp}=defs[type]
 data.entities.push({...base,id,type,team,x,z,hp,maxHp:hp,progress:1,task:'idle',target:null,path:[],queue:[],cool:1e9,...extra})
 return id
}
const tower=add('tower',0,48,36,{cool:0}),heli=add('heli',1,54,34),tank=add('tank',1,53,38),far=add('heli',1,48+defs.tower.range+5,36)
const save=JSON.stringify({game:data,camera:{x:50,z:36,a:.5,d:19},groups:{}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true}),errors=[]
 page.setDefaultTimeout(15000)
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
 const shot=name=>page.screenshot({path:'output/antiaerea/'+name+'.jpg',quality:92})
 await page.click('#resume')
 let s=await step(50)
 const at=id=>s.entities.find(e=>e.id===id)
 for(let i=0;i<8;i++)s=await step(50)
 await shot('dispara')
 for(let i=0;i<14;i++)s=await step(50)
 await shot('apunta')
 assert.ok(!at(heli)||at(heli).hp<defs.heli.hp,'El helicóptero a su alcance recibe daño')
 for(let i=0;i<120&&at(heli);i++)s=await step(100)
 assert.ok(!at(heli),'Lo derriba')
 s=await step(3000)
 assert.equal(at(tank).hp,defs.tank.hp,'El blindado queda intacto')
 assert.equal(at(far).hp,defs.heli.hp,'Fuera de alcance no lo ve')
 await shot('vigila')
 await page.mouse.click(at(tower).screen.x,at(tower).screen.y)
 s=await step(50)
 assert.equal(s.defenseRange,defs.tower.range)
 assert.deepEqual(errors,[])
 console.log('La antiaérea apunta, derriba lo que vuela y no toca al blindado')
}finally{await browser.close()}
