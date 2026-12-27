// Uso: node fps.mjs [valle|cordillera|delta] [realista|rendimiento|cinematografico] [segundos]
// Mide la cadencia real en 1080p, primero en calma y después en una batalla de 58 unidades.
// Ejecutar sin otros programas exigentes ni otras pruebas en paralelo.
import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const [map='valle',profile='realista',seconds='9']=process.argv.slice(2)
// El cuarto argumento activa una comparación a nitidez fija con el HTML indicado.
const version=process.argv[5]
const folder=version?'output/fases/'+version:'output/fps'
let seed=1974
const random=()=>version?(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296:Math.random()
globalThis.location={hash:'#'+map}
const {createGame,defs}=await import('./sim.js')
const {blocked,water,bases}=await import('./world.js')

// Se parte de una partida real de noche y con lluvia y se suman dos ejércitos enfrentados.
function battle(){
 const g=createGame(0)
 g.step(112)
 const save=g.save(),hq=save.entities.find(e=>!e.team&&e.type==='hq')
 save.entities=save.entities.filter(e=>!(defs[e.type].unit&&defs[e.type].hit))
 const roster=[['tank',14],['soldier',6],['gunner',4],['heli',3],['drone',3]]
 const enemy=[['tank',16],['soldier',4],['heli',4],['drone',4]]
 const place=(list,team,x0)=>{
  let n=0
  for(const [type,count] of list)for(let i=0;i<count;i++){
   let x,z
   do{x=x0+(n%5)*2.1*(team?1:-1);z=bases[0].z-12+Math.floor(n/5)*2.6;n++}while(blocked(x,z)||water(x,z))
   // Uno de cada tres cae como siempre. El resto resiste para sostener la carga.
   const hp=defs[type].hp*(i%3?12:1)
   save.entities.push({id:save.inner.counter++,type,team:team&&1+i%2,x,z,yaw:0,hp,maxHp:hp,progress:1,queue:[],
    task:team?'attack':'idle',target:team?hq.id:null,path:[],cool:random(),repath:0})
  }
 }
 place(roster,0,bases[0].x+15)
 place(enemy,1,bases[0].x+20)
 for(const t of save.teams.slice(1))t.wave=save.time+500
 return JSON.stringify({game:save,camera:{x:bases[0].x+15,z:bases[0].z,a:.55,d:39},groups:{}})
}
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const results=[]
try{
 for(const scene of ['calma','batalla']){
  const context=await browser.newContext({viewport:{width:1920,height:1080}}),page=await context.newPage()
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(({key,value,fixed})=>{
   if(value)localStorage.setItem(key,value)
   // Costo de CPU del cuadro completo: simulación, interfaz y envío a la placa.
   const raf=requestAnimationFrame.bind(window)
   window.cpu=[]
   let start=0,n=0
   if(fixed){
    let seed=2050
    Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
   }
   window.requestAnimationFrame=cb=>raf(t=>{const a=performance.now();cb(fixed?(start||=t)+n++*1000/60:t);window.cpu.push(performance.now()-a)})
   window.nextFrame=()=>new Promise(raf)
  },{fixed:!!version,key:'austral-partida-'+map,value:scene==='batalla'?battle():null})
  await page.goto(new URL(version?'./output/fases/'+version+'.html':'./Jugar.html',import.meta.url).href+'?perfil='+profile+'#'+map)
  await page.click(scene==='batalla'?'#resume':'#start')
  const data=await page.evaluate(async ({seconds,fixed})=>{
   const state=()=>JSON.parse(render_game_to_text())
   const gl=document.querySelector('#world').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
   // Incluye la adaptación de la nitidez, que tarda unos segundos en estabilizarse.
   for(let i=0;i<(fixed?180:420);i++)await nextFrame()
   window.cpu.length=0
   const frames=[],from=await nextFrame()
   let last=from
   while(fixed?frames.length<seconds*60:last-from<seconds*1000){const t=await nextFrame();frames.push(t-last);last=t}
   const cpu=window.cpu.slice().sort((a,b)=>a-b),s=state()
   frames.sort((a,b)=>a-b)
   const at=(list,p)=>+list[Math.min(list.length-1,Math.floor(list.length*p))].toFixed(1)
   return {fps:+(1000*frames.length/(last-from)).toFixed(1),p95:at(frames,.95),p99:at(frames,.99),max:at(frames,1),
    lentos:+(100*frames.filter(f=>f>=33).length/frames.length).toFixed(1),cpuMediana:at(cpu,.5),cpuP95:at(cpu,.95),
    unidades:s.entities.filter(e=>e.team>=0&&['tank','soldier','gunner','heli','drone'].includes(e.type)).length,
    nitidez:s.sharpness,clima:s.weather.kind,hora:s.hour,modo:s.mode,gpu:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),lienzo:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  },{seconds:Number(seconds),fixed:!!version})
  await page.screenshot({path:folder+'/'+map+'-'+scene+'.jpg',quality:80,type:'jpeg'})
  assert.deepEqual(errors,[])
  if(version)assert.equal(data.nitidez,1)
  assert.equal(data.modo,'play')
  results.push({map,profile,scene,...data})
  const {gpu,lienzo,modo,...line}=data
  console.log(map,profile,scene,JSON.stringify(line))
  await context.close()
 }
 console.log(results[0].gpu,results[0].lienzo.join('×'))
 await writeFile(folder+'/'+map+'-'+profile+'.json',JSON.stringify(results,null,1))
}finally{await browser.close()}
