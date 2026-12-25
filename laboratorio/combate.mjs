import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
export async function combat(page,key,profile){
 const data=await page.evaluate(()=>{
  const gl=document.querySelector('#world').getContext('webgl2')
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const samples=[],occupancy=[],buf=new Uint8Array(4)
  const state=()=>JSON.parse(render_game_to_text())
  const start=state()
  for(let i=0;i<102;i++){
   const t=performance.now()
   advanceTime(50)
   gl.readPixels(5,5,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)
   if(i>=12)samples.push(+(performance.now()-t).toFixed(2))
   if(i%10===0){
    const e=state().entities.filter(e=>e.team>=0)
    occupancy.push([e.length,e.filter(({screen:s})=>s&&s.x>=0&&s.x<innerWidth&&s.y>=0&&s.y<innerHeight).length])
   }
  }
  const sorted=samples.slice().sort((a,b)=>a-b)
  const end=state()
  delete end.profile
  return {renderer:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),profile:start.profile,
   pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],camera:start.camera,time:start.seconds,
   occupancy,median:(sorted[44]+sorted[45])/2,p95:sorted[85],max:sorted[89],samples,end}
 })
 data.hash=createHash('sha256').update(JSON.stringify(data.end)).digest('hex')
 delete data.end
 const path='laboratorio/'+key+'-'+profile
 await writeFile(path+'.json',JSON.stringify(data,null,2))
 await page.screenshot({path:path+'.jpg',quality:94})
 console.log(path,data.profile,data.median,data.p95,data.hash)
}
