// WAV PCM mono de 24 kHz, incluidos en el HTML. El paneo se aplica en la escena.
// Lectura síncrona para que el primer disparo no espere una promesa de decodificación.
const bank=import.meta.glob(['./sonidos/*.wav','!./sonidos/rifle.wav'],{eager:true,query:'?inline',import:'default'})
function recording(ctx,url){
 const raw=atob(url.slice(url.indexOf(',')+1))
 const buffer=ctx.createBuffer(1,(raw.length-44)/2,24000),out=buffer.getChannelData(0)
 for(let i=0,j=44;i<out.length;i++,j+=2){
  const n=raw.charCodeAt(j)+256*raw.charCodeAt(j+1)
  out[i]=(n>=32768?n-65536:n)/32768
 }
 return buffer
}

// Mezcla local en coordenadas de cámara. Los avisos de interfaz quedan centrados.
export function createAudio(ctx,createRadio){
 const master=ctx.createGain(),world=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
 const bed=ctx.createGain()
 world.connect(bed).connect(master)
 const radio=createRadio?.(ctx,master,(on,alarm)=>{
  bed.gain.setTargetAtTime(on ? (alarm?.15:.4) : 1,ctx.currentTime,on ? .025 : .17)
  horn.gain.setTargetAtTime(on?.5:1,ctx.currentTime,on?.05:.2)
 })
 master.connect(limiter).connect(ctx.destination)
 limiter.threshold.value=-12
 limiter.ratio.value=6
 const loops=new Map(),hits=new Set(),buffers=new Map()
 let focus,muted=false,paused=false,nextScan=0,nextCall=ctx.currentTime+2,wind,rain,ice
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
  // El granizo repiquetea: el mismo ruido, solo agudos.
  environment.hail=sky?.hail??0
  if(environment.hail>.02){
   if(!ice){ice=breeze();ice.filter.type='highpass';ice.filter.frequency.value=5200;ice.filter.Q.value=.6}
   ramp(ice.gain.gain,.05*environment.hail*(.8+.2*Math.sin(t*9)),.12)
  }else if(ice){ramp(ice.gain.gain,0,.2);ice.src.stop(now()+1);ice=null}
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
  const url=bank['./sonidos/'+kind+'.wav']
  if(url){
   const b=recording(ctx,url)
   buffers.set(kind,b)
   return b
  }
  const duration={fire:3.7,launch:4.5,nuke:6,whistle:.8,work:.42,minigun:1.05,bird:.66,cricket:.95}[kind]||2
  const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*duration),ctx.sampleRate)
  const data=b.getChannelData(0)
  let bass=0,mid=0,rumble=0,pop=0
  const popDecay=Math.exp(-170/ctx.sampleRate)
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate,w=2*Math.PI*t,n=Math.random()*2-1
   bass+=(n-bass)*(1-Math.exp(-850/ctx.sampleRate))
   mid+=(n-mid)*(1-Math.exp(-9000/ctx.sampleRate))
   const low=bass*4,air=mid-bass,s=Math.sin
   // Fase de un tono que cae de una frecuencia a otra.
   const drop=(from,to,k)=>2*Math.PI*(to*t+(from-to)*(1-Math.exp(-k*t))/k)
   let y
   switch(kind){
    case 'fire':{
     // Soplo irregular del fuego y chasquidos breves a intervalos aleatorios.
     if(Math.random()<16/ctx.sampleRate)pop=.4+Math.random()**3*2.4
     pop*=popDecay
     y=(.45*low+.26*air)*(.78+.17*s(1.1*w)+.13*s(3.4*w)) + pop*(air+.45*n)
     break
    }
    case 'minigun':{
     // M134: 66 disparos por segundo se funden en un zumbido, sobre el silbido del motor eléctrico.
     // Después de la ráfaga queda el motor frenándose.
     const on=.06,off=.62,u=((t-on)*66%1+1)%1/66,tail=Math.max(0,t-off)
     const gun=t<on?0:t<off?1:Math.exp(-15*tail)
     const shot=t>on&&t<off?(.8*n+3*air)*Math.exp(-300*u)+.9*s(2*Math.PI*420*u)*Math.exp(-210*u):0
     const turn=t<off?620*t-31*(1-Math.exp(-20*t)):620*off-31+620*(1-Math.exp(-2.6*tail))/2.6
     const motor=(Math.min(1,t*12)*Math.exp(-4.5*tail))*(.1*s(2*Math.PI*turn)+.06*s(4*Math.PI*turn+.4*s(66*w)))
     y=shot+.12*low*gun+motor
     break
    }
    case 'boat':y=.23*s(84*w+.7*s(7*w))+.11*s(168*w)+.34*low+.26*air;break
    case 'launch':
     // Encendido y empuje que se aleja.
     y=(1.5*low+1.3*air)*Math.min(1,t*3)*Math.exp(-.75*t)*(.85+.15*s(17*w))+.35*s(drop(70,38,.8))*Math.exp(-.6*t)
     break
    case 'nuke':
     // Chasquido, golpe grave y retumbo largo.
     rumble+=(bass-rumble)*(1-Math.exp(-210/ctx.sampleRate))
     y=3*air*Math.exp(-18*t)+1.5*s(drop(75,24,3))*Math.exp(-1.1*t)+(9*rumble+.7*low)*Math.exp(-.62*t)
     break
    case 'whistle':{
     const u=t/duration
     y=u*u*(.62*s(2*Math.PI*(1950*t-690*t*t)+.5*s(31*w))+.3*air)
     break
    }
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
    case 'plane':y=(.4*s(92*w)+.28*s(97*w)+.55*low+.2*air)*(.8+.2*s(6*w));break
    case 'heli':y=(.32*s(73*w)+.65*low+.24*air)*(.22+.78*(.5+.5*s(19*w))**3);break
    case 'tank':y=.35*s(54*w+.6*s(12*w))+.22*s(108*w)+low*(.32+.18*s(24*w));break
    case 'drone':y=.24*s(164*w+1.4*s(5*w))+.13*s(333*w)+.28*air;break
    case 'work':y=(air+.35*s(830*w)+.17*s(1365*w))*Math.exp(-15*t);break
    default:{
     y=(low+.65*s(51*w+21*(1-Math.exp(-32*t))))*Math.exp(-6*t/duration)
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
  const v={src,pan,gain,filter,level,x:e.x,z:e.z,height:kind==='plane'?8:kind==='heli'||kind==='drone'?3:0}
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
 const levels={heli:.052,plane:.075,tank:.055,boat:.05,drone:.032,wind:.043,hydro:.052,nuclear:.035,factory:.026,press:.078}
 // Sonido y volumen de cada arma. Los cañones pesan más que las ametralladoras.
 const weapons={soldier:['minigun',.5],hq:['shot',.52],turret:['turret',.58],tower:['tower',.66],tank:['gun120',.64],gunner:['mortar',.76],cluster:['mortar',.9],tomahawk:['rocket',1],heli:['chain',.42],para:['rocket',.73],drone:['droneShot',.5]}
 const structures=new Set(['hq','factory','barracks','lab','tower','turret','hydro','nuclear','silo'])
 // Sirena antiaérea. Dos rotores desafinados arrancan desde grave, ululan y vuelven con eco.
 // Tiene canal propio: no la tapan los disparos ni la apaga la radio, que solo la baja un poco.
 const horn=ctx.createGain(),echo=ctx.createDelay(1),back=ctx.createGain()
 horn.connect(master)
 horn.connect(echo).connect(back).connect(master)
 echo.delayTime.value=.31
 back.gain.value=.3
 const wail={rate:.3,base:520,depth:170},yelp={rate:1.9,base:760,depth:260}
 let siren,raid=false
 function setSiren(active,critical=false){
  const mode=critical?yelp:wail
  if(siren&&active&&siren.critical!==critical){
   // Con la base al límite o un misil en vuelo, la ululación se vuelve rápida y aguda.
   siren.critical=critical
   ramp(siren.sweep.frequency,mode.rate,.15)
   ramp(siren.pitch.offset,mode.base,.15)
   ramp(siren.depth.gain,mode.depth,.15)
  }
  if(active===!!siren)return
  const t=now()
  if(!active){
   // El motor pierde vueltas mientras se apaga.
   siren.pitch.offset.cancelScheduledValues(t)
   ramp(siren.pitch.offset,170,.3)
   ramp(siren.amp.gain,0,.13)
   for(const o of siren.nodes)o.stop(t+.9)
   siren=null
   return
  }
  const pitch=ctx.createConstantSource(),sweep=ctx.createOscillator(),depth=ctx.createGain(),amp=ctx.createGain()
  const throat=ctx.createBiquadFilter(),body=ctx.createBiquadFilter()
  // La bocina realza los medios, que también se oyen en un celular.
  throat.type='peaking';throat.frequency.value=1500;throat.Q.value=.8;throat.gain.value=9
  body.type='highpass';body.frequency.value=260
  pitch.offset.setValueAtTime(170,t)
  pitch.offset.exponentialRampToValueAtTime(mode.base,t+.75)
  sweep.frequency.value=mode.rate
  depth.gain.setValueAtTime(0,t)
  depth.gain.setTargetAtTime(mode.depth,t+.6,.25)
  sweep.connect(depth)
  const nodes=[pitch,sweep]
  for(const [ratio,level] of [[1,.6],[1.2,.42]]){
   const rotor=ctx.createOscillator(),part=ctx.createGain(),follow=ctx.createGain()
   rotor.type='sawtooth'
   rotor.frequency.value=0
   follow.gain.value=ratio
   part.gain.value=level
   pitch.connect(follow);depth.connect(follow)
   follow.connect(rotor.frequency)
   rotor.connect(part).connect(body)
   nodes.push(rotor)
  }
  body.connect(throat).connect(amp).connect(horn)
  amp.gain.value=0
  ramp(amp.gain,.17,.12)
  // Tras ocho segundos cede un poco para dejar oír la batalla, sin perderse.
  amp.gain.setTargetAtTime(.12,t+8,.8)
  for(const o of nodes)o.start()
  siren={pitch,sweep,depth,amp,nodes,critical}
 }
 function update(f,entities,waterSource,env={},mountain,fires=[],elapsed=0){
  focus=f
  if(muted||paused)return
  const alarm=entities.some(e=>e.team===0&&e.sounding&&e.hp>0)
  setSiren(alarm||raid,raid||alarm&&entities.some(e=>!e.team&&e.type==='hq'&&e.hp<=e.maxHp*.3))

  if(now()<nextScan)return
  nextScan=now()+.05
  for(const v of hits)locate(v)
  const nearby=[],keep=new Set()
  let urban=0,relief=env.relief??0
  const bank=typeof waterSource==='function'?waterSource(f.x,f.z):
   Number.isFinite(waterSource)?{x:waterSource,z:f.z}:null
  const distance=bank?Math.hypot(bank.x-f.x,bank.z-f.z):Infinity
  const water=Math.max(0,1-distance/18)
  if(mountain){
   for(const [dx,dz] of [[0,0],[7,0],[-7,0],[0,7],[0,-7]]){
    relief=Math.max(relief,Math.min(1,mountain(f.x+dx,f.z+dz)/10))
   }
  }
  function add(e){
   const dist=Math.hypot(e.x-f.x,e.z-f.z)
   if(dist<31)nearby.push({e,dist})
  }
  // Canal propio: ni una base ni un pelotón pueden expulsar el cauce de la mezcla.
  if(water>0){
   const id='river',level=(bank.calm?.24:.28)*water*(2-water)
   keep.add(id)
   let v=loops.get(id)
   if(!v){
    v=play(id,bank,level,true)
    v.kind=id
    v.src.playbackRate.value=bank.calm?.88:1
    loops.set(id,v)
   }else{v.level=level;v.x=bank.x;v.z=bank.z;locate(v)}
  }
  for(const e of entities){
   if(e.progress<1)continue
   if(structures.has(e.type))urban+=Math.max(0,1-Math.hypot(e.x-f.x,e.z-f.z)/19)*.32
   if(e.type==='factory'||e.type==='wind'||e.type==='hydro'||e.type==='nuclear')add(e)
   if(e.type==='heli'||e.type==='plane'||e.type==='drone'||(e.type==='boat'&&e.task==='move')||((e.type==='tank'||e.type==='tomahawk')&&(e.task==='move'||e.task==='attack')))add(e)
  }
  ambience(env,Math.min(1,urban),relief,water)
  nearby.sort((a,b)=>a.dist-b.dist)
  const burning=[]
  for(const fire of fires){
   const age=elapsed-(fire.lit??fire.start),dist=Math.hypot(fire.x-f.x,fire.z-f.z)
   if(age>=.18&&age<5.7&&dist<30)burning.push({fire,age,dist})
  }
  burning.sort((a,b)=>a.dist-b.dist)
  for(const {fire,age} of burning.slice(0,3)){
   const id='fire-'+fire.id
   const level=.145*Math.min(1,(age-.18)*3,(5.7-age)/1.6)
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
   const kind=e.type==='factory'&&e.queue?.length?'press':e.type==='tomahawk'?'tank':e.type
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
   // Cuanto más cerca cae, antes y más fuerte suena. Un segundo golpe grave deja el retumbo.
   const at={x:focus.x+(e.x-60)*.12,z:focus.z+(e.z-60)*.12},far=Math.min(1,Math.hypot(e.x-60,e.z-60)/57),wait=.35+1.5*far
   if(hits.size<20)play('boom',at,.62-.27*far,false,wait).src.playbackRate.value=.5-.1*far
   if(hits.size<20)play('boom',at,.34-.1*far,false,wait+.55).src.playbackRate.value=.27
   return
  }
  if(e.type==='launch'||e.type==='nuke'){
   // Se oyen en todo el mapa: conservan la dirección y pierden fuerza con la distancia.
   const dx=e.x-focus.x,dz=e.z-focus.z,d=Math.hypot(dx,dz),k=Math.min(1,14/Math.max(1,d))
   const v=play(e.type,{x:focus.x+dx*k,z:focus.z+dz*k},(e.type==='nuke'?1.15:.6)/(1+d/70))
   v.src.playbackRate.value=1
   return
  }
  if(Math.hypot(focus.x-e.x,focus.z-e.z)>40)return
  // Reservar margen para las explosiones aun durante una descarga de disparos.
  if(e.type==='destroy'){
   if(hits.size>=22)return
   if(['soldier','para','gunner','cluster','architect','engineer','geologist'].includes(e.kind)){play('impact',e,.1);return}
   play(e.kind==='mine'?'mine':'boom',e,e.kind==='drone' ? .29 : .47)
   if((e.kind==='heli'||e.kind==='plane'||e.kind==='drone')&&hits.size<22)
    play('mine',e,.34,false,e.kind==='heli' ? .85 : .58)
   return
  }
  if(hits.size>=18)return
  if(e.type==='smoke'){play('mortar',e,.3).src.playbackRate.value=.6;return}
  if(e.type==='blast'&&e.kind==='tomahawk'){play('boom',e,.62).src.playbackRate.value=e.air?1.15:.9;return}
  if(e.type==='split'){play('shot',e,.4);return}
  // Ocho estallidos seguidos: más agudos y suaves que los del mortero.
  if(e.type==='blast'&&e.kind==='bomblet'){play('mine',e,.24).src.playbackRate.value=1.75;return}
  if(e.type==='blast'){play('mine',e,.47,false,.02).src.playbackRate.value=1.3;return}
  if(e.type==='build')play('work',e,.16)
  if(e.type==='hammer'&&hits.size<12)play('work',e,.11)
  if(e.type==='shot'){
   // La energía sonora de la ráfaga se reparte entre sus disparos, con un solo impacto.
   const [kind,level]=weapons[e.weapon]||['shot',.3]
   // La muestra de la minigun ya es la ráfaga entera: suena una vez, con la primera bala.
   if(kind==='minigun'){
    if(e.round)return
    play(kind,e,level)
   }else{
   const v=play(kind,e,level/Math.sqrt(e.rounds||1))
   // El tubo del racimo es más corto y ancho: dispara más grave que el mortero.
   if(e.weapon==='cluster')v.src.playbackRate.value=.66
   }
   // La granada del mortero silba al caer; el estallido llega con su propio evento.
   if(e.flight){if(hits.size<12)play('whistle',{x:e.tx,z:e.tz},.13,false,Math.max(0,e.flight-.8)).src.playbackRate.value=1;return}
   if(!e.round&&Number.isFinite(e.tx)&&Number.isFinite(e.tz)&&hits.size<18)
    play('impact',{x:e.tx,z:e.tz},.11,false,e.weapon==='para'?.12+Math.hypot(e.tx-e.x,e.tz-e.z)*.045:.08)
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
  setSiren(false)
  radio?.stop()
  if(wind){wind.src.stop(now()+.05);wind=null}
  if(rain){rain.src.stop(now()+.05);rain=null}
  if(ice){ice.src.stop(now()+.05);ice=null}
  nextCall=now()+2
  for(const [id,v] of loops)retire(id,v)
  for(const v of hits)v.src.stop(now()+.05)
  nextScan=0
 }
 return {update,effect,tone,raid(on){raid=on},
  wake(){if(ctx.state!=='running')ctx.resume().catch(()=>{})},
  select(type){if(!muted&&!paused)radio?.select(type)},
  say(key,priority){if(!muted&&(!paused||priority===5))radio?.say(key,priority)},
  mute(value){muted=value;ramp(master.gain,value?0:1,.008);if(value)clear()},
  pause(value){paused=value;ramp(world.gain,value?0:1,.008);if(value)clear()},
  state:()=>({muted,paused,siren:!!siren,loops:loops.size,effects:hits.size,context:ctx.state,
   sources:Array.from(loops.values(),v=>v.kind),wind:!!wind,environment,radio:radio?.state()})
 }
}
