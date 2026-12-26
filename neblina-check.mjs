import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs,reach} from './sim.js'
await mkdir('output/neblina',{recursive:true})

// Una torreta propia, un blindado rival cerca y otro lejos, justo antes de que se cierre la neblina.
const g=createGame(0)
for(const t of g.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
const data=g.save(),base=data.entities.find(e=>e.type==='tank')
data.time=198
// Cielo despejado durante todo el recorrido, para comparar la misma escena.
Object.assign(data.inner,{skyAt:198,nextAI:1e9})
data.entities=data.entities.filter(e=>!(defs[e.type].unit&&defs[e.type].hit))
const add=(type,team,x,z)=>{
 const id=data.inner.counter++,{hp}=defs[type]
 data.entities.push({...base,id,type,team,x,z,hp,maxHp:hp,progress:1,task:'idle',hold:true,target:null,path:[],queue:[],cool:1e9})
 return id
}
const turret=add('turret',0,45,50),near=add('tank',1,54,52),far=add('tank',1,63,51)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [name,viewport] of [['escritorio',{width:1366,height:768}],['celular',{width:844,height:390}]]){
  const page=await browser.newPage({viewport,offline:true}),errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },JSON.stringify({game:data,camera:{x:53,z:52,a:.2,d:30},groups:{1:[turret]}}))
  await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
  const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
  const shot=k=>page.screenshot({path:'output/neblina/'+name+'-'+k+'.jpg',quality:92})
  const text=s=>page.locator(s).innerText()
  await page.click('#resume')
  await page.keyboard.press('1')
  let s=await step(100)
  assert.deepEqual(s.concealed,[])
  assert.equal(s.defenseRange,defs.turret.range)
  // Hasta que avisa. Es temprano a la mañana.
  for(let i=0;i<100&&!s.weather.misty;i++)s=await step(500)
  assert.ok(s.weather.misty)
  assert.match(await text('#toast'),/Neblina/i)
  assert.match(await text('#time'),/Neblina/i)
  s=await step(8000)
  await shot('madrugada')
  while(s.seconds<248)s=await step(1000)
  assert.equal(s.weather.fog,1)
  assert.ok(s.concealed.includes(far)&&!s.concealed.includes(near),'El lejano no se ve y el cercano sí')
  assert.ok(Math.abs(s.defenseRange-reach('turret',1))<.02,'El círculo muestra el alcance reducido')
  const p=s.entities.find(e=>e.id===far).screen
  await shot('cerrada')
  await page.mouse.click(p.x,p.y)
  assert.ok(!(await step(50)).selected.includes(far),'No se puede elegir a quien no se ve')
  await page.keyboard.press('1')
  for(let i=0;i<80&&s.weather.misty;i++)s=await step(1000)
  assert.match(await text('#toast'),/se levantó/i)
  s=await step(12000)
  assert.deepEqual([s.weather.fog,s.concealed.length,s.defenseRange],[0,0,defs.turret.range])
  await shot('despues')
  assert.deepEqual(errors,[])
  console.log(name,'verificado')
  await page.close()
 }
}finally{await browser.close()}
