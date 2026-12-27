import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/fuego',{recursive:true})
// El disparador de destrucciones sólo existe en este servidor de prueba.
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error',plugins:[{
 name:'prueba-incendios',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/main.js'))return code+`
   window.ensayo=({events,x,z,d})=>{
    Object.assign(f,{x,z,a:0,d})
    for(const [i,[kind,x,z,setup=1]] of events.entries()){
     if(kind==='bridge')g.entities.find(e=>e.type==='bridge'&&e.z===z).hp=0
     else v.effect({type:'destroy',team:0,fromId:900+i,kind,x,z,setup,yaw:0,progress:1},elapsed)
    }
    draw()
   }`
 }
}]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(server.resolvedUrls.local[0]+'#delta')
 await page.click('#start')
 const test=(events,x,z,d)=>page.evaluate(args=>window.ensayo(args),{events,x,z,d})
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  return JSON.parse(window.render_game_to_text()).wrecks.filter(w=>w.kind==='bridge'||w.id>=900).map(w=>w.kind)
 },ms)
 const shot=name=>page.screenshot({path:'output/fuego/'+name+'.jpg',quality:92})
 await test([['turret',44,80],['tower',49,80],['gunner',53,80],['gunner',51,77,0]],49,80,17)
 assert.deepEqual(await step(1050),['turret','tower','mortar'])
 await shot('defensas')
 await test([['boat',96,52]],96,52,15)
 assert.ok((await step(950)).includes('boat'))
 await shot('lancha')
 await test([['bridge',96,80]],96,80,55)
 assert.equal((await step(600)).filter(k=>k==='bridge').length,2)
 await shot('estribos')
 const types=['hq','factory','barracks','lab','solar','wind','nuclear','hydro']
 await test(types.map((k,i)=>[k,40+8*(i%4),59+9*Math.floor(i/4)]),52,64,38)
 assert.deepEqual((await step(1100)).slice(-types.length),types)
 await shot('edificios')
 assert.deepEqual(await step(14100),[])
 await test(Array.from({length:25},(_,i)=>[i?'tank':'tower',40+i%5*4,60+Math.floor(i/5)*4]),48,68,38)
 assert.deepEqual(await step(300),Array(24).fill('tank'))
 assert.deepEqual(await step(14100),[])
 assert.deepEqual(errors,[])
 console.log('Incendios, mortero desplegado y retirada de restos verificados')
}finally{
 await browser?.close()
 await server.close()
}
