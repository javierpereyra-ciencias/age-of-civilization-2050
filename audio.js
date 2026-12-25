// Mezcla local en coordenadas de cámara. Los avisos de interfaz quedan centrados.
export function createAudio(ctx,createRadio){
 const master=ctx.createGain(),world=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 const bed=ctx.createGain()
 world.connect(bed).connect(master)
 const radio=createRadio?.(ctx,master,(on,alarm)=>bed.gain.setTargetAtTime(on ? (alarm?.15:.4) : 1,ctx.currentTime,on ? .025 : .17))
 master.connect(limiter).connect(ctx.destination)
 limiter.threshold.value=-12
 limiter.ratio.value=6
 const loops=new Map(),hits=new Set(),buffers=new Map()
 let focus,muted=false,paused=false,nextScan=0,nextCall=ctx.currentTime+2,wind,rain
 let environment={}
 const now=()=>ctx.currentTime
 const ramp=(param,value,tau=.02)=>param.setTargetAtTime(value,now(),tau)

 // Dos respuestas estéreo compartidas. Las fachadas reflejan antes que las laderas.
 const spatial=ctx.createGain()
 spatial.connect(world)
 function reflections(length,delay){
  const impulse=ctx.createBuffer(2,Math.ceil(length*ctx.sampleRate),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
   const data=impulse.getChannelData(ch)
   let noise=0,energy=0
   for(let i=Math.floor(delay*ctx.sampleRate);i<data.length;i++){
    noise=.68*noise+.32*(Math.random()*2-1)
    data[i]=noise*Math.exp(-6*(i/ctx.sampleRate-delay)/length)
    energy+=data[i]**2
   }
   const scale=.46/Math.sqrt(energy)
   for(let i=0;i<data.length;i++)data[i]*=scale
  }
  const convolver=ctx.createConvolver(),wet=ctx.createGain()
  convolver.normalize=false
  convolver.buffer=impulse
  wet.gain.value=0
  spatial.connect(convolver).connect(wet).connect(world)
  return wet.gain
 }
 const walls=reflections(.34,.019),valley=reflections(1.25,.085)

 function breeze(){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
  if(!buffers.has('air')){
   const b=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate)
   for(let ch=0;ch<2;ch++){
    const data=b.getChannelData(ch)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   buffers.set('air',b)
  }
  src.buffer=buffers.get('air')
  src.loop=true
  filter.Q.value=-4
  gain.gain.value=0
  src.connect(filter).connect(gain).connect(world)
  src.start()
  return {src,filter,gain}
 }

 function ambience(env,urban,relief,water){
  ramp(walls,.025+.32*urban+.08*water,.13)
  ramp(valley,.015+.42*relief+.09*water,.22)
  environment={urban,relief,water}
  if(!Number.isFinite(env.time))return
  const t=env.time,day=env.day??1
  // Misma oscilación que la potencia eólica, con ráfagas más breves superpuestas.
  const sky=env.weather,blow=Math.max(0,(sky?.wind??.35)-.35)
  const gust=.5+.31*Math.sin(.12*t)+.12*Math.sin(.83*t)+.07*Math.sin(1.63*t)+.75*blow
  wind??=breeze()
  ramp(wind.filter.frequency,310+820*gust+250*relief,.35)
  ramp(wind.gain.gain,(.025+.047*gust)*(1-.55*urban+.4*relief),.28)
  environment.gust=gust
  environment.rain=sky?.rain??0
  if(environment.rain>.02){
   // La lluvia es el mismo ruido con otro filtro, más brillante y constante que el viento.
   if(!rain){rain=breeze();rain.filter.type='bandpass';rain.filter.Q.value=.35}
   ramp(rain.filter.frequency,2600+1500*environment.rain,.4)
   ramp(rain.gain.gain,.085*environment.rain*(1-.25*urban),.4)
  }else if(rain){ramp(rain.gain.gain,0,.2);rain.src.stop(now()+1);rain=null}
  environment.day=day
  // Con lluvia o temporal callan los pájaros y los grillos.
  if(now()>=nextCall&&hits.size<10&&environment.rain<.15&&blow<.4){
   const angle=Math.random()*Math.PI*2
   const pos={x:focus.x+10*Math.sin(angle),z:focus.z+10*Math.cos(angle)}
   play(day>.4?'bird':'cricket',pos,(day>.4 ? .027 : .014)*(1-.75*urban))
   nextCall=now()+2+Math.random()*(day>.4?7:3)
  }
 }

 // Muestras mono originales. Los ciclos enteros permiten repetir los motores sin saltos.
 function sample(kind){
  if(buffers.has(kind))return buffers.get(kind)
  const duration={boom:2.25,fire:3.7,cannon:.65,shot:.28,rifle:.19,impact:.33,work:.42,bird:.66,cricket:.95}[kind]||2
  const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*duration),ctx.sampleRate)
  const data=b.getChannelData(0)
  let bass=0,mid=0,rumble=0,pop=0,ring=0
  const popDecay=Math.exp(-170/ctx.sampleRate),ringDecay=Math.exp(-28/ctx.sampleRate)
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate,w=2*Math.PI*t,n=Math.random()*2-1
   bass+=(n-bass)*(1-Math.exp(-850/ctx.sampleRate))
   mid+=(n-mid)*(1-Math.exp(-9000/ctx.sampleRate))
   const low=bass*4,air=mid-bass,s=Math.sin
   let y
   switch(kind){
    case 'boom':{
     // Estallido, golpe de presión, retumbo y fragmentos metálicos.
     rumble+=(bass-rumble)*(1-Math.exp(-370/ctx.sampleRate))
     if(t>.09&&t<1.1&&Math.random()<10/ctx.sampleRate)ring=.35
     ring*=ringDecay
     y=(2.6*air+low)*Math.exp(-32*t)+1.2*s(w*43+16*(1-Math.exp(-32*t)))*Math.exp(-6*t)
       +(5*rumble+.6*low)*Math.exp(-2.8*t)+ring*(air+s(720*w)+.6*s(1247*w))
     break
    }
    case 'fire':{
     // Soplo irregular del fuego y chasquidos breves a intervalos aleatorios.
     if(Math.random()<16/ctx.sampleRate)pop=.4+Math.random()**3*2.4
     pop*=popDecay
     y=(.45*low+.26*air)*(.78+.17*s(1.1*w)+.13*s(3.4*w)) + pop*(air+.45*n)
     break
    }
    case 'boat':y=.23*s(84*w+.7*s(7*w))+.11*s(168*w)+.34*low+.26*air;break
    case 'truck':y=.25*s(67*w+.54*s(8*w))+.16*s(134*w)+.35*low+.12*air;break
    case 'rifle':y=(2*air+.6*low+.35*s(178*w))*Math.exp(-36*t);break
    case 'bird':{
     const u=t%.22
     y=Math.sin(Math.PI*u/.22)**4*s(2*Math.PI*((2100+170*Math.floor(t/.22))*u+430*u*u+48*u*s(32*u)))
     break
    }
    case 'cricket':y=s(3860*w)*(.5+.5*s(24*w))**3*(.5-.5*Math.cos(3*w))**4;break
    case 'wind':y=(.42*low+.43*air)*(.55+.45*s(1.5*w))+.12*s(49*w);break
    case 'hydro':y=.55*low+.47*air+.19*s(86*w);break
    case 'nuclear':y=.27*s(50*w)+.14*s(100*w)+.42*low;break
    case 'factory':y=.32*s(62*w+.4*s(4*w))+.23*s(124*w)+.34*low;break
    case 'press':{
     const u=t%.5
     y=.32*s(95*w)+.34*low+(.9*air+.48*s(312*w)+low)*Math.exp(-21*u)+.5*air*Math.sin(Math.PI*u*2)**8
     break
    }
    case 'heli':y=(.32*s(73*w)+.65*low+.24*air)*(.22+.78*(.5+.5*s(19*w))**3);break
    case 'tank':y=.35*s(54*w+.6*s(12*w))+.22*s(108*w)+low*(.32+.18*s(24*w));break
    case 'drone':y=.24*s(164*w+1.4*s(5*w))+.13*s(333*w)+.28*air;break
    case 'river':y=(.62*low+.85*air)*(.82+.12*s(w)+.06*s(2.5*w));break
    case 'work':y=(air+.35*s(830*w)+.17*s(1365*w))*Math.exp(-15*t);break
    case 'impact':y=(1.8*air+.45*s(370*w)+low)*Math.exp(-21*t);break
    default:{
     const freq=kind==='cannon'?51:95
     y=(low+.65*s(freq*w+21*(1-Math.exp(-32*t))))*Math.exp(-6*t/duration)
       +2*air*Math.exp(-56*t)
    }
   }
   data[i]=Math.tanh(y)*Math.min(1,i/48,(data.length-i-1)/96)
  }
  buffers.set(kind,b)
  return b
 }
 function locate(v,initial=false){
  const {x,z,a,d}=focus,dx=v.x-x,dz=v.z-z,c=Math.cos(a),s=Math.sin(a)
  const side=dx*c-dz*s,depth=dx*s+dz*c
  // Acercamos el oído al punto de mira para que el campo estéreo abarque la pantalla.
  const range=Math.hypot(side,depth*.85,d*.28)
  const fade=Math.max(0,1-(range/37)**2)
  const set=(p,value)=>{if(initial)p.value=value;else ramp(p,value)}
  set(v.pan.positionX,side)
  set(v.pan.positionY,(v.height-depth*.70)*.65)
  set(v.pan.positionZ,depth*.72-d*.32)
  set(v.filter.frequency,Math.min(16000,14500/(1+(range/14)**2)))
  set(v.gain.gain,v.level*fade*fade/(1+(range/13)**2))
 }
 function play(kind,e,level,loop=false,delay=0){
  const src=ctx.createBufferSource(),pan=ctx.createPanner(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
  src.buffer=sample(kind)
  src.loop=loop
  src.playbackRate.value=.93+Math.random()*.14
  pan.panningModel='HRTF'
  pan.rolloffFactor=0
  filter.Q.value=-3
  const v={src,pan,gain,filter,level,x:e.x,z:e.z,height:kind==='heli'||kind==='drone'?3:0}
  locate(v,true)
  if(loop){const target=gain.gain.value;gain.gain.value=0;ramp(gain.gain,target,.055)}
  else hits.add(v)
  src.connect(filter).connect(pan).connect(gain).connect(spatial)
  src.onended=()=>{hits.delete(v);gain.disconnect()}
  src.start(now()+delay,loop?Math.random()*src.buffer.duration:0)
  return v
 }
 function retire(id,v){
  loops.delete(id)
  ramp(v.gain.gain,0,.025)
  v.src.stop(now()+.15)
 }
 const levels={heli:.052,tank:.055,truck:.047,boat:.05,drone:.032,river:.068,wind:.043,hydro:.052,nuclear:.035,factory:.026,press:.078}
 const structures=new Set(['hq','factory','house','lab','tower','turret','hydro','nuclear'])
 function update(f,entities,riverX,env={},mountain,fires=[],elapsed=0){
  focus=f
  if(muted||paused)return

  if(now()<nextScan)return
  nextScan=now()+.05
  for(const v of hits)locate(v)
  const nearby=[]
  let urban=0,relief=env.relief??0
  const water=Math.max(0,1-Math.abs(f.x-(riverX??Infinity))/14)
  if(mountain){
   for(const [dx,dz] of [[0,0],[7,0],[-7,0],[0,7],[0,-7]]){
    relief=Math.max(relief,Math.min(1,mountain(f.x+dx,f.z+dz)/10))
   }
  }
  function add(e){
   const dist=Math.hypot(e.x-f.x,e.z-f.z)
   if(dist<31)nearby.push({e,dist})
  }
  if(Number.isFinite(riverX))add({id:'river',type:'river',x:riverX,z:f.z})
  for(const e of entities){
   if(e.progress<1)continue
   if(structures.has(e.type))urban+=Math.max(0,1-Math.hypot(e.x-f.x,e.z-f.z)/19)*.32
   if(e.type==='factory'||e.type==='wind'||e.type==='hydro'||e.type==='nuclear')add(e)
   if(e.type==='heli'||e.type==='drone'||((e.type==='truck'||e.type==='boat')&&e.task==='move')||(e.type==='tank'&&(e.task==='move'||e.task==='attack')))add(e)
  }
  ambience(env,Math.min(1,urban),relief,water)
  nearby.sort((a,b)=>a.dist-b.dist)
  const keep=new Set()
  const burning=[]
  for(const fire of fires){
   const age=elapsed-fire.start,dist=Math.hypot(fire.x-f.x,fire.z-f.z)
   if(age<6.8&&dist<30)burning.push({fire,age,dist})
  }
  burning.sort((a,b)=>a.dist-b.dist)
  for(const {fire,age} of burning.slice(0,3)){
   const id='fire-'+fire.id
   const level=.145*Math.min(1,age*3,(6.8-age)/2)
   keep.add(id)
   let v=loops.get(id)
   if(!v){
    v=play('fire',fire,level,true)
    v.kind='fire'
    loops.set(id,v)
   }else{v.level=level;v.x=fire.x;v.z=fire.z;locate(v)}
  }
  for(const {e} of nearby.slice(0,8)){
   keep.add(e.id)
   const kind=e.type==='factory'&&e.queue?.length?'press':e.type
   let v=loops.get(e.id)
   if(v&&v.kind!==kind){retire(e.id,v);v=null}
   if(!v){
    v=play(kind,e,levels[kind],true)
    v.kind=kind
    loops.set(e.id,v)
   }else{v.x=e.x;v.z=e.z;locate(v)}
   if(kind==='wind')ramp(v.src.playbackRate,.7+.6*(environment.gust??.5),.45)
  }
  for(const [id,v] of loops)if(!keep.has(id))retire(id,v)
 }
 function effect(e){
  if(!focus||muted||paused)return
  if(e.type==='lightning'){
   // El trueno llega después del resplandor.
   if(hits.size<20)play('boom',{x:focus.x+(e.x-60)*.12,z:focus.z+(e.z-60)*.12},.3,false,.7+Math.random()*1.1).src.playbackRate.value=.42
   return
  }
  if(Math.hypot(focus.x-e.x,focus.z-e.z)>40)return
  // Reservar margen para las explosiones aun durante una descarga de disparos.
  if(e.type==='destroy'){
   if(hits.size>=22)return
   if(['soldier','gunner','architect','engineer'].includes(e.kind)){play('impact',e,.1);return}
   play('boom',e,e.kind==='drone' ? .35 : .59)
   if((e.kind==='heli'||e.kind==='drone')&&hits.size<22)
    play('cannon',e,.38,false,e.kind==='heli' ? .85 : .58)
   return
  }
  if(hits.size>=18)return
  if(e.type==='build')play('work',e,.16)
  if(e.type==='hammer'&&hits.size<12)play('work',e,.11)
  if(e.type==='shot'){
   const heavy=['tank','tower','gunner'].includes(e.weapon)
   // La energía sonora de la ráfaga se reparte entre sus disparos, con un solo impacto.
   play(heavy?'cannon':e.weapon==='soldier'?'rifle':'shot',e,(heavy ? .31 : .21)/Math.sqrt(e.rounds||1))
   if(!e.round&&Number.isFinite(e.tx)&&Number.isFinite(e.tz)&&hits.size<18)
    play('impact',{x:e.tx,z:e.tz},.15,false,.08)
  }
 }
 function tone(hz,d=.11,gain=.045,end=hz){
  if(muted)return
  const o=ctx.createOscillator(),amp=ctx.createGain(),t=now()
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
  amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+.005)
  amp.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(amp).connect(master);o.start();o.stop(t+d)
 }
 function clear(){
  radio?.stop()
  if(wind){wind.src.stop(now()+.05);wind=null}
  if(rain){rain.src.stop(now()+.05);rain=null}
  nextCall=now()+2
  for(const [id,v] of loops)retire(id,v)
  for(const v of hits)v.src.stop(now()+.05)
  nextScan=0
 }
 return {update,effect,tone,
  select(type){if(!muted&&!paused)radio?.select(type)},
  say(key,priority){if(!muted&&(!paused||priority===5))radio?.say(key,priority)},
  mute(value){muted=value;ramp(master.gain,value?0:1,.008);if(value)clear()},
  pause(value){paused=value;ramp(world.gain,value?0:1,.008);if(value)clear()},
  state:()=>({muted,paused,loops:loops.size,effects:hits.size,context:ctx.state,
   sources:Array.from(loops.values(),v=>v.kind),wind:!!wind,environment,radio:radio?.state()})
 }
}
