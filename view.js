import {plantSurface} from './archSurface.js'
import {fleet} from './fleet.js'
import {reflectRiver} from './river.js'
import * as T from 'three'
import {probeField} from './probes.js'
import {industry} from './industry.js'
import {wrecks} from './wrecks.js'
import {smokes} from './smoke.js'
import {weather} from './weather.js'
import {mortars} from './mortar.js'
import {rounds} from './rounds.js'
import {missiles} from './missile.js'
import {tomahawks} from './tomahawk.js'
import {fallen} from './fallen.js'
import {district} from './district.js'
import {pass} from './campana.js'
import {terrain} from './terrain.js'
import {model,modelLight} from './models.js'
import {environment,optics,profiles} from './optics.js'
import {clusterRules,defs,hidden,cover,reach as weaponReach,isSource,hammerTime,strikeRules,fallout,airborne} from './sim.js'
import {river,mountain,bridge,halfWidth,size,bases,cordillera,delta,water,crossings,pampa} from './world.js'

export const colors=['#56ffd1','#ff554d','#cc83ff']
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function createView(g){
 const canvas=document.querySelector('#world'),mini=document.querySelector('#mini')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const study=new URLSearchParams(location.search).get('perfil')
 const adaptive=new URLSearchParams(location.search).get('nitidez')==='adaptativa'
 let profile=profiles.find(p=>p.id===study)||profiles[matchMedia('(pointer:coarse)').matches?0:1]
 const neutral=study==='neutro'
 const post=optics(renderer)
 renderer.toneMapping=neutral?T.NeutralToneMapping:T.ACESFilmicToneMapping
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,1,.3,240)
 const vehicles=fleet(scene)
 const debris=wrecks(scene),climate=weather(scene),shells=mortars(scene),direct=rounds(scene),bodies=fallen(scene),nukes=missiles(scene),cruisers=tomahawks(scene),screens=smokes(scene)
 // Minas sin descubrir y tropas rivales tapadas por el humo: no se dibujan ni se pueden elegir.
 const unseen=e=>hidden(e)||g.concealed(e)
 const reach={blast:strikeRules.radius,fallout:fallout.strike.radius,time:fallout.strike.time}
 let striking=false
 const sky=new T.HemisphereLight(0xe5f7ff,0xffefce,1.8),sun=new T.DirectionalLight(0xffedcf,2.1)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-44,right:44,bottom:-44,top:44,near:1,far:180})
 sun.shadow.mapSize.set(1536,1536)
 sun.shadow.normalBias=.045
 sun.shadow.bias=-.00025
 scene.background=new T.Color(0xb9e3f0)
 scene.fog=new T.Fog(0xbadee9,30,120)
 scene.add(sky,sun,sun.target)
 // Una sola luz sin sombras para el reflejo de la baliza local.
 const beacon=new T.PointLight(0xff1608,0,9,2)
 scene.add(beacon)
 if(post.canHDR)scene.environment=environment(renderer)
 const temp=new T.Color(),dir=new T.Vector3()
 const update=terrain(scene,g.entities),urban=district(scene,g.entities,update.marks),steam=industry(scene),field=probeField(scene,urban.sources,study!=='sinSondas')
 const focus={x:pampa?bases[0].x:29,z:bases[0].z,a:.55,d:39}
 const items=new Map(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 const layer=document.querySelector('#bars'),visibleBars=[],placed=[],anchor=new T.Vector3()
 const heights={hq:10.8,factory:4,lab:4,barracks:2.6,solar:1.3,wind:7.7,hydro:2.4,nuclear:3.5,silo:3.7,mine:.3,tower:5,turret:1.49,siren:4.58,
  worker:1.15,tank:1.4,tomahawk:1.9,heli:1.2,plane:1.5,para:1.32,drone:.55,boat:2.36,bridge:1.5,soldier:1.32,gunner:1.5,cluster:1.6,architect:1.36,engineer:1.36,geologist:1.36}
 let allBars=false
 function toggleBars(on=!allBars){return allBars=on}
 function healthBar(item,active,d){
  const e=item.e
  anchor.copy(item.mesh.position)
  anchor.y+=heights[e.type]*(.1+.9*e.progress)+.19
  anchor.project(cam)
  if(Math.abs(anchor.x)>1||Math.abs(anchor.y)>1||Math.abs(anchor.z)>1)return false
  if(!item.bar){
   const bar=document.createElement('div'),fill=document.createElement('i')
   bar.dataset.entity=e.id
   fill.style.background=colors[e.team]||'#ffc871'
   bar.append(fill);layer.append(bar);item.bar=bar
  }
  const ratio=clamp(e.hp/e.maxHp,0,1),bar=item.bar
  const width=Math.round(clamp(36*Math.sqrt(39/d),24,46)*(defs[e.type].unit?1:1.48))
  const left=clamp(Math.round((anchor.x+1)*innerWidth/2-width/2),1,innerWidth-width-1)
  const frame=active?'white':ratio<=.25?'#ffbd46':''
  if(item.frame!==frame){
   bar.style.boxShadow=frame?'0 0 0 1px '+frame:'0 1px 2px #0009'
   item.frame=frame
  }
  if(item.ratio!==ratio){
   bar.firstChild.style.width=100*ratio+'%'
   item.ratio=ratio
  }
  if(item.width!==width){bar.style.width=width+'px';item.width=width}
  item.left=left;item.top=Math.max(1,Math.round((1-anchor.y)*innerHeight/2)-7)
  visibleBars.push(item)
  return true
 }
 function layoutBars(){
  // Las barras de una formación compacta se apilan sin ocultarse entre sí.
  visibleBars.sort((a,b)=>b.top-a.top)
  placed.length=0
  for(const item of visibleBars){
   const {bar,left,width}=item
   let top=item.top
   let k=0
   for(;k<placed.length;k++){
    const other=placed[k]
    if(other.y<top-8)break
    if(other.y<top+9&&left<other.left+other.width+3&&left+width+3>other.left)top=other.y-9
   }
   while(k>0&&placed[k-1].y<top)k--
   placed.splice(k,0,item)
   if(item.x!==left||item.y!==top){
    bar.style.transform='translate('+left+'px,'+top+'px)'
    item.x=left;item.y=top
   }
   if(bar.hidden)bar.hidden=false
  }
 }
 const flashGeo=new T.IcosahedronGeometry(.13)
 const ringGeo=new T.RingGeometry(.986,1.014,80).rotateX(-Math.PI/2)
 // Un solo borde graduado. El centro queda libre y el indicador no participa en pick().
 const arcSteps=144,coverageGeo=new T.RingGeometry(.8,1,arcSteps,3)
 const vertices=coverageGeo.attributes.position
 const tint=new T.BufferAttribute(new Float32Array(vertices.count*4),4)
 for(let j=0;j<vertices.count;j++){
  const row=Math.floor(j/(arcSteps+1)),angle=2*Math.PI*(j%(arcSteps+1))/arcSteps
  const radius=[.83,.983,.987,1][row]
  vertices.setXYZ(j,radius*Math.cos(angle),0,-radius*Math.sin(angle))
  tint.setXYZW(j,1,1,1,[0,.13,.87,.87][row])
 }
 coverageGeo.setAttribute('color',tint)
 const coverage=new T.Mesh(coverageGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}))
 coverage.visible=false
 scene.add(coverage)
 const zone=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xffe978,transparent:true,opacity:.86,depthWrite:false,toneMapped:false}))
 zone.position.set(pass.x,.15,pass.z)
 zone.scale.setScalar(pass.r)
 scene.add(zone)
 function showRange(type,x,z,color){
  if(type!=='turret'&&type!=='tower'&&type!=='gunner'&&type!=='cluster'&&type!=='tomahawk')return
  coverage.visible=true
  coverage.position.set(x,.145,z)
  coverage.scale.setScalar(weaponReach(type,g.weather.fog))
  coverage.material.color.set(color)
 }
 const soil=new T.DodecahedronGeometry(1),earth=new T.MeshStandardMaterial({color:0x945b36,flatShading:true})
 const effects=[],holo=new T.MeshBasicMaterial({color:0x55ffbc,transparent:true,opacity:.55})
 const flashes=[]
 function muzzle(color){
  const o=flashes.pop()||new T.Mesh(flashGeo,new T.MeshBasicMaterial({transparent:true}))
  o.material.color.setHex(color)
  o.material.opacity=1
  o.scale.setScalar(1)
  return o
 }
 function recycle(o){
  scene.remove(o)
  if(o.geometry===flashGeo&&flashes.length<128)return flashes.push(o)
  o.material.dispose()
  if(o.geometry!==ringGeo&&o.geometry!==flashGeo)o.geometry.dispose()
 }
 let ghost,shadowTime=-1,clock=0
 const sparks=new T.BufferGeometry()
 const pts=new T.BufferAttribute(new Float32Array(64*3*3*3),3)
 sparks.setAttribute('position',pts)
 const particles=new T.Points(sparks,new T.PointsMaterial({size:.15,color:0xffed93}))
 particles.frustumCulled=false
 scene.add(particles)
 function ring(color){
  const o=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color,depthWrite:false,transparent:true}))
  scene.add(o)
  return o
 }
 function effect(e,start=clock){
  update.impact(e)
  let o,duration=.6
  const c=colors[e.team]||colors[0]
  if(e.type==='jump'||e.type==='airdrop'||e.type==='landed')return
  if(e.type==='shot'&&e.weapon==='para'){
   // El cohete sale casi recto, con estela, y estalla contra el edificio.
   const d=Math.max(.01,Math.hypot(e.tx-e.x,e.tz-e.z)),r=defs[items.get(e.toId)?.e.type]?.radius||.5,k=Math.max(.2,1-r*.7/d)
   shells.fire({...e,tx:e.x+(e.tx-e.x)*k,tz:e.z+(e.tz-e.z)*k,flight:.12+d*.045,top:.35,burst:true},start)
   o=muzzle(0xffc36b)
   o.position.set(e.x-(e.tx-e.x)/d*.6,1.2,e.z-(e.tz-e.z)/d*.6)
   o.userData.size=1.1
   scene.add(o);effects.push({o,duration:.14,start})
   return
  }
  if(e.type==='lightning')return climate.bolt(start,e)
  if(e.type==='blast'&&e.kind==='tomahawk')return cruisers.blast(e,start)
  if(e.type==='split')return shells.split(e,start,clusterRules.height)
  if(e.type==='blast')return shells.blast(e,start)
  if(e.type==='nuke')return nukes.blast(e,start)
  if(e.type==='hammer'){
   // Chispas en el punto de golpe, a un paso del especialista.
   const d=Math.max(.01,Math.hypot(e.tx-e.x,e.tz-e.z))
   o=muzzle(0xffd27a)
   o.position.set(e.x+(e.tx-e.x)/d*.62,.85,e.z+(e.tz-e.z)/d*.62)
   o.userData.size=.42;duration=.13
   scene.add(o)
  }else if(e.type==='shot'&&e.weapon==='tomahawk'){
   // El misil se dibuja desde la simulación, que corrige su rumbo.
   const i=items.get(e.fromId)
   if(i)i.kick=start
   return cruisers.launch(e,start)
  }else if(e.type==='shot'&&e.flight){
   // Fogonazo hacia arriba en la boca del mortero, retroceso y proyectil en arco.
   const d=Math.max(.01,Math.hypot(e.tx-e.x,e.tz-e.z)),i=items.get(e.fromId)
   if(i)i.kick=start
   shells.fire(e.weapon==='cluster'?{...e,end:clusterRules.height}:e,start)
   o=muzzle(0xffdc9a)
   o.position.set(e.x+(e.tx-e.x)/d*.95,1.15,e.z+(e.tz-e.z)/d*.95)
   o.userData.size=1.7;duration=.12
   scene.add(o)
  }else if(e.type==='shot'){
   if(e.weapon==='soldier'&&items.has(e.fromId))items.get(e.fromId).shotAt=start
   const pos=(id,x,z)=>new T.Vector3(x,(items.get(id)?.mesh.position.y||0)+.9,z)
   const from=pos(e.fromId,e.x,e.z),to=pos(e.toId,e.tx,e.tz),spread=e.rounds>1?.5:.15,target=items.get(e.toId)?.e
   const span=Math.max(.01,Math.hypot(e.tx-e.x,e.tz-e.z))
   if(e.weapon==='tank'){
    // Boca del cañón del blindado.
    from.x+=(e.tx-e.x)/span*1.25;from.z+=(e.tz-e.z)/span*1.25;from.y+=.05
   }else if(e.weapon==='turret'){
    const a=Math.atan2(e.tx-e.x,e.tz-e.z),side=(e.round%2?1:-1)*.276
    from.x+=defs.turret.radius*(1.085*Math.sin(a)+side*Math.cos(a))
    from.z+=defs.turret.radius*(1.085*Math.cos(a)-side*Math.sin(a))
    from.y=defs.turret.radius*.621
   }else if(e.weapon==='tower'){
    // Boca de los cañones: alterna de lado y sigue la elevación hacia el blanco.
    const i=items.get(e.fromId),a=Math.atan2(e.tx-e.x,e.tz-e.z),side=e.round%2?.72:-.72
    const pitch=Math.max(-.15,Math.min(1.25,Math.atan2(to.y-3.76,Math.max(.1,Math.hypot(e.tx-e.x,e.tz-e.z)))))
    if(i){i.lift=pitch;i.shotAt=start}
    const reach=1.9*Math.cos(pitch)
    from.set(e.x+reach*Math.sin(a)+side*Math.cos(a),3.76+1.9*Math.sin(pitch),e.z+reach*Math.cos(a)-side*Math.sin(a))
   }
   for(const k of ['x','y','z'])to[k]+=(Math.random()-.5)*spread
   // El proyectil llega a la fachada o al casco, no al centro del blanco.
   to.lerp(from,Math.min(.6,(defs[target?.type]?.radius||.4)*.62/span))
   if(!['tank','turret','tower'].includes(e.weapon))from.lerp(to,Math.min(.4,.7/Math.max(.01,from.distanceTo(to))))
   direct.fire(e.weapon,from,to,start,!!defs[target?.type]?.air||target?.fall>0)
   return
  }else if(e.type==='destroy'){
   if(e.kind==='mine')shells.blast(e,start)
   else if(e.kind==='bridge'){
    // Estallidos a lo largo del tablero. Sólo arden los estribos, no el agua.
    for(let i=-3;i<=3;i++)shells.blast({x:e.x+i*5,z:e.z},start)
    for(const side of [-1,1])debris.add({...e,x:e.x+side*(halfWidth(e.z)+1),fromId:side*e.fromId},start)
   }else if(bodies.add(e,start)){
    if((e.kind==='gunner'||e.kind==='cluster')&&e.setup>=.2){
     debris.add({...e,kind:'mortar',x:e.x+.75*Math.sin(e.yaw),z:e.z+.75*Math.cos(e.yaw)},start)
    }
   }else debris.add(e,start)
   return
  }else{
   o=ring(c);o.position.set(e.x,.18,e.z)
  }
  effects.push({o,duration,start})
 }
 // Resolución adaptable. Si la placa no llega a 60 cuadros, baja un escalón de nitidez.
 // Vuelve a probar el anterior tras un rato, cada vez más espaciado si no lo sostiene.
 const steps=[1,.86,.74,.64]
 let level=0,paced=0,late=0,since=0,patience=10,strikes=0,settled=0
 function scale(){
  renderer.setPixelRatio(steps[level]*Math.min(devicePixelRatio,profile.dpr,Math.sqrt(profile.pixels/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
 }
 function pace(dt){
  // Los perfiles de detalle conservan el presupuesto completo de píxeles
  // incluso durante una batalla. Rendimiento conserva el ajuste automático.
  if(!adaptive&&profile.id!=='rendimiento')return
  // Un cuadro aislado muy largo es una pausa del sistema, no falta de placa.
  if(!(dt>0)||dt>.15)return
  // Los primeros segundos incluyen la preparación de sombreadores.
  if((settled+=dt)<3)return
  since+=dt;paced+=dt
  if(dt>.0215)late+=dt
  if(paced<.7)return
  const ratio=late/paced
  paced=late=0
  strikes=ratio>.16?strikes+1:0
  if(strikes>1&&level<steps.length-1){
   // Si recién se había subido, ese escalón todavía no se sostiene.
   if(since<4)patience=Math.min(80,patience*2)
   level++;strikes=0
  }else if(ratio<.02&&level>0&&since>patience)level--
  else return
  since=0
  scale();post.setup(profile)
 }
 function resize(){
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  scale()
  sun.shadow.mapSize.setScalar(profile.shadow)
  sun.shadow.radius=profile.shadow/1350
  shadowTime=-1
  post.setup(profile)
 }
 resize();window.addEventListener('resize',resize)
 function pointer(x,z){
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-z/innerHeight*2},cam)
 }
 function ground(x,y){
  pointer(x,y)
  return ray.ray.intersectPlane(plane,new T.Vector3())||new T.Vector3()
 }
 function pick(x,y){
  pointer(x,y)
  const list=[]
  for(const i of items.values()) if(i.mesh.visible) list.push(i.mesh)
  let o=ray.intersectObjects(list,true)[0]?.object
  while(o&&!o.userData.entity)o=o.parent
  if(o)return o.userData.entity
  const p=ground(x,y)
  return g.entities.find(e=>e.type!=='bridge'&&!unseen(e)&&Math.hypot(e.x-p.x,e.z-p.z)<=defs[e.type].radius)||
    (delta?g.entities.find(e=>e.type==='bridge'&&Math.abs(e.z-p.z)<3&&Math.abs(e.x-p.x)<21):undefined)
 }
 function project(e,offset=0){
  const p=new T.Vector3(e.x,(items.get(e.id)?.mesh.position.y||0)+offset,e.z).project(cam)
  return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}
 }
 const base=document.createElement('canvas')
 base.width=base.height=mini.width=mini.height=size*2
 const ctx=base.getContext('2d'),m=mini.getContext('2d')
 for(let x=0;x<base.width;x++)for(let z=0;z<base.height;z++){
  const h=mountain(x/2,z/2)
  ctx.fillStyle=delta?(water(x/2,z/2)?'#17648a':h>0?'#576d70':'#285840'):Math.abs(x/2-river(z/2))<4.5?(bridge(z/2)?'#85a6a2':'#2376a2'):h>0?(h>6?'#96aaa8':'#576d70'):'#234b43'
  ctx.fillRect(x,z,1,1)
 }
 function minimap(shown){
  m.drawImage(base,0,0)
  if(delta)for(const z of crossings){
   const x=river(z)
   if(g.entities.some(e=>e.type==='bridge'&&e.z===z)){
    m.fillStyle='#efd089';m.fillRect(x*2-42,z*2-4,84,8)
   }else{
    m.strokeStyle='#ff926a';m.lineWidth=3;m.beginPath()
    for(const sign of [-1,1]){m.moveTo(x*2-6,z*2-sign*6);m.lineTo(x*2+6,z*2+sign*6)}
    m.stroke()
   }
  }
  for(const z of g.zones){
   m.fillStyle='#a8f03855';m.strokeStyle='#c4ff57';m.lineWidth=2
   m.beginPath();m.arc(2*z.x,2*z.z,2*z.r,0,7);m.fill();m.stroke()
   const way=g.blow(z.until-g.time)
   m.beginPath();m.moveTo(2*z.x,2*z.z);m.lineTo(2*(z.x+way.x),2*(z.z+way.z));m.stroke()
  }
  for(const c of g.clouds)if(!c.ember){
   m.fillStyle='#d5dde088';m.beginPath();m.arc(2*c.x,2*c.z,2*cover(c,g.time),0,7);m.fill()
  }
  for(const o of g.missiles){
   const u=clamp((g.time-o.start)/(o.at-o.start),0,1)
   m.strokeStyle='#ff5a3c';m.lineWidth=2
   m.beginPath();m.arc(2*o.tx,2*o.tz,2*reach.blast,0,7);m.stroke()
   m.fillStyle='#fff';m.beginPath();m.arc(2*(o.x+(o.tx-o.x)*u),2*(o.z+(o.tz-o.z)*u),3.5,0,7);m.fill()
  }
  if(focus.viaZ!=null){
   m.save();m.strokeStyle='#ffdc62';m.lineWidth=4
   m.beginPath();m.arc(2*river(focus.viaZ),2*focus.viaZ,12,0,7);m.stroke();m.restore()
  }
  for(const e of shown){
   if(e.type==='bridge')continue
   if(e.type==='boat'){
    m.beginPath();m.arc(2*e.x,2*e.z,7,0,7)
    m.lineWidth=2;m.strokeStyle='#fff';m.stroke()
   }
   const r=e.type==='hq'?7:e.team<0||e.type==='mine'?2:defs[e.type].unit?2.6:4
   m.fillStyle=colors[e.team]||(e.type==='metal'?'#ffb87b':'#65dfff')
   m.beginPath();m.arc(2*e.x,2*e.z,r,0,7);m.fill()
   if(r===7){m.strokeStyle='white';m.stroke()}
   // El avión y los paracaidistas llevan un aro para ubicarlos de un vistazo.
   if(defs[e.type].raid){m.strokeStyle='#fff';m.lineWidth=2;m.beginPath();m.arc(2*e.x,2*e.z,e.type==='plane'?8:5,0,7);m.stroke()}
   // Las fuentes rivales llevan un núcleo amarillo para planear el corte de energía.
   if(e.team>0&&isSource(e.type)){m.fillStyle='#ffe45c';m.beginPath();m.arc(2*e.x,2*e.z,2,0,7);m.fill()}
  }
  if(g.weather.fog>.05){m.fillStyle='rgba(214,224,230,'+.2*g.weather.fog+')';m.fillRect(0,0,mini.width,mini.height)}
  m.beginPath()
  for(const [x,y] of [[0,0],[innerWidth,0],[innerWidth,innerHeight],[0,innerHeight]]){
   const p=ground(x,y);m.lineTo(p.x*2,p.z*2)
  }
  m.closePath();m.strokeStyle='white';m.lineWidth=1.6;m.stroke()
 }
 // Fase del martillazo entre 0 y 1, o -1 si no está golpeando.
 function working(e){
  return e.swing>0&&!e.path.length&&(e.task==='build'||e.task==='repair'||e.task==='assemble'||e.task==='dig'||e.task==='study'||e.task==='clean'||e.task==='disarm')?Math.min(1,e.swing/hammerTime):-1
 }
 let previousTime=0
 function draw(t,intro,selected,build,mouse,photo=false){
  zone.visible=!photo&&g.mission?.id==='cordillera'
  if(g.time<previousTime)update.resetMarks()
  previousTime=g.time
  clock=t
  let {x,z,a,d}=focus,b=.77
  if(intro){
   const k=Math.pow(Math.max(0,1-t/8),3)
   a=.6+Math.sin(t*.115)*.22-1.1*k
   d=31+32*k;b=.45+.18*k
   x=bases[0].x-6.3*Math.cos(a);z=bases[0].z+6.3*Math.sin(a)
   if(delta){x=62+19*k;z=72-19*k;d=42+39*k;b=.58+.22*k}
   if(cordillera){x+=44*k;z-=39*k;d+=12*k}
   if(pampa){x+=62*k;z-=36*k;d+=18*k}
  }
  const y=intro?2.7:1.1+Math.max(0,23-d)*.15
  cam.position.set(x+d*Math.sin(a)*Math.cos(b),y+d*Math.sin(b),z+d*Math.cos(a)*Math.cos(b))
  cam.lookAt(x,y,z);cam.updateMatrixWorld()
  // Luz visual del día, independiente de la generación solar: amanece de 5:30 a 7:30
  // y oscurece de 18 a 20, como dice el reloj.
  const h=intro?9:g.hour
  const ramp=(a,b)=>{const u=clamp((h-a)/(b-a),0,1);return u*u*(3-2*u)}
  const l=intro?1:ramp(5.5,7.6)*(1-ramp(18,20))
  const arc=clamp((h-5.5)/14.5,0,1)*Math.PI
  const low=1-Math.sin(arc),noon=neutral?0:Math.pow(1-low,6)
  const near=(at,width)=>neutral||intro?0:Math.exp(-(((h-at)/width)**2))
  const dawn=near(6.7,.85),dusk=near(18.5,1),glow=Math.max(dawn,dusk)
  const amber=neutral?0:low*low*Math.min(1,l*3)
  const night=1-l
  modelLight(l)
  const air=intro||neutral?{cloud:0,rain:0,wind:.35}:g.weather,cover=air.cloud,mist=air.fog||0
  climate.update(t,air,{x,z},l,profile.id==='rendimiento',canvas.height)
  const bolt=Math.max(climate.glow(t),1.6*nukes.glow(t))*(intro?0:1)
  renderer.toneMappingExposure=neutral?1:.99+.38*night
  scene.environmentIntensity=.48*l+.085*night
  sun.intensity=.42*night+(neutral?2.1:4.65)*l
  sky.intensity=(neutral?1.6:.73)*l+.92*night
  sky.color.setHex(0xbcd8ff).lerp(temp.setHex(0x6889cb),night)
  sky.groundColor.setHex(0xb1a394).lerp(temp.setHex(0x34466b),night)
  // Las nubes apagan el sol y sus sombras; la luz difusa cae menos. El rayo ilumina el cielo.
  sun.intensity*=1-.8*cover
  sky.intensity=sky.intensity*(1+.35*cover*l)+1.5*bolt
  scene.environmentIntensity*=1-.25*cover
  sky.color.lerp(temp.setHex(0xaab7c4),cover*l*.8)
  sun.color.setHex(neutral?0xffffff:0xffdfae).lerp(temp.setHex(0xfffaf0),noon).lerp(temp.setHex(0xff8638),Math.min(1,amber*1.9))
   .lerp(temp.setHex(0xff9c8c),dawn*.75).lerp(temp.setHex(0xff6a28),dusk*.7).lerp(temp.setHex(0x7eaaff),night*(1-.75*glow))
  // Con nubes el sol casi no llega: el color del cielo sostiene el momento del día.
  sky.color.lerp(temp.setHex(0xffa9b4),dawn*.62).lerp(temp.setHex(0xff8a50),dusk*.62)
  sky.intensity+=.5*glow+.85*night
  sun.intensity*=1+.12*noon
  scene.fog.near=d*.85;scene.fog.far=d+136-low*22-62*air.rain-18*cover
  scene.fog.color.setRGB(.54,.72,.87).lerp(temp.setRGB(.9,.55,.32),amber).lerp(temp.setRGB(.032,.067,.15),night)
  scene.fog.color.lerp(temp.setRGB(.37,.42,.47).multiplyScalar(.12+.88*l),cover*.82)
  scene.fog.color.lerp(temp.setRGB(.78,.45,.5),dawn*.55).lerp(temp.setRGB(.85,.34,.13),dusk*.55)
  // Neblina suave: se lee el terreno cercano y lo lejano se pierde de a poco.
  if(mist>0){
   scene.fog.near+=(d*.62-scene.fog.near)*mist
   scene.fog.far+=(d+52-scene.fog.far)*mist
   scene.fog.color.lerp(temp.setRGB(.6,.65,.69).multiplyScalar(.14+.86*l),.85*mist)
   sun.intensity*=1-.45*mist
  }
  if(bolt>0)scene.fog.color.lerp(temp.setRGB(.62,.7,.85),bolt*.5)
  scene.background.copy(scene.fog.color)
  if(t-shadowTime>profile.interval||shadowTime<0||Math.hypot(x-sun.target.position.x,z-sun.target.position.z)>4){
   const span=clamp(d*.91,25,65)
   Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span})
   sun.shadow.camera.updateProjectionMatrix()
   sun.target.position.set(Math.round(x),0,Math.round(z))
   dir.set(Math.cos(arc)*l+.48*night,.12+.62*(1-low)+.56*night,-.55).normalize()
   sun.position.copy(sun.target.position).addScaledVector(dir,88)
   renderer.shadowMap.needsUpdate=true;shadowTime=t
  }
  if(delta)update.setBridges(g.entities.filter(e=>e.type==='bridge').map(e=>e.z))
  // Sin sombra ni hueco en la vegetación: nada delata una mina rival sin descubrir.
  const shown=g.entities.filter(e=>!unseen(e))
  update(t,shown,l,air.wind,air.rain||0,g.time,profile.id,air.hail||0);urban(shown,l,t,g.teams,air.wind);steam(t,l,g.entities,canvas.height,g.blow)
  // Al reanudar puede cambiar el objeto incluso si se reutiliza su ID.
  // Un vehículo hackeado cambia de bando: se vuelve a armar con los colores nuevos.
  for(const [id,i] of items)if(g.byId(id)!==i.e||i.team!==i.e.team){
   if(i.mound)scene.remove(i.mound)
   i.plant?.dispose()
   i.bar?.remove()
   scene.remove(i.mesh,i.ring);i.ring.material.dispose();items.delete(id)
  }
  visibleBars.length=0
  beacon.intensity=0
  coverage.visible=false
  if(shown.length<g.entities.length){
   const seen=new Set(shown)
   for(const i of items.values())if(!seen.has(i.e)){
    i.mesh.visible=i.ring.visible=false
    if(i.bar)i.bar.hidden=true
   }
  }
  let n=0
  for(const e of shown){
   let i=items.get(e.id)
   if(!i){
    const mesh=e.type==='bridge'?new T.Group():model(e.type,e.team)
    const plant=e.type==='nuclear'?plantSurface(mesh):null
    const growth=e.type==='hq'?urban.growth(mesh,e.team):null
    mesh.userData.entity=e;field.attach(mesh);scene.add(mesh)
    i={mesh,e,team:e.team,plant,growth,parts:vehicles.prepare(mesh,e.type),ring:ring(colors[e.team]||'#ffffff')};items.set(e.id,i)
   }
   const {mesh,ring:r}=i,def=defs[e.type]
   if(i.growth){
    const team=g.teams[e.team]
    i.growth(e.progress===1?urban.levels[e.team]:0,urban.night,team.alive&&!team.dark)
   }
   if(i.plant)i.plant.userData.damageLevel.value=1-e.hp/e.maxHp
   const flying=e.type==='plane'?8.4+.15*Math.sin(t+e.id)+mountain(e.x,e.z):e.fall>0?7.6*(e.fall/airborne.fall)**1.15+mountain(e.x,e.z):def.air?3.4+.25*Math.sin(2*t+e.id)+mountain(e.x,e.z):0
   if(def.digTime){
    if(e.task==='dig'&&e.dug>0){
     if(!i.mound){i.mound=new T.Mesh(soil,earth);scene.add(i.mound)}
     const k=e.dug/def.digTime
     i.mound.visible=true
     i.mound.position.set(e.dest.x,0,e.dest.z)
     i.mound.scale.set(.65+k,.12+.65*k,.62+.8*k)
    }else if(i.mound)i.mound.visible=false
   }
   if(e.type==='worker'&&e.target&&!intro){
    const dest=g.byId(e.target)
    if(dest&&Math.hypot(e.x-dest.x,e.z-dest.z)<=defs[dest.type].radius+2){
     for(let j=0;j<3;j++){
      const u=(t*1.4+j/3+e.id*.1)%1,p=e.task==='gather'?u:1-u
      pts.setXYZ(n++,dest.x+(e.x-dest.x)*p,1+.95*Math.sin(Math.PI*p),dest.z+(e.z-dest.z)*p)
     }
    }
   }
   const boat=e.type==='boat'
   mesh.position.set(e.x,boat?-.47+.021*Math.sin(t*2.8+e.id):flying,e.z)
   if(boat)mesh.userData.sail(t,e.task==='move',e.cargo.length)
   if(e.type==='siren'){
    mesh.userData.signal(e.sounding,g.time)
    if(e.sounding&&!e.team){
     const phase=g.time*2*Math.PI
     beacon.position.set(e.x+.62*Math.sin(phase),3.65,e.z+.62*Math.cos(phase))
     beacon.intensity=10+32*(.5+.5*Math.cos(phase))
    }
   }
   if(e.type==='silo')mesh.userData.load(e.armed?1:.85*(e.queue[0]?.progress||0))
   if(e.type==='turret')mesh.userData.aim(e.yaw)
   else if(e.type==='tower'){
    // Con un blanco apunta. Sin blanco, vuelve a la elevación de espera y vigila de lado a lado.
    const busy=t-(i.shotAt??-9)<2.5,dt=Math.min(.1,Math.max(0,t-(i.seen??t))),k=1-Math.exp(-dt*(busy?14:1.6))
    const yaw=busy?e.yaw:e.yaw+.7*Math.sin(t*.45+e.id),pitch=busy?i.lift:.35
    i.seen=t
    i.turn??=yaw;i.pitch??=pitch
    i.turn+=Math.atan2(Math.sin(yaw-i.turn),Math.cos(yaw-i.turn))*k
    i.pitch+=(pitch-i.pitch)*k
    mesh.userData.aim(i.turn,i.pitch)
   }
   else mesh.rotation.y=e.type==='hydro'?Math.sign(river(e.z)-e.x)*Math.PI/2:e.team<0?e.id*2.39996:e.yaw
   mesh.scale.y=mesh.scale.x*(.1+.9*e.progress)
   mesh.visible=cam.position.distanceToSquared(mesh.position)<(intro?15500:20000)
   if(mesh.visible)mesh.userData.animate?.(e.type==='wind'?climate.turbine:t,!!e.path.length,working(e))
   if(mesh.visible&&e.type==='para')mesh.userData.chute(e.fall>0?1-e.fall/airborne.fall:1,g.time-(e.landedAt??-10),g.weather.wind,e.id)
   if(mesh.visible&&mesh.userData.spin){
    const age=t-(i.shotAt??-9)
    if(age>=0&&age<2.5)mesh.userData.spin(age,Math.min(.1,Math.max(0,t-(i.spunAt??t))))
    i.spunAt=t
   }
   if(mesh.visible&&mesh.userData.deploy){
    // El despliegue sigue a la simulación. Al plegarlo se suaviza el salto.
    const dt=Math.min(.1,Math.max(0,t-(i.seen??t))),goal=e.setup||0
    i.seen=t
    i.setup=goal>=(i.setup??goal)?goal:Math.max(goal,i.setup-dt*3)
    mesh.userData.deploy(i.setup,Math.max(0,1-(t-(i.kick??-9))/.35))
   }
   const active=!intro&&selected.includes(e.id)
   if(active&&!photo&&!build&&selected.length===1)showRange(e.type,e.x,e.z,colors[e.team])
   // Aro amarillo que late mientras dura un hackeo.
   const linked=!intro&&g.teams.some(o=>o.hijack?.link?.id===e.id)
   r.visible=active||linked
   r.material.color.set(linked?'#ffdc62':colors[e.team]||'#ffffff')
   r.position.set(e.x,.16,e.z);r.scale.setScalar(def.radius*(linked?1.5+.3*Math.sin(t*12):1.22))
   const show=!intro&&!photo&&mesh.visible&&(e.team>=0||e.type==='bridge')&&(allBars||active||e.hp<e.maxHp)&&healthBar(i,active,d)
   if(!show&&i.bar&&!i.bar.hidden)i.bar.hidden=true
  }
  sparks.setDrawRange(0,n)
  if(n)pts.needsUpdate=true
  layoutBars()
  if(ghost&&ghost.name!==build){scene.remove(ghost);ghost=null}
  if(build){
   if(!ghost){
    ghost=model(build,0);ghost.name=build
    ghost.traverse(o=>{if(o.isMesh){o.material=holo;o.castShadow=false}})
    scene.add(ghost)
   }
   const p=ground(mouse.x,mouse.y)
   ghost.position.copy(p)
   if(build==='hydro')ghost.rotation.y=Math.sign(river(p.z)-p.x)*Math.PI/2
   holo.color.set(g.canBuild(selected[0],build,p.x,p.z)?0xff5353:0x55ffbc)
   if(!photo&&!intro)showRange(build,p.x,p.z,holo.color)
  }
  for(let j=effects.length-1;j>=0;j--){
   const {o,duration,start}=effects[j],v=(t-start)/duration
   if(v>=1){recycle(o);effects.splice(j,1)}
   else{o.material.opacity=1-v;o.scale.setScalar((o.userData.size||1)*(.4+v*2.6))}
  }
  field.refresh(t,shown,dir,sun,l,profile.id==='rendimiento')
  debris.update(t,canvas.height,g.blow)
  shells.update(t,canvas.height,l,g.blow);direct.update(t,canvas.height,l,g.blow);cruisers.update(t,g.time,g.shells,canvas.height,l,g.blow);bodies.update(t)
  screens.update(t,g.time,g.clouds,canvas.height,l)
  nukes.update(t,g.time,g.missiles,g.zones,striking&&!photo?ground(mouse.x,mouse.y):null,reach,canvas.height,l,g.entities.filter(e=>e.task==='clean'&&e.swing>0),g.blow)
  // Las piezas y ambas cámaras comparten las mismas transformaciones.
  // A partir de acá solo cambian visibilidad, instancias y uniformes.
  scene.updateMatrixWorld()
  vehicles.draw(items,true)
  const auto=scene.matrixWorldAutoUpdate
  scene.matrixWorldAutoUpdate=false
  try{
   reflectRiver(renderer,scene,cam,profile,t)
   post.render(scene,cam,d)
  }finally{scene.matrixWorldAutoUpdate=auto}
  if(!intro) minimap(shown)
 }
 function quality(){profile=profiles[(profiles.indexOf(profile)+1)%profiles.length];level=0;patience=10;resize();return profile.name}
 return {pace,get sharpness(){return steps[level]},get bodies(){return bodies.bodies},get shells(){return shells.flying},get bomblets(){return shells.bombs},get cruisers(){return cruisers.flying},get rounds(){return direct.flying},get mushrooms(){return nukes.bursts},strike(on){striking=on},draw,pick,project,ground,focus,effect,impact:update.impact,renderer,quality,toggleBars,fires:debris.fires,
  get rangeRadius(){return coverage.visible?coverage.scale.x:0},
  get wreckCount(){return debris.fires.length},get allBars(){return allBars},get profile(){return profile.name}}
}
