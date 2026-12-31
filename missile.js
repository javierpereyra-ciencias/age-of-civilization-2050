import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'
import {fallout} from './sim.js'

// Sólo visual. La simulación decide el vuelo, el impacto y la duración de cada zona.
const trail=40,cloud=230,motes=70,zoneBudget=8*motes,spray=26,maxCleaners=8
const capacity=4*trail+3*cloud+zoneBudget+maxCleaners*spray
const lifetime=13
export function missiles(scene){
 const rockets=new Map(),bursts=[],discs=[]
 const white=new T.MeshStandardMaterial({color:0xdfe6e4,roughness:.4,metalness:.35})
 const red=new T.MeshStandardMaterial({color:0xc8452f,roughness:.5})
 const body=new T.CylinderGeometry(.3,.3,2.5,14),nose=new T.ConeGeometry(.3,.85,14),fin=new T.BoxGeometry(1.15,.55,.07)
 function rocket(){
  const root=new T.Group(),add=(geo,mat,y,turn=0)=>{
   const mesh=new T.Mesh(geo,mat)
   mesh.position.y=y;mesh.rotation.y=turn;root.add(mesh)
  }
  add(body,white,0);add(nose,red,1.67);add(fin,red,-1.05);add(fin,red,-1.05,Math.PI/2)
  return root
 }
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const data=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('particle',data)
 const scale={value:1},light={value:1}
 // particle: tamaño, opacidad, clase (0 humo, 1 a 2 fuego según su calor, 3 radiación, 4 agua) y giro.
 const points=new T.Points(geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{scale,light},
  vertexShader:`
   uniform float scale;
   attribute vec4 particle;
   varying vec3 params;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(scale*particle.x/max(.3,-p.z),1.,300.);
    params=particle.yzw;
   }`,
  fragmentShader:`
   uniform float light;
   varying vec3 params;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float edge=dot(p,p)+.14*sin(6.*p.x+params.z)*cos(7.*p.y-params.z);
    float shade=(.72+.34*(1.-smoothstep(-.7,.7,p.y)))*(.84+.24*sin(params.z*3.7));
    vec3 c=params.y<.5?vec3(.47,.43,.39)*light*shade:params.y<2.5?
     mix(vec3(1.5,.22,.02),vec3(5.,2.9,.8),clamp(params.y-1.-.4*edge,0.,1.)):params.y<3.5?vec3(.62,1.35,.16):vec3(.72,.95,1.05)*light;
    if(params.y>4.5)c=params.y>5.5?vec3(6.,4.8,2.9):vec3(.88,.92,.96)*shade*light;
    gl_FragColor=vec4(c,params.x*(1.-smoothstep(.05,1.,edge)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 points.frustumCulled=false
 points.renderOrder=4
 points.visible=false
 scene.add(points)
 const plate=new T.CircleGeometry(1,64).rotateX(-Math.PI/2)
 const edge=new T.RingGeometry(.975,1,80).rotateX(-Math.PI/2)
 const flat=(geo,color,opacity)=>{
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}))
  mesh.visible=false;scene.add(mesh)
  return mesh
 }
 // El gradiente de daño se interpola entre el centro y el borde.
 const aim=[flat(edge,0xff5a3c,.95),flat(edge,0xb6ff3a,.8)]
 const gradient=plate.clone(),tints=new Float32Array(gradient.attributes.position.count*4)
 for(let i=0;i<gradient.attributes.position.count;i++)tints.set([1,.06,.015,i?.045:.44],4*i)
 gradient.setAttribute('color',new T.BufferAttribute(tints,4))
 const danger=flat(gradient,0xffffff,1)
 danger.material.vertexColors=true
 // Recorrido previsto de la radiación con el viento actual: flecha y borde final.
 const arrow=new T.ShapeGeometry(new T.Shape([[0,-.16],[.72,-.16],[.72,-.5],[1,0],[.72,.5],[.72,.16],[0,.16]].map(p=>new T.Vector2(...p)))).rotateX(-Math.PI/2)
 const course=flat(arrow,0xffe27a,.85),finish=flat(edge,0xb6ff3a,.35)
 const landing=Array.from({length:4},()=>flat(edge,0xff5a3c,.9))
 const shock=Array.from({length:3},()=>flat(edge,0xfff0cc,.8))
 const at=new T.Vector3(),ahead=new T.Vector3(),up=new T.Vector3(0,1,0)
 // Sube casi vertical, cruza el mapa por fuera de cuadro y cae en picada.
 const path=(m,u,out)=>{
  const k=u*u*(3-2*u)
  return out.set(m.x+(m.tx-m.x)*k,1.6+46*Math.sin(Math.PI*u)**.8,m.z+(m.tz-m.z)*k)
 }
 function blast(e,start){
  if(bursts.length<3)bursts.push({x:e.x,z:e.z,start,seed:Math.abs(e.x*3.7+e.z*1.9)%6.28})
 }
 // Resplandor de 0 a 1 para iluminar el cielo durante el estallido.
 const glow=t=>bursts.reduce((n,b)=>Math.max(n,t>=b.start?Math.exp(-(t-b.start)*1.9):0),0)
 function update(t,time,flying,zones,target,sizes,height,day,cleaners=[],blow=()=>({x:0,z:0})){
  let n=0
  const put=(x,y,z,size,alpha,kind,turn)=>{
   if(n>=capacity)return
   positions.setXYZ(n,x,y,z);data.setXYZW(n++,size,alpha,kind,turn)
  }
  scale.value=height*1.41
  light.value=.22+.78*day
  for(const [m,mesh] of rockets)if(!flying.includes(m)){scene.remove(mesh);rockets.delete(m)}
  for(const mesh of landing)mesh.visible=false
  flying.slice(0,4).forEach((m,i)=>{
   if(!rockets.has(m)){const mesh=rocket();scene.add(mesh);rockets.set(m,mesh)}
   const mesh=rockets.get(m),u=Math.min(1,Math.max(0,(time-m.start)/(m.at-m.start)))
   path(m,u,mesh.position)
   path(m,Math.min(1,u+.01),ahead).sub(mesh.position)
   if(ahead.lengthSq()>1e-6)mesh.quaternion.setFromUnitVectors(up,ahead.normalize())
   for(let j=0;j<trail;j++){
    const back=u-(j+.6)*.0035
    if(back<0)break
    path(m,back,at)
    put(at.x,at.y-1.2,at.z,j<4?.9:.55+.05*j,j<4?.95:.6*(1-j/trail),j<4?2-.25*j:0,j)
   }
   landing[i].visible=true
   landing[i].position.set(m.tx,.2,m.tz)
   landing[i].scale.setScalar(sizes.blast)
   landing[i].material.opacity=.45+.5*Math.abs(Math.sin(t*5))
  })
  shock.forEach((mesh,i)=>{
   const b=bursts[i],age=b?t-b.start:-1
   mesh.visible=age>=0&&age<1.5
   if(!mesh.visible)return
   mesh.position.set(b.x,.35,b.z)
   mesh.scale.setScalar(2+22*(1-Math.exp(-age*2.2)))
   mesh.material.opacity=.85*(1-age/1.5)
  })
  for(let i=bursts.length-1;i>=0;i--){
   const {x,z,start,seed}=bursts[i],age=t-start
   if(age<0||age>=lifetime){bursts.splice(i,1);continue}
   const fade=Math.min(1,(lifetime-age)/6),rise=9.5*(1-Math.exp(-age*.75)),heat=Math.max(0,1-age/2.6)
   const kind=j=>heat>.05&&(j%3||heat>.5)?1+heat:0
   const drift=blow(age*1.5)
   // Destello local y condensación fugaz, en el mismo lote que el hongo.
   if(age<.4)put(x,1.3,z,4+age*25,(1-age/.4)**2,6,seed)
   if(age<2.1)for(let j=0;j<42;j++){
    const a=j*2.4+seed,r=(1-Math.exp(-age*2.6))*(5.4+1.2*Math.sin(j))
    put(x+r*Math.cos(a),.6+rise*(.42+.16*Math.cos(j)),z+r*Math.sin(a),2+age,.65*Math.sin(Math.PI*age/2.1),5,a)
   }
   // Anillo de polvo a ras del suelo.
   for(let j=0;j<60;j++){
    const a=seed+j*.1047,r=8.6*(1-Math.exp(-age*1.7))*(.8+.2*Math.sin(j*5))
    put(x+r*Math.cos(a),.5+.09*age,z+r*Math.sin(a),2+.13*age,.4*fade*Math.min(1,age*6),0,a)
   }
   // Columna.
   for(let j=0;j<60;j++){
    const h=(j+.5)/60,a=seed+j*2.4,r=(.75+.55*Math.abs(h-.45)*2)*(1+.03*age)
    put(x+r*Math.cos(a+age*.2)+drift.x*h,.4+rise*h,z+r*Math.sin(a+age*.2)+drift.z*h,1.9+.07*age,.55*fade,kind(j),a)
   }
   // Sombrero: un toro que gira sobre sí mismo mientras sube.
   for(let j=0;j<110;j++){
    const a=seed+j*2.4,roll=j*.77+age*1.5,big=(1.1+3.1*(1-Math.exp(-age*.8))),small=.45*big
    const r=big*.72+small*Math.cos(roll)
    const billow=.5+.5*Math.sin(5*a+age*.55)
    put(x+r*Math.cos(a)+drift.x,1.2+rise+small*Math.sin(roll)+billow,z+r*Math.sin(a)+drift.z,2.3+billow+.08*age,.62*fade,kind(j),a)
   }
  }
  // Nunca ocultar el perímetro de una zona activa. Solo se limita el polvo.
  while(discs.length<zones.length){
   const clock=flat(new T.RingGeometry(1.011,1.035,80,1,Math.PI/2).rotateX(-Math.PI/2),0xf5ffd6,.8)
   discs.push([flat(plate,0x9adf2c,.13),flat(edge,0xb6ff3a,.7),clock,flat(arrow,0xe9ff9a,.6)])
  }
  const count=Math.min(motes,Math.floor(zoneBudget/Math.max(1,zones.length)))
  const point=(mesh,p,way)=>{
   const length=Math.hypot(way.x,way.z)
   mesh.visible=length>.6
   mesh.position.set(p.x,.19,p.z)
   mesh.rotation.y=-Math.atan2(way.z,way.x)
   mesh.scale.set(length,1,1.5)
  }
  discs.forEach((pair,i)=>{
   const zone=zones[i]
   for(const mesh of pair)mesh.visible=!!zone
   if(!zone)return
   point(pair[3],zone,blow(zone.until-time))
   const duration=zone.r===fallout.leak.radius?fallout.leak.time:fallout.strike.time
   const remaining=T.MathUtils.clamp((zone.until-time)/duration,0,1)
   pair[2].geometry.setDrawRange(0,6*Math.ceil(80*remaining))
   // Se apaga durante los últimos diez segundos.
   const k=Math.min(1,Math.max(0,(zone.until-time)/10))*.75+.25
   pair[0].material.opacity=(.12+.025*Math.sin(t*1.7))*k
   pair[1].material.opacity=.7*k
   for(let k=0;k<3;k++){pair[k].position.set(zone.x,.13,zone.z);pair[k].scale.setScalar(zone.r)}
   for(let j=0;j<count;j++){
    const a=j*2.39996,r=zone.r*Math.sqrt((j+.5)/count),life=(t*.17+j*.618)%1
    put(zone.x+r*Math.cos(a+t*.03),.25+2.1*life,zone.z+r*Math.sin(a+t*.03),j%4?.17:1.5,(j%4?.85:.1)*Math.sin(Math.PI*life)*k,3,a)
   }
  })
  // Chorro en arco desde el ingeniero hacia el centro de la zona.
  for(const e of cleaners.slice(0,maxCleaners))for(let j=0;j<spray;j++){
   const u=(t*1.1+j/spray)%1,side=.55*u*Math.sin(j*4.7+e.id),reach=.5+3*u
   put(e.x+Math.sin(e.yaw)*reach+Math.cos(e.yaw)*side,.95+1.5*u-2.3*u*u,e.z+Math.cos(e.yaw)*reach-Math.sin(e.yaw)*side,.22+.85*u,.75*(1-u)+.12,4,j)
  }
  aim.forEach((mesh,i)=>{
   mesh.visible=!!target
   if(!target)return
   mesh.position.set(target.x,.22,target.z)
   mesh.scale.setScalar(i?sizes.fallout:sizes.blast)
  })
  danger.visible=course.visible=finish.visible=!!target
  if(target){
   danger.position.set(target.x,.2,target.z)
   danger.scale.setScalar(sizes.blast)
   const way=blow(sizes.time)
   point(course,target,way)
   finish.position.set(target.x+way.x,.21,target.z+way.z)
   finish.scale.setScalar(sizes.fallout)
  }
  points.visible=n>0
  geometry.setDrawRange(0,n)
  uploadActive(positions,n)
  uploadActive(data,n)
 }
 return {blast,glow,update,get bursts(){return bursts.length}}
}
