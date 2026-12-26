// Ráfagas visibles y corte de energía desde la interfaz. Las unidades se ordenan con el mouse.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/energia',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const shot=name=>page.screenshot({path:'output/energia/'+name+'.jpg',quality:90})
 const SOURCES=['solar','wind','hydro','nuclear']
 await page.click('#start');await step(100)
 const map=await page.locator('#mini').boundingBox()
 const look=async(x,z)=>{await page.mouse.click(map.x+map.width*x/120,map.y+map.height*z/120);await step(50)}
 let s=await state()
 assert.equal(await page.locator('#goal .grid').count(),2)
 assert.equal(s.teams[1].sources,2)

 // La ficha de una fuente rival informa cuántas faltan.
 await page.keyboard.press('Escape')
 const solar=s.entities.find(e=>e.team===1&&e.type==='solar')
 await look(solar.x,solar.z)
 const at=(await state()).entities.find(e=>e.id===solar.id).screen
 await page.mouse.click(at.x,at.y);await step(50)
 assert.match(await page.locator('#commands .info').textContent(),/Quedan 2 fuentes/)

 // Tres fuerzas iniciales alcanzan para romper una fuente al comienzo de la partida.
 await page.keyboard.press('m')
 await page.mouse.click(at.x,at.y)
 s=await state()
 const army=s.entities.filter(e=>s.selected.includes(e.id))
 assert.equal(army.length,3)
 assert.ok(army.every(e=>e.task==='attack'&&e.target===solar.id))
 let broken=false,burst=false
 for(let i=0;i<500&&!broken;i++){
  await step(100)
  s=await state()
  const target=s.entities.find(e=>e.id===solar.id)
  if(target&&target.hp<target.maxHp&&!burst){burst=true;await shot('rafaga')}
  broken=!target
 }
 assert.ok(broken,'La fuente cae')
 assert.match(await page.locator('#toast').innerText(),/Carmín perdió una fuente/)
 await shot('fuente')
 assert.equal((await state()).teams[1].dark,false)
 assert.deepEqual(errors,[])
 console.log('Ficha, orden de ataque, ráfagas y pérdida de una fuente verificados')
}finally{await browser.close()}
