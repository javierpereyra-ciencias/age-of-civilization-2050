import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame} from './sim.js'
// Uso: node misil-check.mjs [escritorio|movil]. Sin argumento recorre los dos.
await mkdir('output/misil',{recursive:true})

// Una partida guardada con la central y el silo terminados evita jugar diez minutos.
function prepared(armed){
 const g=createGame(1),t=g.teams[0],own=type=>g.entities.find(e=>!e.team&&e.type===type)
 Object.assign(t,{metal:5000,crystal:5000})
 t.tech.push('grid','weapons','advanced')
 for(const [type,x,z] of [['nuclear',16,48],['lab',19,76],['silo',28,75]]){
  if(type==='silo')t.tech.push('ballistic')
  assert.equal(g.build(own('architect').id,type,x,z),undefined,type)
  Object.assign(own(type),{progress:1,hp:own(type).maxHp})
 }
 if(armed)own('silo').armed=true
 // Rivales a oscuras: sin represalia, la zona puede disiparse con la partida en marcha.
 for(const e of g.entities)if(e.team>0&&['wind','solar'].includes(e.type))e.hp=0
 g.step(.05)
 return JSON.stringify({game:g.save(),camera:{x:27,z:67,a:.1,d:44},groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
async function open(options,armed){
 const context=await browser.newContext({offline:true,...options}),page=await context.newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await page.addInitScript(save=>{
  localStorage.setItem('austral-partida-valle',save)
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 },prepared(armed))
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text())
 },ms)
 return {page,errors,step,find:(s,type)=>s.entities.find(e=>!e.team&&e.type===type),
  shot:name=>page.screenshot({path:'output/misil/'+name+'.jpg',quality:90})}
}
async function desktop(){
 const {page,errors,step,find,shot}=await open({viewport:{width:1366,height:768}},false)
 await page.click('#resume')
 let s=await step(100)
 const press=async e=>{await page.mouse.click(e.screen.x,e.screen.y);return step(50)}
 s=await press(find(s,'lab'))
 assert.equal(await page.locator('[data-key=ballistic]').count(),1)
 await shot('laboratorio')
 // El panel del laboratorio puede tapar el silo.
 await page.keyboard.press('Escape')
 s=await step(50)
 await press(find(s,'silo'))
 assert.match(await page.locator('.info').innerText(),/sin misil/i)
 assert.equal(await page.locator('[data-act=nuke]').count(),0)
 await page.click('[data-key=missile]')
 s=await step(45000)
 assert.equal(find(s,'silo').queue[0].key,'missile')
 await shot('armado')
 s=await step(50000)
 assert.ok(find(s,'silo').armed)
 await shot('listo')
 // Clic derecho y Escape cancelan sin gastar el misil.
 await page.click('[data-act=nuke]')
 assert.ok((await step(50)).nuke)
 await page.mouse.click(700,300,{button:'right'})
 assert.equal((await step(50)).nuke,false)
 await page.click('[data-act=nuke]')
 await page.keyboard.press('Escape')
 s=await step(50)
 assert.equal(s.nuke,false)
 assert.ok(find(s,'silo').armed)
 await page.click('[data-act=nuke]')
 await page.mouse.move(980,260)
 await step(50)
 assert.match(await page.locator('.info').innerText(),/El viento la lleva al (norte|sur|este|oeste|noreste|noroeste|sudeste|sudoeste)\./)
 await shot('blanco')
 await page.mouse.click(980,260)
 s=await step(900)
 assert.equal(s.missiles.length,1)
 assert.equal(find(s,'silo').armed,false)
 const {tx,tz,at}=s.missiles[0]
 await shot('despegue')
 // La cámara va al blanco con un clic en el minimapa.
 const box=await page.locator('#mini').boundingBox()
 await page.mouse.click(box.x+tx/120*box.width,box.y+tz/120*box.height)
 s=await step(10400)
 assert.equal(s.missiles.length,1)
 assert.equal(s.audio.siren,true,"El misil en vuelo enciende la sirena")
 await shot('caida')
 s=await step(1200)
 assert.equal(s.missiles.length,0)
 assert.equal(s.audio.siren,false)
 assert.equal(s.zones.length,1)
 assert.equal(s.mushrooms,1)
 await shot('impacto')
 await step(2500)
 await shot('hongo')
 s=await step(12000)
 assert.equal(s.mushrooms,0)
 await shot('radiacion')
 const [cloud]=s.zones,{heading}=s.weather,dx=cloud.x-tx,dz=cloud.z-tz
 assert.ok(Math.hypot(dx,dz)>.5&&Math.cos(heading)*dx+Math.sin(heading)*dz>.9*Math.hypot(dx,dz),'la nube sigue al viento')
 s=await step(108000)
 assert.equal(s.mode,'play')
 assert.equal(s.zones.filter(z=>Math.abs(z.start-at)<.2).length,0)
 assert.deepEqual(errors,[])
 console.log('Escritorio: armado, cancelación, lanzamiento, impacto y radiación verificados')
}
async function mobile(){
 for(const [name,width,height] of [['vertical',390,844],['horizontal',844,390]]){
  const {page,errors,step,find,shot}=await open({viewport:{width,height},hasTouch:true,isMobile:true},true)
  await page.tap('#resume')
  let s=await step(100)
  const silo=find(s,'silo')
  await page.touchscreen.tap(silo.screen.x,silo.screen.y)
  await step(50)
  await shot(name+'-panel')
  await page.tap('[data-act=nuke]')
  assert.ok((await step(50)).nuke)
  await shot(name+'-blanco')
  await page.touchscreen.tap(width*.55,height*.36)
  s=await step(300)
  assert.equal(s.missiles.length,1)
  await shot(name+'-vuelo')
  assert.deepEqual(errors,[])
 }
 console.log('Celular: selección, blanco y lanzamiento verificados')
}
const only=process.argv[2]
try{
 await Promise.all([only!=='movil'&&desktop(),only!=='escritorio'&&mobile()])
}finally{await browser.close()}
