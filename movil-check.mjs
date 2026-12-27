// Tablet y celular: toques reales, dos dedos, objetivos, guía y botones dentro de la pantalla.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/movil',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
const open=async(name,width,height)=>{
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,offline:true})
 const page=await context.newPage(),errors=[]
 page.setDefaultTimeout(8000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  Element.prototype.requestFullscreen=async()=>{}
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const shot=n=>page.screenshot({path:'output/movil/'+name+'-'+n+'.jpg',quality:88})
 const own=async type=>(await state()).entities.filter(e=>!e.team&&e.type===type)
 // Ningún mando visible puede quedar fuera de la pantalla ni pisar a otro panel.
 const layout=async when=>{
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const bad=await page.evaluate(()=>{
   const box=e=>e.getBoundingClientRect(),shown=[...document.querySelectorAll('#hud>header,#goal,#tools,#map,#commands,#quick')].filter(e=>box(e).width)
   const out=[]
   for(const e of shown){const b=box(e);if(b.left<-1||b.top<-1||b.right>innerWidth+1||b.bottom>innerHeight+1)out.push('fuera: '+(e.id||'header'))}
   shown.forEach((a,i)=>shown.slice(i+1).forEach(c=>{const p=box(a),q=box(c);if(p.left<q.right-1&&q.left<p.right-1&&p.top<q.bottom-1&&q.top<p.bottom-1)out.push((a.id||'header')+' pisa '+(c.id||'header'))}))
   for(const b of document.querySelectorAll('#quick button,#tools button,#commands button'))if(box(b).width&&(box(b).height<36||box(b).width<36))out.push('chico: '+(b.dataset.act||b.dataset.key))
   return out
  })
  assert.deepEqual(bad,[],name+' · '+when)
 }
 await shot('inicio')
 await page.tap('#start');await step(100)
 return {page,context,step,state,shot,own,errors,layout,name}
}
const recruit=async s=>{
 await s.layout('inicio');await s.shot('partida')
 assert.equal((await s.state()).profile,'Rendimiento')
 await s.page.tap('#quick [data-act=war]');await s.step(100)
 await s.layout('reclutar');await s.shot('reclutar')
 await s.page.tap('[data-key=tank]');await s.step(100)
 assert.equal((await s.own('factory'))[0].queue.length,1)
 await s.page.tap('#quick [data-act=army]');await s.step(100)
 await s.page.keyboard.press('x');await s.step(100)
 await s.layout('objetivos');await s.shot('objetivos')
 await s.page.tap('[data-foe=wind1]');await s.step(300)
 const now=await s.state(),foe=now.entities.find(e=>e.id===now.marked)
 assert.equal(foe.type+foe.team,'wind1')
 assert.ok(now.entities.filter(e=>!e.team&&e.type==='tank').every(u=>u.task==='attack'&&u.target===foe.id))
 await s.page.tap('#quick [data-act=builder]');await s.step(100)
 await s.layout('arquitecto');await s.shot('arquitecto')
}
// Sin nada elegido desaparece el panel, y se ataca tocando el edificio.
const strike=async s=>{
 // En vertical el panel deja ver el mapa: un renglón para una unidad y sin textos cortados.
 if(s.name==='vertical')for(const [act,limit] of [['miner',60],['home',104],['builder',126]]){
  await s.page.tap('#quick [data-act='+act+']');await s.step(100)
  const [height,cut]=await s.page.evaluate(()=>[document.querySelector('#commands').offsetHeight,[...document.querySelectorAll('#commands .actions button')].filter(b=>b.scrollHeight>b.clientHeight+1).length])
  assert.ok(height<=limit,act+' ocupa '+height+' px');assert.equal(cut,0)
 }
 await s.page.keyboard.press('Escape');await s.step(100)
 assert.equal(await s.page.locator('#commands').isVisible(),false)
 await s.layout('despejada');await s.shot('despejada')
 await s.page.tap('#quick [data-act=army]');await s.step(100)
 await s.layout('despejada con ejército');await s.shot('despejada-ejercito')
 const wind=(await s.state()).entities.find(e=>e.type==='wind'&&e.team===2)
 const map=await s.page.locator('#mini').boundingBox()
 await s.page.touchscreen.tap(map.x+map.width*wind.x/120,map.y+map.height*wind.z/120);await s.step(100)
 const at=(await s.state()).entities.find(e=>e.id===wind.id).screen
 await s.page.touchscreen.tap(at.x,at.y);await s.step(100)
 assert.equal((await s.state()).marked,wind.id,'Tocar la eólica ordena atacarla')
}
const gestures=async s=>{
 const {page,state,step,own}=s,cdp=await s.context.newCDPSession(page)
 const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 await page.tap('#quick [data-act=home]');await step(100)
 // Un dedo recorre.
 const a=(await state()).camera
 await send('touchStart',[[500,400]])
 for(let i=1;i<=6;i++){await send('touchMove',[[500+i*20,400]]);await step(20)}
 await send('touchEnd',[]);await step(50)
 const b=(await state()).camera
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2,'Un dedo desplaza la cámara')
 // Dos dedos acercan sin dar órdenes.
 const before=(await state()).selected
 await send('touchStart',[[450,400],[550,400]])
 for(let i=1;i<=6;i++){await send('touchMove',[[450-i*15,400],[550+i*15,400]]);await step(20)}
 await send('touchEnd',[]);await step(50)
 const c=(await state()).camera
 assert.ok(c.d<b.d*.6,'Separar los dedos acerca')
 assert.ok(Math.abs(c.a-b.a)<.01,'Acercar no gira')
 assert.deepEqual((await state()).selected,before)
 // El giro acompaña a los dedos: un punto a la derecha baja al torcer en sentido horario.
 const mark=async()=>(await own('barracks'))[0].screen
 await page.tap('#quick [data-act=home]');await step(50)
 const p0=await mark(),h0=(await own('hq'))[0].screen
 await send('touchStart',[[400,400],[600,400]])
 for(let i=1;i<=6;i++){const t=i*.1;await send('touchMove',[[500-100*Math.cos(t),400-100*Math.sin(t)],[500+100*Math.cos(t),400+100*Math.sin(t)]]);await step(20)}
 await send('touchEnd',[]);await step(50)
 const p1=await mark(),h1=(await own('hq'))[0].screen
 const side=(h,p)=>Math.atan2(p.y-h.y,p.x-h.x)
 assert.ok(side(h1,p1)>side(h0,p0)+.1,'El mapa gira con los dedos')
 // Tocar una unidad, tocar el suelo: se mueve. Mantener apretado también ordena.
 await page.tap('#quick [data-act=home]')
 for(const _ of [1,2]){await send('touchStart',[[350,400],[650,400]]);for(let i=1;i<=5;i++)await send('touchMove',[[350+i*20,400],[650-i*20,400]]);await send('touchEnd',[])}
 await step(100)
 await page.tap('#quick [data-act=miner]');await step(50)
 const metal=(await state()).entities.filter(e=>e.type==='metal').sort((p,q)=>Math.hypot(p.x-28,p.z-60)-Math.hypot(q.x-28,q.z-60))[0]
 await page.tap('[data-act=stop]')
 await page.touchscreen.tap(metal.screen.x,metal.screen.y);await step(50)
 const picked=(await state()),miner=picked.entities.find(e=>e.id===picked.selected[0])
 assert.equal(miner.task,'gather','Tocar el yacimiento con un minero lo pone a extraer')
 // Rodear varias unidades.
 await page.tap("#quick [data-act=home]");await step(100)
 await page.tap('#quick [data-act=area]')
 await send('touchStart',[[390,190]])
 for(let i=1;i<=6;i++){await send('touchMove',[[390+i*60,190+i*55]]);await step(20)}
 await s.shot('varias')
 await send('touchEnd',[]);await step(50)
 assert.ok((await state()).selected.length>=3,'El marco táctil elige varias')
 // Construir tocando.
 await page.tap('#quick [data-act=builder]');await step(50)
 await page.tap('[data-key=barracks]')
 for(const [x,y] of [[700,480],[300,480],[760,300],[250,300],[600,560]]){
  if(!(await state()).build)break
  await page.touchscreen.tap(x,y);await step(50)
 }
 assert.equal((await state()).build,null,'La obra se coloca con un toque')
}
try{
 const sizes=[['tablet',1024,768],['vertical',390,844],['apaisado',844,390]]
 const only=process.argv[2]
 for(const [name,w,h] of sizes.filter(([n])=>!only||n===only)){
  const s=await open(name,w,h)
  await recruit(s)
  if(name==='tablet')await gestures(s)
  await strike(s)
  assert.deepEqual(s.errors,[])
  await s.context.close()
  console.log(name,'verificado')
 }
}finally{await browser.close()}
