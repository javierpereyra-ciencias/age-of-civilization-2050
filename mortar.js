import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'
import {water} from './world.js'

// Sólo visual. La simulación decide cuándo y dónde cae cada proyectil.
// Humo, fuego y tierra comparten un único lote de puntos suaves.
// Las bombas de racimo llevan lotes propios, más livianos.
const limit=24,puffs=16,sparks=46,bombs=64,bombPuffs=5,bombSparks=26
const capacity=limit*(puffs+1+sparks)+bombs*(bombPuffs+1+bombSparks)
export const arcHeight=distance=>3.6+distance*.34
// Lote de puntos suaves que usan el mortero y el tiro directo.
export function cloud(scene,capacity){
 let n=0
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const data=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('particle',data)
 const scale={value:1},light={value:1}
 // particle: tamaño, opacidad, clase (0 humo, 1 tierra, 2 a 3 fuego según su calor) y giro.
 const points=new T.Points(geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{scale,light},
  vertexShader:`
   uniform float scale;
   attribute vec4 particle;
   varying vec3 params;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(scale*particle.x/max(.3,-p.z),1.,220.);
    params=particle.yzw;
   }`,
  fragmentShader:`
   uniform float light;
   varying vec3 params;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float edge=dot(p,p)+.16*sin(7.*p.x+params.z)*cos(8.*p.y-params.z);
    float shade=.75+.35*(1.-smoothstep(-.7,.7,p.y));
    vec3 c=params.y<.5?vec3(.42,.4,.37)*light*shade:params.y<1.5?vec3(.2,.145,.09)*light*shade:
     mix(vec3(2.2,.2,.01),vec3(7.,3.8,.8),clamp(params.y-2.-.5*edge,0.,1.));
    gl_FragColor=vec4(c,params.x*(1.-smoothstep(.05,1.,edge)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 points.frustumCulled=false
 points.renderOrder=3
 points.visible=false
 scene.add(points)
 return {
  begin(height,day){n=0;scale.value=height*1.41;light.value=.2+.8*day},
  put(x,y,z,size,alpha,kind,turn){
   if(n>=capacity)return
   positions.setXYZ(n,x,y,z);data.setXYZW(n++,size,alpha,kind,turn)
  },
  end(){
   points.visible=n>0
   geometry.setDrawRange(0,n)
   uploadActive(positions,n)
   uploadActive(data,n)
  }
 }
}
export function mortars(scene){
 const flying=[],bursts=[],free=[],falling=[],pops=[],spare=[]
 const small=new T.SphereGeometry(.085,10,8),orange=new T.MeshStandardMaterial({color:0xff7a1c,roughness:.5,metalness:.2})
 const body=new T.CapsuleGeometry(.075,.25,3,8).rotateX(Math.PI/2)
 const metal=new T.MeshStandardMaterial({color:0x2f352b,roughness:.45,metalness:.65})
 const smoke=cloud(scene,capacity),{put}=smoke
 const at=new T.Vector3(),ahead=new T.Vector3()
 const point=(s,u,out)=>out.set(s.x+(s.tx-s.x)*u,1.1*(1-u)+(s.end||0)*u+4*s.top*u*(1-u),s.z+(s.tz-s.z)*u)
 function fire(e,start){
  if(flying.length>=limit)return
  const shell=free.pop()||new T.Mesh(body,metal)
  scene.add(shell)
  flying.push({shell,x:e.x,z:e.z,tx:e.tx,tz:e.tz,start,flight:e.flight,top:e.top??arcHeight(Math.hypot(e.tx-e.x,e.tz-e.z)),burst:e.burst,end:e.end})
 }
 // Apertura en el aire: las bombas se abren en abanico y caen cada una en su punto.
 function split(e,start,height){
  for(const b of e.bombs){
   if(falling.length>=bombs)return
   const mesh=spare.pop()||new T.Mesh(small,orange)
   scene.add(mesh)
   falling.push({mesh,x:e.x,z:e.z,tx:b.tx,tz:b.tz,y:height,start,flight:b.flight})
  }
 }
 function blast(e,start){
  if(e.kind==='bomblet'){
   if(pops.length<bombs)pops.push({x:e.x,z:e.z,start,seed:Math.abs(e.x*7.3+e.z*3.1)%6.28})
   return
  }
  if(bursts.length<limit)bursts.push({x:e.x,z:e.z,start,mine:e.kind==='mine',dry:!water(e.x,e.z),seed:Math.abs(e.x*7.3+e.z*3.1)%6.28})
 }
 function update(t,height,day,blow){
  smoke.begin(height,day)
  const wind=(bursts.length||pops.length)&&blow?blow(1.5):{x:.25,z:0}
  for(let i=flying.length-1;i>=0;i--){
   const s=flying[i],u=(t-s.start)/s.flight
   if(u>=1||u<0){if(u>=1&&s.burst)blast({x:s.tx,z:s.tz},t);scene.remove(s.shell);free.push(s.shell);flying.splice(i,1);continue}
   point(s,u,s.shell.position)
   s.shell.lookAt(point(s,Math.min(1,u+.02),ahead))
   // Estela fina que se ensancha y se disipa, con una brasa en la cola.
   for(let j=0;j<puffs;j++){
    const back=u-(j+.5)*.017
    if(back<0)break
    point(s,back,at)
    put(at.x+j*.008,at.y+j*.01,at.z,.2+.03*j,.55*(1-j/puffs),0,j+i)
   }
   point(s,Math.max(0,u-.006),at)
   put(at.x,at.y,at.z,.2,.8,2.7,0)
  }
  for(let i=bursts.length-1;i>=0;i--){
   const {x,z,start,seed,dry,mine}=bursts[i],age=t-start
   const duration=mine?2.65:1.9
   if(age>=duration||age<0){bursts.splice(i,1);continue}
   const fade=1-age/duration
   // Polvo a ras del suelo que se abre en círculo.
   for(let j=0;j<12;j++){
    const a=seed+j*.5236,r=(mine?2.5:1.7)*(1-Math.exp(-age*5))*(.85+.15*Math.sin(j*4))
    put(x+r*Math.cos(a),.2+.25*age,z+r*Math.sin(a),(mine?.95:.5)+.75*age,(mine?.74:.42)*fade*fade,1,a)
   }
   // Columna de humo y tierra que sube y se inclina con el viento.
   for(let j=0;j<10;j++){
    const a=seed+j*2.4,h=(j+1)/10,rise=(1-Math.exp(-age*3.4))*2.3*h
    put(x+.32*Math.cos(a)*(1+age)+age*age*wind.x,.25+rise*(mine?1.45:1),z+.32*Math.sin(a)*(1+age)+age*age*wind.z,.55+.8*age+.3*h,.6*fade*Math.min(1,age*14),mine||j%3===0?1:0,a+age)
   }
   if(age<.34)for(let j=0;j<8;j++){
    const a=seed+j*2.4,k=age/.34,r=.55*Math.sqrt(k)
    put(x+r*Math.cos(a),.35+.7*k*(j%4)/3,z+r*Math.sin(a),1.15-.55*k,(1-k)*.95,3-.9*k,a)
   }
   // Al disiparse la onda inicial quedan pequeñas lenguas de fuego en tierra.
   // Reutilizan las ocho partículas del fogonazo, sin aumentar el lote.
   if(dry&&age>=.34)for(let j=0;j<8;j++){
    const a=seed+j*2.4,life=(age*2+j*.37)%1,r=.38+.19*Math.cos(j*4)
    put(x+r*Math.cos(a),.12+life*.79*fade,z+r*Math.sin(a),(.84-.35*life)*Math.sqrt(fade),.96*(1-life*life)*fade,2.9-.85*life,a+age*11)
   }
   // Terrones con su propia parábola.
   if(age<1)for(let j=0;j<16;j++){
    const a=seed+j*2.4,r=age*(1.5+1.5*Math.sin(j*3.7)**2),y=.3+age*(4.4+1.8*Math.cos(j*2.1))-7.5*age*age
    if(y>0)put(x+r*Math.cos(a),y,z+r*Math.sin(a),.09+.07*Math.abs(Math.sin(j*5)),.95,1,a)
   }
  }
  for(let i=falling.length-1;i>=0;i--){
   const s=falling[i],u=(t-s.start)/s.flight
   if(u>=1||u<0){scene.remove(s.mesh);spare.push(s.mesh);falling.splice(i,1);continue}
   const fall=(v,o)=>o.set(s.x+(s.tx-s.x)*v,s.y*(1-v*v)+.5*v*(1-v)+.1,s.z+(s.tz-s.z)*v)
   fall(u,s.mesh.position)
   for(let j=0;j<bombPuffs;j++){
    const back=u-(j+.6)*.07
    if(back<0)break
    fall(back,at);put(at.x,at.y,at.z,.14+.04*j,.5*(1-j/bombPuffs),0,j+i)
   }
   // Fogonazo de la carga que abre el proyectil.
   if(t-s.start<.12)put(s.x,s.y,s.z,1.1,.5*(1-(t-s.start)/.12),2.9,i)
  }
  for(let i=pops.length-1;i>=0;i--){
   const {x,z,start,seed}=pops[i],age=t-start
   if(age>=1.2||age<0){pops.splice(i,1);continue}
   const fade=1-age/1.2
   if(age<.24)for(let j=0;j<6;j++){
    const a=seed+j*2.4,k=age/.24,r=.42*Math.sqrt(k)
    put(x+r*Math.cos(a),.3+.5*k*(j%3)/2,z+r*Math.sin(a),.95-.4*k,(1-k)*.95,2.98-.8*k,a)
   }
   for(let j=0;j<12;j++){
    const a=seed+j*2.4,ring=j<7,r=ring?1.1*(1-Math.exp(-age*6)):.2*(1+age)
    const y=ring?.18+.2*age:.25+1.3*(1-Math.exp(-age*3.4))*(j-6)/5
    put(x+r*Math.cos(a)+age*age*wind.x,y,z+r*Math.sin(a)+age*age*wind.z,.4+.6*age,(ring?.4:.55)*fade*Math.min(1,age*14),j%2,a+age)
   }
   if(age<.5)for(let j=0;j<8;j++){
    const a=seed+j*.785,y=.2+age*3.4-7*age*age
    if(y>0)put(x+age*2.6*Math.cos(a),y,z+age*2.6*Math.sin(a),.09,.9,2.75-age,a)
   }
  }
  smoke.end()
 }
 return {fire,split,get bombs(){return falling.length},blast,update,get flying(){return flying.length}}
}
