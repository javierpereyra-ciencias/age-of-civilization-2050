// Ejecutar con node audio-check.mjs. Se mide la señal estéreo sin usar altavoces.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {build} from 'vite'

const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
try{
 const page=await browser.newPage()
 const result=await build({configFile:false,logLevel:'error',build:{lib:{entry:'audio.js',formats:['es']},write:false}})
 const source=(result[0]??result).output[0].code
 await page.route('http://audio.test/**',route=>route.fulfill(
  route.request().url().endsWith('/audio.js')
   ?{contentType:'text/javascript',body:source}
   :{contentType:'text/html',body:'<!doctype html><title>Audio</title>'}
 ))
 await page.goto('http://audio.test/')
 const cases=await page.evaluate(async()=>{
  const {createAudio}=await import('/audio.js')
  async function measure({x=70,a=0,d=39,mute=false,pause=false,shot=true,entities=[],env,riverX,fireAge=0,boom=false}={}){
   // El mismo ruido y la misma variación de tono para cada posición.
   let seed=741
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   const ctx=new OfflineAudioContext(2,48000,48000)
   const audio=createAudio(ctx)
   const camera={x:60,z:60,a,d}
   const fires=fireAge?[{id:1,x,z:60,start:0}]:[]
   audio.update(camera,entities,riverX,env,undefined,fires,fireAge)
   if(mute)audio.mute(true)
   if(pause)audio.pause(true)
   // Esperar a que se estabilicen las rampas de ganancia antes del disparo.
   const ready=ctx.suspend(.25)
   const rendering=ctx.startRendering()
   await ready
   audio.update(camera,entities,riverX,env,undefined,fires,fireAge)
   if(boom)audio.effect({type:'destroy',kind:'tank',x,z:60})
   const start=Math.round(ctx.currentTime*ctx.sampleRate)
   if(shot)audio.effect({type:'shot',x,z:60})
   await ctx.resume()
   const buffer=await rendering
   const rms=(channel,delay=0)=>{
    const samples=buffer.getChannelData(channel).subarray(start+Math.round(delay*buffer.sampleRate))
    return Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length)
   }
   const left=rms(0),right=rms(1)
   return {left,right,total:Math.hypot(left,right),after400ms:Math.hypot(rms(0,.4),rms(1,.4))}
  }
  const factory={id:1,type:'factory',team:0,x:60,z:60,progress:1,queue:[]}
  return {
   east:await measure(),west:await measure({x:50}),rotated:await measure({a:Math.PI}),
   near:await measure({x:60,d:15}),far:await measure({x:60,d:71}),
   muted:await measure({mute:true}),paused:await measure({pause:true}),
   quiet:await measure({shot:false}),wind:await measure({shot:false,env:{time:0,day:1,relief:0}}),
   idle:await measure({shot:false,entities:[factory]}),
   active:await measure({shot:false,entities:[{...factory,queue:[{}]}]}),
   boom:await measure({shot:false,boom:true}),
   fire:await measure({shot:false,fireAge:2}),
   bank:await measure({shot:false,riverX:60}),faintRiver:await measure({shot:false,riverX:72}),
   dry:await measure({shot:false,riverX:80}),westBank:await measure({shot:false,riverX:54}),
   eastBank:await measure({shot:false,riverX:66}),silentRiver:await measure({shot:false,riverX:60,mute:true}),
   fading:await measure({shot:false,fireAge:5.2}),
   ashes:await measure({shot:false,fireAge:7}),
   plain:await measure({env:{relief:0}}),mountain:await measure({env:{relief:1}})
  }
 })
 const crowd=await page.evaluate(async()=>{
  const {createAudio}=await import('/audio.js')
  const ctx=new OfflineAudioContext(2,48000,48000),audio=createAudio(ctx)
  const camera={x:65,z:80,a:0,d:25}
  const convoy=Array.from({length:14},(_,id)=>({id,type:'tank',x:65+id*.05,z:80,progress:1,task:'move'}))
  audio.update(camera,convoy,()=>({x:69,z:80,calm:true}))
  return audio.state()
 })
 assert.equal(crowd.sources.filter(k=>k==='tank').length,8)
 assert.equal(crowd.sources.filter(k=>k==='river').length,1,'El cauce conserva su canal entre motores')
 console.table(cases)
 assert.ok(cases.bank.total>.009&&cases.bank.total>cases.faintRiver.total*2&&cases.faintRiver.total>0)
 assert.ok(cases.dry.total===0&&cases.silentRiver.total<cases.bank.total*.001)
 assert.ok(cases.westBank.left>cases.westBank.right&&cases.eastBank.right>cases.eastBank.left)
 assert.ok(cases.boom.total>cases.east.total&&cases.boom.after400ms>cases.east.after400ms)
 assert.ok(cases.fire.total>cases.fading.total&&cases.fading.total>0&&cases.ashes.total===0)
 const {east,west,rotated,near,far,muted,paused}=cases
 assert.ok(east.right>east.left*1.05,'El disparo al este debe predominar a la derecha')
 assert.ok(west.left>west.right*1.05,'El disparo al oeste debe predominar a la izquierda')
 assert.ok(rotated.left>rotated.right*1.05,'Girar 180° debe invertir el paneo')
 assert.ok(near.total>far.total*1.1 && far.total>0,'Alejar el zoom debe atenuar la señal central')
 assert.ok(muted.total<east.total*.001,'El silencio debe reducir la señal al menos 60 dB')
 assert.ok(paused.total<east.total*.001,'La pausa debe reducir los efectos al menos 60 dB')
 const {quiet,wind,idle,active,plain,mountain}=cases
 assert.ok(wind.total>quiet.total+1e-6,'El viento debe producir señal incluso en el instante cero')
 assert.ok(active.total>idle.total+1e-6,'La producción debe aumentar la señal de la fábrica')
 assert.ok(mountain.after400ms>plain.after400ms+1e-7,'La reverberación de montaña debe persistir más que en la llanura')
 // Cada arma se distingue de las demás y se oye en un parlante de celular, que casi no da graves.
 const arms=await page.evaluate(async()=>{
  const {createAudio}=await import('/audio.js'),out={}
  for(const weapon of ['soldier','hq','turret','tower','tank','gunner','cluster','heli','drone','para']){
   let seed=741
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   const ctx=new OfflineAudioContext(2,48000,48000),audio=createAudio(ctx),camera={x:60,z:60,a:0,d:39}
   audio.update(camera,[])
   audio.effect({type:'shot',weapon,x:62,z:60,rounds:1})
   const src=ctx.startRendering().then(async b=>{
    const bands=[]
    for(const hz of [120,300,700,1500,3000,6000]){
     const o=new OfflineAudioContext(1,48000,48000),s=o.createBufferSource(),f=o.createBiquadFilter()
     f.type='bandpass';f.frequency.value=hz;f.Q.value=1.4
     s.buffer=b;s.connect(f).connect(o.destination);s.start()
     const d=(await o.startRendering()).getChannelData(0)
     bands.push(Math.sqrt(d.reduce((a,v)=>a+v*v,0)/d.length))
    }
    const d=b.getChannelData(0),energy=d.reduce((a,v)=>a+v*v,0),late=d.subarray(9600).reduce((a,v)=>a+v*v,0)
    return {phone:Math.hypot(...bands.slice(2)),shape:[...bands.map(v=>v/Math.hypot(...bands)),late/energy]}
   })
   out[weapon]=await src
  }
  return out
 })
 for(const [name,{phone}] of Object.entries(arms))assert.ok(phone>.004,name+' debe oírse en un celular: '+phone)
 const list=Object.entries(arms)
 list.forEach(([a,p],i)=>list.slice(i+1).forEach(([b,q])=>{
  const gap=Math.hypot(...p.shape.map((v,k)=>v-q.shape[k]))
  assert.ok(gap>.12,a+' y '+b+' suenan demasiado parecido: '+gap.toFixed(3))
 }))
 console.log('armas',Object.fromEntries(list.map(([k,v])=>[k,+v.phone.toFixed(4)])))
 // La sirena se sostiene, se oye en un celular y supera a los disparos. En crisis ulula más rápido.
 const alarms=await page.evaluate(async()=>{
  const {createAudio}=await import('/audio.js'),out={}
  for(const [name,hp,raid] of [['capital',1500],['critica',300],['misil',1500,true]]){
   const ctx=new OfflineAudioContext(1,48000*12,48000),audio=createAudio(ctx)
   const list=raid?[]:[{id:1,type:'siren',team:0,hp:220,sounding:true,x:60,z:60,progress:1},{id:2,type:'hq',team:0,hp,maxHp:1500,x:60,z:60,progress:1}]
   audio.raid?.(!!raid)
   audio.update({x:60,z:60,a:0,d:39},list)
   const b=await ctx.startRendering(),o=new OfflineAudioContext(1,48000*12,48000),q=o.createBufferSource(),f=o.createBiquadFilter()
   f.type='highpass';f.frequency.value=700;q.buffer=b;q.connect(f).connect(o.destination);q.start()
   const d=(await o.startRendering()).getChannelData(0),rms=(a,z)=>Math.sqrt(d.subarray(a*48000,z*48000).reduce((n,v)=>n+v*v,0)/((z-a)*48000))
   const raw=b.getChannelData(0);let peak=0;for(const v of raw)peak=Math.max(peak,Math.abs(v))
   out[name]={inicio:+rms(1,3).toFixed(4),sostenida:+rms(9.5,11.5).toFixed(4),pico:+peak.toFixed(3)}
  }
  return out
 })
 console.log('sirena',alarms)
 for(const [name,{inicio,sostenida,pico}] of Object.entries(alarms)){
  assert.ok(inicio>.05&&sostenida>.035,name+' debe oírse claramente')
  assert.ok(pico<.98,name+' no debe saturar')
 }
 // La M134 zumba a su cadencia: la energía de la ráfaga se repite unas 66 veces por segundo.
 const beat=await page.evaluate(async()=>{
  const {createAudio}=await import('/audio.js')
  let seed=741
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const ctx=new OfflineAudioContext(2,48000,48000),audio=createAudio(ctx)
  audio.update({x:60,z:60,a:0,d:39},[])
  for(let round=0;round<6;round++)audio.effect({type:'shot',weapon:'soldier',x:62,z:60,rounds:6,round})
  const d=(await ctx.startRendering()).getChannelData(0)
  let best=0,rate=0
  for(let hz=30;hz<=150;hz++){
   let re=0,im=0
   for(let i=7200;i<26400;i++){const p=2*Math.PI*hz*i/48000;re+=d[i]**2*Math.cos(p);im+=d[i]**2*Math.sin(p)}
   if(Math.hypot(re,im)>best){best=Math.hypot(re,im);rate=hz}
  }
  return {rate}
 })
 console.log('minigun',beat)
 assert.ok(beat.rate>=58&&beat.rate<=74,'Cadencia de la M134: '+beat.rate)
}finally{
 await browser.close()
}
