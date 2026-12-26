import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs,airborne} from './sim.js'
await mkdir('output/paracaidas',{recursive:true})

// Un rival listo para saltar sobre una ciudad con una antiaérea en construcción.
const g=createGame(1),own=type=>g.entities.find(e=>!e.team&&e.type===type)
for(const t of g.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
Object.assign(g.teams[0],{metal:2000,crystal:2000})
Object.assign(g.teams[1],{metal:2000,crystal:2000,nextDrop:0})
g.teams[1].tech.push('flight')
assert.equal(g.build(own('engineer').id,'tower',46,66),undefined)
Object.assign(own('tower'),{progress:1,hp:defs.tower.hp})
const save=JSON.stringify({game:g.save(),camera:{x:28,z:60,a:.1,d:46},groups:{}})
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
 const shot=name=>page.screenshot({path:'output/paracaidas/'+name+'.jpg',quality:90})
 const said=text=>page.waitForFunction(text=>document.body.innerText.includes(text),text)
 await page.click('#resume')
 let s=await step(100)
 const of=type=>s.entities.filter(e=>e.type===type&&e.team===1)
 const until=async(check,limit,ms=250)=>{for(let i=0;i<limit&&!check();i++)s=await step(ms);assert.ok(check(),check+'')}
 // La antiaérea se ofrece con su nombre nuevo y muestra el alcance al elegirla.
 await page.keyboard.press('g')
 await step(50)
 assert.match(await page.locator('[data-key=tower]').innerText(),/Antiaérea/)
 await page.keyboard.press('Escape')
 await until(()=>of('plane').length,40)
 await said('paracaidistas')
 await until(()=>of('plane').some(p=>p.x<46),200,100)
 await shot('avion')
 await until(()=>of('para').some(p=>p.fall<airborne.fall*.6),200,100)
 await shot('caida')
 console.log('En el aire',of('para').map(p=>[p.x.toFixed(1),p.z.toFixed(1),p.fall?.toFixed(1)].join(' ')))
 const mini=page.locator('#mini')
 await mini.screenshot({path:'output/paracaidas/minimapa.png'})
 await until(()=>of('para').some(p=>!p.fall),80,100)
 await said('Paracaidistas en tierra')
 await until(()=>of('para').some(p=>p.rockets<airborne.rockets),40,50)
 await step(150)
 await shot('rpg')
 await until(()=>!of('plane').length,200)
 await until(()=>of('para').length&&of('para').every(p=>!p.fall),80)
 // Se seleccionan con un clic como cualquier rival y las tropas los sacan.
 const p=of('para')[0],army=s.entities.filter(e=>!e.team&&e.type==='tank')
 await page.keyboard.press('m')
 await page.evaluate(()=>0)
 s=await step(50)
 assert.ok(s.selected.length>=army.length)
 const at=s.entities.find(e=>e.id===p.id).screen
 if(at&&at.x>0&&at.x<1366&&at.y>60&&at.y<600){
  await page.mouse.click(at.x,at.y,{button:'right'})
  s=await step(50)
  console.log('Orden de ataque',s.entities.filter(e=>!e.team&&e.target===p.id).length)
 }
 await until(()=>!of('para').length,600)
 // Los modelos, a distancia corta.
 await page.keyboard.press('Escape')
 await page.locator('[data-act=help]').last().click()
 assert.match(await page.locator('article').innerText(),/Paracaidistas/)
 assert.deepEqual(errors,[])
 console.log('Avión, caída, RPG, avisos y ayuda verificados offline')
}finally{await browser.close()}
