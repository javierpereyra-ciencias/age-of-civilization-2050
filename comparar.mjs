import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const kind=process.argv[2]||'realista'
const base=kind==='base',dir='comparativa/'+kind
await mkdir(dir,{recursive:true})
await mkdir('output',{recursive:true})
if(base)await writeFile('output/original.html',execFileSync('git',['show','v0.1-low-poly:Jugar.html'],{maxBuffer:4e6}))
const path=base?'output/original.html':'Jugar.html'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[]
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,900));errors.push(m.text())}})
await page.addInitScript(()=>{
 // Avance explícito. Detenemos el reloj de la aplicación antes de importar el módulo.
 window.requestAnimationFrame=()=>0
})
await page.goto(new URL(path,import.meta.url).href+'?perfil='+kind)
const report={kind,sha256:createHash('sha256').update(await readFile(path)).digest('hex'),chrome:browser.version(),samples:[],states:{}}
async function shot(name,ms){
 const state=await page.evaluate(ms=>{advanceTime(ms);return JSON.parse(render_game_to_text())},ms)
 delete state.profile
 report.states[name]={camera:state.camera,time:state.seconds,hash:createHash('sha256').update(JSON.stringify(state)).digest('hex')}
 await page.screenshot({path:dir+'/'+name+'.jpg',quality:93,animations:'disabled',timeout:12000})
 if(!base&&['capital','puente'].includes(name)){
  await page.keyboard.press('v')
  await page.evaluate(()=>advanceTime(0))
  await page.screenshot({path:dir+'/'+name+'-limpia.jpg',quality:96})
  await page.keyboard.press('v')
 }
 console.log(kind,name,report.states[name])
}
await shot('portada',9000)
await page.evaluate(()=>document.querySelector('#start').click())
await shot('capital',1000)
if(!process.argv.includes('--fast')){
 Object.assign(report,await page.evaluate(()=>{
  const gl=document.querySelector('#world').getContext('webgl2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const samples=[],buf=new Uint8Array(4)
  for(let i=0;i<35;i++){
   const t=performance.now()
   advanceTime(50)
   gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)
   if(i>=5)samples.push(+(performance.now()-t).toFixed(2))
  }
  return {samples,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
 }))
 const sorted=report.samples.slice().sort((a,b)=>a-b)
 report.median=(sorted[14]+sorted[15])/2;report.p95=sorted[28]
 console.log(report.renderer,report.median,report.p95)
}else await page.evaluate(()=>advanceTime(1750))
await page.evaluate(()=>document.querySelector('#world').dispatchEvent(new WheelEvent('wheel',{deltaY:1000*Math.log(23/39)})))
await shot('detalle',250)
async function center(x,z){
 await page.evaluate(([x,z])=>{const el=document.querySelector('#mini'),b=el.getBoundingClientRect()
 el.dispatchEvent(new PointerEvent('pointerdown',{clientX:b.left+x*b.width/120,clientY:b.top+z*b.height/120}))},[x,z])
}
await center(60,60)
await shot('puente',500)
await center(28,60)
await page.evaluate(()=>document.querySelector('#world').dispatchEvent(new WheelEvent('wheel',{deltaY:528})))
await shot('tarde',81500)
await shot('noche',30000)
await writeFile(dir+'/datos.json',JSON.stringify(report,null,2))
assert.deepEqual(errors,[])
if(!base)assert.deepEqual(report.states,JSON.parse(await readFile('comparativa/base/datos.json')).states)
}finally{await browser.close()}
