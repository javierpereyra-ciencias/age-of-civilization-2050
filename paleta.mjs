import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage(), results={}
 const group=process.argv[2]||'realista'
 for(const scene of ['capital','puente']){
  const set={}
  for(const key of ['conceptos','previa',group]){
   const ext=key==='conceptos'?'png':'jpg'
   const buf=await readFile('comparativa/'+key+'/'+scene+'.'+ext)
   set[key]=await page.evaluate(async src=>{
    const image=new Image();image.src=src;await image.decode()
    const c=document.createElement('canvas')
    c.width=1280;c.height=720
    const ctx=c.getContext('2d')
    ctx.drawImage(image,0,0,1280,720)
    // Misma banda y mismo HUD en las capturas de las dos versiones.
    const d=ctx.getImageData(0,140,1280,350).data
    const y=[],rgb=[0,0,0],tiles=[]
    for(let j=0;j<350;j++)for(let i=0;i<1280;i++){
     const k=(j*1280+i)*4,bin=3*(Math.floor(j/70)*16+Math.floor(i/80))
     for(let p=0;p<3;p++){
      rgb[p]+=d[k+p]/(1280*350)
      tiles[bin+p]=(tiles[bin+p]||0)+d[k+p]/5600
     }
     y.push(.2126*d[k]+.7152*d[k+1]+.0722*d[k+2])
    }
    y.sort((a,b)=>a-b)
    return {rgb:rgb.map(Math.round),p10p50p90:[.1,.5,.9].map(t=>Math.round(y[t*y.length])),tiles}
   },'data:image/'+(ext==='jpg'?'jpeg':'png')+';base64,'+buf.toString('base64'))
  }
  const ref=set.conceptos.tiles
  for(const key in set){
   const d=set[key]
   d.meanAbsoluteError=+(ref.reduce((s,n,i)=>s+Math.abs(n-d.tiles[i]),0)/ref.length).toFixed(2)
   delete d.tiles
  }
  results[scene]=set
 }
 console.log(JSON.stringify(results))
 if(group==='realista')await writeFile('comparativa/paleta.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
