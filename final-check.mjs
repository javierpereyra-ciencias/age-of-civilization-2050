// Disparos con proyectiles reales y capital que explota por completo antes del cartel final.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/final',{recursive:true})
// Los accesos de ensayo sólo existen en este servidor de prueba.
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error',plugins:[{
 name:'prueba-final',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/main.js'))return code+`
   window.ensayo={
    // Una fila de tiradores contra blancos quietos, con los eventos reales del juego.
    tiro(list,cam){
     Object.assign(f,cam)
     draw()
     for(const [weapon,x,z,tx,tz,round=0,rounds=1,toType] of list){
      const to=toType&&g.entities.find(e=>e.type===toType&&e.team===0)
      v.effect({type:'shot',team:0,weapon,x,z,tx,tz,round,rounds,fromId:-1,toId:to?.id??-1},elapsed)
     }
    },
    caer(){for(const e of g.entities)if(e.type==='hq'&&e.team>0)e.hp=0}
   }`
 }
}]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 page.setDefaultTimeout(15000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(server.resolvedUrls.local[0])
 await page.click('#start')
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()))
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
 const shot=name=>page.screenshot({path:'output/final/'+name+'.jpg',quality:93})
 await step(200)
 const home=(await state()).entities.find(e=>e.type==='hq'&&!e.team)
 const x=home.x+14,z=home.z-2
 const list=[['tank',x,z,x+8,z],['tank',x,z+2,x+8,z+2]]
 for(let i=0;i<3;i++)list.push(['turret',x,z+4+i*.02,x+8,z+4,i,3],['tower',x,z+6,x+9,z+6,i%2,2],['soldier',x+1,z+7.5,x+6,z+7.5,i,3])
 await page.evaluate(([list,cam])=>ensayo.tiro(list,cam),[list,{x:x+4,z:z+3,a:0,d:15}])
 for(const [i,ms] of [50,50,100,90,250].entries()){
  await step(ms)
  if(i===1)assert.ok((await state()).rounds>=8,'Proyectiles en el aire')
  await shot('tiro-'+i)
 }
 await step(1500)
 assert.equal((await state()).rounds,0)
 // La última capital cae lejos de la cámara, con el alcance habitual de juego.
 await page.evaluate(()=>ensayo.tiro([],{d:31}))
 await page.evaluate(()=>ensayo.caer())
 await step(50)
 let s=await state()
 assert.equal(s.winner,0);assert.equal(s.mode,'play');assert.ok(s.ending)
 const seconds=s.seconds
 await step(350);await shot('caida-0')
 for(const [i,ms] of [600,700,800,1000,1200].entries()){
  await step(ms)
  assert.equal((await state()).mode,'play','El cartel espera a la explosión')
  await shot('caida-'+(i+1))
 }
 s=await state()
 assert.ok(s.wrecks.some(w=>w.kind==='hq'&&w.age>4))
 // Pausar en el medio no saltea el final.
 await page.keyboard.press('p');assert.equal((await state()).mode,'pause')
 await page.click('[data-act=close]')
 await step(1100)
 s=await state()
 assert.equal(s.mode,'end');assert.equal(s.seconds,seconds)
 assert.match(await page.locator('#overlay h2').innerText(),/Victoria/)
 await shot('cartel')
 assert.deepEqual(errors,[])
 console.log('Proyectiles y explosión completa antes del cartel verificados')
}finally{await browser?.close();await server.close()}
