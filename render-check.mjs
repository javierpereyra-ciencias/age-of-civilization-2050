// node render-check.mjs output/fases/base077427f.html Jugar.html
// Esta prueba lee píxeles. Ejecutar por separado de las mediciones de FPS.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {battle} from './fpsBattle.mjs'

const files=process.argv.slice(2)
assert.equal(files.length,2,'Indicá los HTML de referencia y candidato')
const dir='output/render'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const sha=data=>createHash('sha256').update(data).digest('hex')
async function measure(file,index,combat){
 const page=await browser.newPage({offline:true,viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(value=>{
  if(value)localStorage.setItem('austral-partida-valle',value)
  let seed=2050
  // El audio consume números aleatorios según el reloj físico del dispositivo.
  // Aislar la secuencia de los proyectiles en esta comparación visual.
  window.AudioContext=undefined
  Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>{if(!window.freeze){window.freeze=true;cb(0)}})
  const gl=WebGL2RenderingContext.prototype,upload=gl.bufferSubData
  gl.bufferSubData=function(target,offset,data,start=0,length=0){
   window.bytes+=(length||data.length-start)*data.BYTES_PER_ELEMENT
   return upload.apply(this,arguments)
  }
 },combat?battle():null)
 await page.goto(pathToFileURL(file).href+'?perfil=realista')
 await page.waitForSelector('body:not(.loading)',{state:'attached'})
 await page.evaluate(combat=>{
  document.querySelector(combat?'#resume':'#start').click()
  window.advanceTime(100)
 },combat)
 const report=[]
 for(const name of combat?['fuego','ruinas']:['capital','rio']){
  const {png,bytes,state}=await page.evaluate(name=>{
   if(name==='rio'){
    const mini=document.querySelector('#mini'),box=mini.getBoundingClientRect()
    mini.dispatchEvent(new PointerEvent('pointerdown',{clientX:box.x+box.width/2,clientY:box.y+box.height/2}))
   }
   if(name==='ruinas')window.advanceTime(4500)
   window.bytes=0
   for(let i=0;i<30;i++)window.advanceTime(50)
   const {audio,...state}=JSON.parse(window.render_game_to_text())
   return {png:document.querySelector('#world').toDataURL().split(',')[1],bytes:window.bytes,state}
  },name)
  assert.equal(state.mode,'play')
  assert.equal(state.sharpness,1)
  assert.ok(Number.isFinite(bytes)&&bytes>0)
  const img=Buffer.from(png,'base64')
  await writeFile(dir+'/'+index+'-'+name+'.png',img)
  report.push({name,bytes,image:sha(img),state:sha(JSON.stringify(state))})
 }
 assert.deepEqual(errors,[])
 await page.close()
 return report
}
try{
 const result=[]
 for(const [index,file] of files.entries()){
  result.push([...await measure(file,index,false),...await measure(file,index,true)])
 }
 await writeFile(dir+'/comparacion.json',JSON.stringify(result,null,2))
 for(const [i,a] of result[0].entries()){
  const b=result[1][i]
  console.log(a.name,a.bytes,b.bytes,'estado',a.state===b.state,'imagen',a.image===b.image)
  assert.equal(a.state,b.state)
  assert.ok(b.bytes<=a.bytes)
 }
 assert.deepEqual(result[1].map(r=>r.image),result[0].map(r=>r.image))
}finally{await browser.close()}
