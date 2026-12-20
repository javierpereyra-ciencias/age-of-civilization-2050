import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const full=process.argv.includes('--1080')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const result=[]
 for(const profile of ['base','rendimiento','realista','cinematografico']){
  const page=await browser.newPage({viewport:full?{width:1920,height:1080}:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(new URL(profile==='base'?'./output/original.html':'./Jugar.html',import.meta.url).href+'?perfil='+profile)
  await page.click('#start')
  const data=await page.evaluate(async()=>{
   const state=()=>JSON.parse(render_game_to_text())
   const gl=document.querySelector('#world').getContext('webgl2')
   const ext=gl.getExtension('WEBGL_debug_renderer_info')
   const next=()=>new Promise(requestAnimationFrame)
   for(let j=0;j<45;j++)await next()
   const times=[]
   const begin=state().seconds
   let last=await next()
   for(let i=0;i<180;i++){
    const now=await next();times.push(now-last);last=now
   }
   const fps=1000*times.length/times.reduce((a,b)=>a+b)
   const sorted=[...times].sort((a,b)=>a-b)
   return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),profile:state().profile||'Original',begin,end:state().seconds,
    pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],fps:+fps.toFixed(2),p95:+sorted[170].toFixed(2),frames:times.map(n=>+n.toFixed(2))}
  })
  console.log(profile,data.profile,data.fps,data.p95)
  assert.deepEqual(errors,[])
  result.push(data)
  await page.close()
 }
 await writeFile(full?'comparativa/cadencia1080.json':'comparativa/cadencia.json',JSON.stringify(result,null,2))
}finally{await browser.close()}
