import * as T from 'three'
import {model} from './models.js'
import {defs} from './sim.js'
import {mountain,river,bridge,delta,water} from './world.js'

// Tras tocar el suelo: llamas, humo negro, un hilo gris y el casco que se desvanece.
const limit=24,out=5.4,black=9.4,gray=12.4,lifetime=14
// Quien pesa menos vuela más. top es la altura del techo, para apoyarlo al quedar dado vuelta.
const flyers={worker:{light:1,top:1.05},tank:{light:.45,top:1.25}},gravity=11
const sizes={tank:1,worker:.85,heli:1.3,plane:2.1,drone:.55,boat:1.12,mortar:.52,bridge:1.35}
const slots=74
const slab=new T.BoxGeometry(1,1,1)
function remains(kind,material){
 if(kind==='bridge'){
  const rubble=new T.Group()
  for(let j=0;j<6;j++){
   const block=new T.Mesh(slab,material)
   block.scale.set(1.6,.28,.78)
   block.position.set(.42*Math.sin(j*2),.12+j%2*.2,(j-2.5)*.61)
   block.rotation.set(j*.08,.38*Math.sin(j*7),.23*Math.cos(j*3))
   rubble.add(block)
  }
  return rubble
 }
 if(kind==='mortar'){
  const tube=model('gunner',0).getObjectByName('mortero')
  tube.removeFromParent()
  tube.position.set(0,0,0)
  tube.visible=true
  tube.scale.setScalar(.85)
  return tube
 }
 const mesh=model(kind,0)
 if(kind==='boat')mesh.userData.sail(0,false,0)
 return mesh
}
const fade=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Sólo visual. Las geometrías siguen perteneciendo al catálogo de modelos.
// Cada plaza recicla su material y los puntos de todos los restos comparten un lote.
export function wrecks(scene){
 const fires=[],active=[],free=[]
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(limit*slots*3),3).setUsage(T.DynamicDrawUsage)
 const data=new T.BufferAttribute(new Float32Array(limit*slots*4),4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('particle',data)
 const scale={value:1}
 const points=new T.Points(geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{scale},
  vertexShader:`
   uniform float scale;
   attribute vec4 particle;
   varying vec3 params;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(scale*particle.x/max(.3,-p.z),1.,180.);
    params=particle.yzw;
   }`,
  fragmentShader:`
   varying vec3 params;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float angle=params.z;
    float heat=params.y;
    float pale=clamp(-heat-1.,0.,1.);
    if(heat>1.){
     heat-=2.;
     p.x=(p.x+.14*sin(angle+4.*p.y)*(1.-p.y))*(1.7-.65*p.y);
    }
    float edge=dot(p,p)+.13*sin(9.*p.x+angle)*cos(11.*p.y-angle);
    vec3 soot=mix(vec3(.022,.019,.016),vec3(.14,.135,.13),smoothstep(0.,1.,edge));
    soot=mix(soot,vec3(.34,.345,.35),pale);
    vec3 fire=mix(vec3(2.1,.022,.001),vec3(6.,2.7,.16),pow(max(0.,heat-.8*edge),2.4));
    gl_FragColor=vec4(heat<0.?soot:fire,params.x*(1.-smoothstep(.04,1.,edge)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 points.frustumCulled=false
 points.renderOrder=3
 points.visible=false
 scene.add(points)
 function remove(index){
  const [slot]=active.splice(index,1)
  fires.splice(index,1)
  scene.remove(slot.mesh)
  free.push(slot)
 }
 function add(e,start){
  const {kind,x,z,fromId:id}=e
  const building=defs[kind]&&!defs[kind].unit&&kind!=='bridge'&&e.team>=0
  if(!building&&!Object.hasOwn(sizes,kind))return false
  if(active.length===limit)remove(0)
  const slot=free.pop()||{char:new T.MeshStandardMaterial({
   color:0x594c41,vertexColors:true,roughness:.87,metalness:.26,
   emissive:0xff4209,alphaHash:true
  })}
  if(slot.kind!==kind){
   slot.mesh=remains(kind,slot.char)
   slot.mesh.traverse(o=>{if(o.isMesh){o.material=slot.char;o.castShadow=false}})
   slot.kind=kind
  }
  // Una explosión lo despide: altura y distancia según la fuerza y el peso.
  const force=e.from?.blast||0,flyer=force&&flyers[kind],toss=flyer?launch(e,force*flyer.light,flyer.top,force):null
  const fall=toss?toss.time:kind==='plane'?1.25:kind==='heli'?.85:kind==='drone'?.58:0
  const base=toss?0:fall?((delta?water(x,z):Math.abs(x-river(z))<4.5)&&!bridge(z)?-.45:mountain(x,z)):0
  const target=kind==='boat'?-.47:building||kind==='bridge'||kind==='mortar'?0:base+(kind==='plane'?.5:kind==='heli'?.43:kind==='drone'?.15:-.07)
  const yaw=kind==='hydro'?Math.sign(river(z)-x)*Math.PI/2:e.yaw||0
  const progress=.1+.9*(e.progress??1)
  const size=building?Math.min(2.65,defs[kind].radius*.86)*(.6+.4*progress):sizes[kind]
  Object.assign(slot,{toss,fall,target,yaw,building,progress,size})
  scene.add(slot.mesh)
  active.push(slot)
  fires.push({id,x:toss?.x??x,z:toss?.z??z,kind,start,lit:start+(fall||0)})
  return true
 }
 function launch(e,power,top,force){
  const from=e.from,d=Math.hypot(e.x-from.x,e.z-from.z)
  // Una mina estalla justo debajo: el rumbo sale de la orientación.
  const a=d>.3?Math.atan2(e.x-from.x,e.z-from.z):(e.yaw||0)+Math.PI+(e.fromId%5-2)*.3
  const rise=.7+2.9*power,time=2*Math.sqrt(2*rise/gravity),reach=1+3*power
  const x=e.x+reach*Math.sin(a),z=e.z+reach*Math.cos(a)
  const wet=(delta?water(x,z):Math.abs(x-river(z))<4.5)&&!bridge(z)
  // Con fuerza de sobra termina con las ruedas para arriba. Si no, da la vuelta entera o apenas cabecea.
  const flip=force>=1||e.fromId%2===0
  return {x,z,x0:e.x,z0:e.z,a,rise,time,top,ground:wet?-.45:mountain(x,z),turn:flip?Math.PI*(power>1.2?3:1):power>.6?Math.PI*2:0}
 }
 const spin=new T.Quaternion(),face=new T.Quaternion(),axis=new T.Vector3(),pivot=new T.Vector3(),up=new T.Vector3(0,1,0)
 // Gira alrededor de su centro mientras describe la parábola y rebota corto al caer.
 function fly(mesh,s,age,yaw){
  const {x,z,x0,z0,a,rise,time,top,ground,turn}=s,u=Math.min(1,age/time),after=Math.max(0,age-time)
  const hop=4*rise*u*(1-u)+.24*Math.abs(Math.sin(after*9))*Math.exp(-5*after)
  axis.set(Math.cos(a),0,-Math.sin(a))
  face.setFromAxisAngle(up,yaw)
  spin.setFromAxisAngle(axis,turn*u+.13*(1-Math.exp(-6*after))+(turn?0:.5*Math.sin(Math.PI*u)))
  mesh.quaternion.copy(spin).multiply(face)
  pivot.set(0,top/2,0).applyQuaternion(spin)
  mesh.position.set(x0+(x-x0)*u-pivot.x,ground*u+hop+top/2-pivot.y,z0+(z-z0)*u-pivot.z)
  return hop+ground*u
 }
 function update(t,height){
  let n=0
  scale.value=height*1.41
  for(let i=active.length-1;i>=0;i--){
   const {id,kind,start}=fires[i],age=t-start
   let {x,z}=fires[i]
   if(age>=lifetime+(active[i].fall||0)){remove(i);continue}
   const {mesh,char,toss,fall,target,yaw,building,progress,size:s}=active[i]
   const u=fall?Math.min(1,age/fall):1
   const impact=Math.max(0,age-fall)
   let y=target+(fall?(kind==='plane'?8:3.15)*(1-u*u):0)+.19*Math.sin(impact*15)*Math.exp(-6*impact)
   mesh.position.set(x,y,z)
   mesh.rotation.set(fall?-.21*u:.055,yaw+(fall?u*2.1:0),(id%2?1:-1)*(fall?.51*u:.17),'YXZ')
   mesh.scale.y=mesh.scale.x*(1-.29*fade(0,.25,impact))
   if(toss){
    y=fly(mesh,toss,age,yaw)
    const v=Math.min(1,age/fall)
    x=toss.x0+(toss.x-toss.x0)*v;z=toss.z0+(toss.z-toss.z0)*v
   }else if(building){
    // Colapso del cuerpo sin levantar los cimientos. Una obra no crece al destruirse.
    const drop=fade(0,.82,age)
    mesh.scale.y=mesh.scale.x*progress*(1-.84*drop)
    mesh.rotation.set(.07*drop,yaw,(id%2?1:-1)*.11*drop,'YXZ')
    mesh.position.y=-.17*drop
   }else if(kind==='boat'){
    const sink=fade(1.5,6.5,age)
    mesh.position.y-=sink*1.6
    mesh.rotation.z+=sink*.85
    mesh.rotation.x-=sink*.36
   }else if(kind==='mortar')mesh.rotation.z=1.15*fade(0,.3,age)
   if(fall&&!toss)mesh.userData.animate?.(start+fall*(u-.5*u*u),false)
   char.opacity=1-fade(gray,lifetime,impact)
   char.emissiveIntensity=.55*Math.exp(-9*age)+.032*(1-fade(3,black,impact))*(1+.22*Math.sin(age*19))
   const low=fall||kind==='mortar'||kind==='bridge'
   const root=building ? .38*s : kind==='boat' ? Math.max(-.45,mesh.position.y+.62) : y+(low ? .2 : .64)
   // Humo a sotavento. Primero negro y espeso; con el fuego apagado queda un hilo gris.
   const faint=fade(out+1.2,black,impact),thin=1-.34*faint,thick=.68+.24*fade(3.6,out,impact)
   for(let j=0;j<17;j++){
    const a=id*1.9+j*2.4,life=(age*.49+j/17)%1
    if(life>age*.49||j%3&&faint>=1)continue
    const r=.32*s*(1+life)*thin
    positions.setXYZ(n,x+r*Math.sin(a)+life*life*1.65,root+s*(.4+life*4.5),z+r*Math.cos(a)-life*.52)
    data.setXYZW(n++,s*(.91+life*1.82)*thin,(1-life)*thick*(j%3?1-faint:1-.18*faint)*(1-fade(gray-1.6,gray+.6,impact)),-1-faint,a+t)
   }
   // Si salió despedido, arde recién al tocar el suelo.
   const burn=(1-fade(3.6,out+.3,impact))*(toss?fade(fall-.05,fall+.4,age):1)
   if(burn>0)for(let j=0;j<23;j++){
    const a=id+j*2.4,life=(age*(1.35+.23*Math.sin(a))+j/23)%1
    const r=.52*s*(1-life*.42)
    positions.setXYZ(n,x+Math.sin(a)*r+.26*life*life,root+life*s*burn*(1.65+.57*Math.sin(a+age*4)),z+Math.cos(a)*r)
    data.setXYZW(n++,s*burn*(1.04-.69*life),.98*(1-life*life),2.93-life*.88,a+age*9)
   }
   const burst=fall&&age>=fall&&!toss?impact:age
   if(toss&&age>=fall&&impact<.6){
    // Polvareda al golpear.
    for(let j=0;j<9;j++){
     const a=id+j*.7,r=.5+2.1*(1-Math.exp(-impact*6))
     positions.setXYZ(n,x+r*Math.cos(a),toss.ground+.25+impact*.6,z+r*Math.sin(a))
     data.setXYZW(n++,.8+1.5*impact,.5*(1-impact/.6),-1.8,a)
    }
   }
   if(burst<.67){
    const power=1-burst/.67
    positions.setXYZ(n,toss?.x0??x,(toss?.6:root)+s*burst,toss?.z0??z)
    data.setXYZW(n++,s*(1.3+burst*5),power*power,power,id)
    for(let j=0;j<21;j++){
     const a=id+j*2.4,r=burst*(2.7+1.3*Math.cos(j*4))
     positions.setXYZ(n,(toss?.x0??x)+r*Math.cos(a),(toss?.6:root)+burst*(4+2*Math.sin(j*2)-7*burst),(toss?.z0??z)+r*Math.sin(a))
     data.setXYZW(n++,s*(.07+.14*power),power,.85,a)
    }
   }
  }
  points.visible=n>0
  geometry.setDrawRange(0,n)
  if(n)positions.needsUpdate=data.needsUpdate=true
 }
 return {add,update,fires}
}
