import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame} from './sim.js'
await mkdir('output/mina',{recursive:true})

// Una mina rival sin descubrir cerca de la capital y el helicóptero lejos.
const g=createGame(1),own=type=>g.entities.find(e=>!e.team&&e.type===type)
Object.assign(g.teams[0],{metal:2000,crystal:2000})
for(const t of g.teams)t.wave=1e9
assert.equal(g.build(own('engineer').id,'mine',46,66),undefined)
const enemy=own('mine')
Object.assign(enemy,{team:1,progress:1,hp:enemy.maxHp})
g.order([own('engineer').id],null,null)
const save=JSON.stringify({game:g.save(),camera:{x:38,z:63,a:.1,d:34},groups:{1:[own('heli').id]}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true}),errors=[]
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
 const shot=name=>page.screenshot({path:'output/mina/'+name+'.jpg',quality:90})
 await page.click('#resume')
 let s=await step(100)
 const at=(id)=>s.entities.find(e=>e.id===id)
 // Oculta: el clic no la encuentra y no cambia la selección.
 await page.keyboard.press('Escape')
 s=await step(50)
 const {x,y}=at(enemy.id).screen
 await page.mouse.click(x,y)
 s=await step(50)
 assert.ok(!at(enemy.id).seen&&!s.selected.includes(enemy.id))
 await shot('oculta')
 // Colocación en serie con un solo pedido.
 await page.keyboard.press('g')
 await step(50)
 await page.click('[data-key=mine]')
 // La tecla G centra al ingeniero: el minimapa lleva la vista a campo abierto.
 const map=await page.locator('#mini').boundingBox()
 await page.mouse.click(map.x+42/120*map.width,map.y+63/120*map.height)
 await step(50)
 const avisos=[]
 for(const [x,y] of [[850,345],[910,345],[970,345]]){await page.mouse.click(x,y);s=await step(50);avisos.push(await page.locator('#toast').innerText())}
 const mines=()=>s.entities.filter(e=>e.type==='mine'&&!e.team)
 assert.equal(mines().length,3,avisos.join(' | '))
 await shot('colocadas')
 assert.equal(s.build,'mine')
 await page.keyboard.press('Escape')
 s=await step(45000)
 assert.equal(s.build,null)
 assert.ok(mines().length===3&&mines().every(m=>m.progress===1),'el ingeniero termina todas')
 await shot('campo')
 // El helicóptero la descubre y desde ahí se puede elegir como blanco.
 const heli=s.entities.find(e=>!e.team&&e.type==='heli')
 await page.keyboard.press('Escape')
 await step(50)
 await page.keyboard.press('1')
 s=await step(50)
 assert.ok(s.selected.includes(heli.id))
 await page.mouse.click(at(enemy.id).screen.x+90,at(enemy.id).screen.y)
 s=await step(5000)
 assert.ok(at(enemy.id)?.seen,'descubierta')
 await shot('descubierta')
 await page.keyboard.press('Escape');await step(50)
 await page.mouse.click(at(enemy.id).screen.x,at(enemy.id).screen.y)
 s=await step(50)
 assert.deepEqual(s.selected,[enemy.id])
 await page.keyboard.press('Escape')
 await page.keyboard.press('g')
 s=await step(50)
 const engineer=own('engineer').id
 assert.ok(s.selected.includes(engineer))
 await page.mouse.click(at(enemy.id).screen.x,at(enemy.id).screen.y)
 s=await step(50)
 assert.equal(at(engineer).task,'disarm')
 for(let i=0;i<30&&at(enemy.id);i++)s=await step(500)
 assert.ok(!at(enemy.id),'el ingeniero desactiva la mina descubierta')
 assert.equal(mines().length,3)
 assert.match(await page.locator('#toast').innerText(),/Mina desactivada/)
 await shot('desactivada')
 assert.deepEqual(errors,[])
 console.log('Minas: ocultas, colocación en serie y descubrimiento verificados')
}finally{await browser.close()}
