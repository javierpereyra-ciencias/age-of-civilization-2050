import bank from './voces.wav?inline'
import clips from './voces.json'

// Un canal de radio compartido. La central puede interrumpir una respuesta rutinaria.
export function createRadio(ctx,master,duck){
 const hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor()
 hp.type='highpass';hp.frequency.value=290
 lp.frequency.value=3650
 comp.threshold.value=-22;comp.ratio.value=4;comp.attack.value=.004
 hp.connect(lp).connect(comp).connect(master)
 // La alarma conserva la voz completa para que no se pierdan las consonantes.
 const alertFilter=ctx.createBiquadFilter()
 alertFilter.type='highpass';alertFilter.frequency.value=145
 alertFilter.connect(comp)
 const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.07),ctx.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.065*(1-i/samples.length)**2
 let buffer,current,last='',pending,kind,count=0,previous=-10,jokeAt=-30
 const variants=new Set()
 let queued
 const raw=Uint8Array.from(atob(bank.split(',')[1]),c=>c.charCodeAt(0))
 ctx.decodeAudioData(raw.buffer).then(b=>{
  buffer=b
  if(pending)say(...pending)
  pending=null
 }).catch(()=>console.warn('No se pudo decodificar la radio'))
 function click(){
  const s=ctx.createBufferSource()
  s.buffer=noise;s.connect(hp);s.start()
 }
 function stop(){
  pending=null
  queued=null
  if(current){
   current.src.onended=null
   current.gain.gain.setTargetAtTime(0,ctx.currentTime,.004)
   current.src.stop(ctx.currentTime+.025)
   current=null
   duck(false)
  }
 }
 const defense=key=>key==='defiendan'||key==='fuego'||/^(capital|critical|sector|approach|down)\d$/.test(key)
 function say(key,priority=1){
  if(!clips[key])return
  if(!buffer){if(!pending||priority>=pending[1])pending=[key,priority];return}
  if(current&&priority<=current.priority){
   if(key===current.request||priority<2||key==='warning'&&defense(current.request))return
   // Una única respuesta reciente. Las órdenes nuevas reemplazan a las viejas.
   if(!queued||priority>=queued.priority)queued={key,priority,expires:ctx.currentTime+(defense(current.request)?clips[current.request][1]+.35:2.2)}
   return
  }
  stop()
  const request=key
  if(clips[key+'2']){
   if(variants.has(key)){variants.delete(key);key+='2'}
   else variants.add(key)
  }
  last=key
  const src=ctx.createBufferSource(),gain=ctx.createGain()
  src.buffer=buffer
  const alarm=defense(request)
  gain.gain.value=alarm?1:.78
  src.connect(gain).connect(alarm?alertFilter:hp)
  current={src,gain,priority,request}
  src.onended=()=>{
   if(current?.src!==src)return
   const next=queued
   current=null;queued=null
   if(next&&ctx.currentTime<next.expires)say(next.key,next.priority)
   else{click();duck(false)}
  }
  duck(true,alarm);if(!alarm)click()
  src.start(ctx.currentTime+.045,...clips[key])
 }
 function select(type){
  const t=ctx.currentTime
  count=kind===type&&t-previous<2?count+1:1
  kind=type;previous=t
  if(type==='tomahawk')type='tank'
  if(count>=3&&t-jokeAt>20){
   count=0;jokeAt=t
   say(type==='heli'||type==='drone'?'hey':'che',3)
  }else if(type==='soldier'||type==='gunner'||type==='cluster'||type==='boat')say('tank2')
  else if(type==='architect'||type==='engineer'||type==='geologist')say('worker')
  else say(type)
 }
 return {say,select,stop,state:()=>({ready:!!buffer,last,playing:!!current,queued:queued?.key??null})}
}
