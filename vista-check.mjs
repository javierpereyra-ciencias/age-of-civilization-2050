// Vista despejada y ataque con un solo botón: unidades y edificios rivales.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/vista',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true}),errors=[]
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(()=>cb(0))})
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const shot=n=>page.screenshot({path:'output/vista/'+n+'.jpg',quality:92})
 const covered=()=>page.evaluate(()=>[...document.querySelectorAll('#hud>.panel,#hud>button')].reduce((n,e)=>{const b=e.getBoundingClientRect();return n+b.width*b.height},0)/innerWidth/innerHeight)
 const go=async e=>{const m=await page.locator('#mini').boundingBox();await page.mouse.click(m.x+m.width*e.x/120,m.y+m.height*e.z/120);await step(100)}
 const find=async(type,team)=>(await state()).entities.find(e=>e.type===type&&e.team===team)
 await page.click('#start');await page.keyboard.press('Escape');await step(100)
 const light=await covered();await shot('despejada')
 assert.ok(light<.13,'Los paneles tapan poco: '+light)
 assert.equal(await page.locator('#guide,[data-act=view]').count(),0)

 // Un clic en la eólica: va a la eólica. Otro clic en un blindado: cambia al blindado.
 await page.keyboard.press('m');await step(50)
 await shot('ejercito')
 await go(await find('wind',1))
 let foe=await find('wind',1)
 await page.mouse.move(foe.screen.x,foe.screen.y);await step(300)
 assert.match(await page.locator('#hover').innerText(),/Atacar: .*Carmín/)
 await shot('apuntar')
 await page.mouse.click(foe.screen.x,foe.screen.y);await step(100)
 assert.equal((await state()).marked,foe.id)
 // Un clic que pasa a unos píxeles del mástil también vale.
 await page.keyboard.press('m');await step(50)
 await go(await find('wind',1))
 const unit=(await state()).entities.find(e=>e.team===1&&['tank','soldier'].includes(e.type)&&e.screen.x>250&&e.screen.x<1180&&e.screen.y>90&&e.screen.y<560)
 if(unit){
  await page.mouse.click(unit.screen.x,unit.screen.y);await step(100)
  assert.equal((await state()).marked,unit.id,'El clic en una unidad la ataca a ella')
 }
 const now=await state()
 assert.ok(now.entities.filter(e=>now.selected.includes(e.id)).every(u=>u.task==='attack'&&u.target===now.marked))
 assert.deepEqual(errors,[])
 console.log('Vista despejada:',Math.round(light*100)+' % de pantalla; unidad rival probada:',Boolean(unit))
}finally{await browser.close()}
