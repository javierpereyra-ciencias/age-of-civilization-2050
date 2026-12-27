import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/explosiones',{recursive:true})
// El disparador de bajas sólo existe en este servidor de prueba.
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error',plugins:[{
 name:'prueba-explosiones',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/main.js'))return code+`
   window.ensayo=({events,x,z,d})=>{
    Object.assign(f,{x,z,a:0,d})
    for(const [i,[kind,x,z,from]] of events.entries())
     v.effect({type:'destroy',team:0,fromId:900+i,kind,x,z,yaw:.6,progress:1,from},elapsed)
    draw()
   }`
 }
}]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 await page.addInitScript(()=>{
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(server.resolvedUrls.local[0]+'#delta')
 await page.click('#start')
 await page.addStyleTag({content:'body>*:not(#world):not(:has(#world)){visibility:hidden!important}'})
 const step=ms=>page.evaluate(ms=>{
  window.advanceTime(ms)
  const s=JSON.parse(window.render_game_to_text())
  return {wrecks:s.wrecks.filter(w=>w.id>=900),bodies:s.bodies.filter(b=>b.id>=900)}
 },ms)
 // Mortero, RPG, mina, misil y un cañonazo común, con el estallido detrás de cada unidad.
 const from=(x,z,blast)=>({x:x-.9,z:z+.6,heavy:true,...(blast?{blast}:{})})
 const at=[['tank',42,80,.7],['worker',46,80,.6],['tank',50,80,1],['worker',54,80,1.6],['tank',58,80,0],['soldier',44,76,1],['soldier',48,76,1.6],['soldier',52,76,0],['tank',56,76,1.6]]
 await page.evaluate(a=>window.ensayo(a),{events:at.map(([k,x,z,b])=>[k,x,z,from(x,z,b)]),x:50,z:79,d:24})
 const strip=[]
 let clock=0,s
 const until=async t=>{while(clock<t){const d=Math.min(50,t-clock);s=await step(d);clock+=d}}
 for(const t of [100,300,500,700,950,1300,2500,5000,7600,10000,12800,14500]){
  await until(t)
  strip.push([t,(await page.screenshot({type:'jpeg',quality:85})).toString('base64')])
  if(t===100){
   const moved=s.wrecks.map(w=>{const u=at[w.id-900];return +Math.hypot(w.x-u[1],w.z-u[2]).toFixed(2)})
   console.log('distancias',JSON.stringify(s.wrecks.map((w,i)=>[w.kind,at[w.id-900][3],moved[i],+w.lit.toFixed(2)])))
   const far=Object.fromEntries(s.wrecks.map((w,i)=>[w.id-900,moved[i]]))
   for(const i of [0,2,4,8]){
    assert.equal(far[i],0,'El blindado no se desplaza')
    assert.equal(s.wrecks.find(w=>w.id===900+i).lit,0,'El blindado no vuela')
   }
   assert.ok(far[3]>far[1]&&far[1]>0,'La explosión más fuerte arroja más lejos al vehículo minero')
   assert.equal(s.bodies.length,3)
  }
  if(t===12800)assert.equal(s.wrecks.length,6,'El casco quemado sigue ahí')
 }
 await until(17000)
 assert.equal(s.wrecks.length+s.bodies.length,0,'Todo termina apagado')
 const sheet=await browser.newPage({viewport:{width:1920,height:1520}})
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px);font:14px sans-serif;background:#111;color:#fff">'+
  strip.map(([t,b])=>'<div><img width=640 height=360 src="data:image/jpeg;base64,'+b+'"><br>'+t/1000+' s</div>').join(''))
 await sheet.waitForTimeout(300)
 await sheet.screenshot({path:'output/explosiones/secuencia.jpg',type:'jpeg',quality:88})
 assert.deepEqual(errors,[])
 console.log('Blindados en tierra, mineros despedidos por el impacto y extinción completa')
}finally{
 await browser?.close()
 await server.close()
}
