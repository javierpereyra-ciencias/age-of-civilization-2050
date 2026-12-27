import * as T from 'three'
import {size,shore} from './world.js'
import {strikes,hailstones} from './storm.js'

// Estrato bajo de niebla. El cauce y las islas quedan fijos, el vapor se desplaza.
// El ruido periódico se hornea una vez, evitando ruido procedural por píxel.
function banks(scene){
 const N=256,values=new Float32Array(N*N)
 let seed=179
 for(const cells of [4,8,16,32,64]){
  const grid=Float32Array.from({length:cells*cells},()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const get=(x,y)=>grid[(x%cells)+cells*(y%cells)]
  const ease=x=>x*x*(3-2*x)
  for(let i=0;i<values.length;i++){
   const x=i%N*cells/N,y=Math.floor(i/N)*cells/N,a=Math.floor(x),b=Math.floor(y)
   const u=ease(x-a),v=ease(y-b)
   values[i]+=((get(a,b)*(1-u)+get(a+1,b)*u)*(1-v)+(get(a,b+1)*(1-u)+get(a+1,b+1)*u)*v)*128*(4/cells)
  }
 }
 const map=new T.DataTexture(Uint8Array.from(values),N,N,T.RedFormat)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 const geo=new T.PlaneGeometry(size+60,size+60,96,96).rotateX(-Math.PI/2).translate(size/2,0,size/2)
 const pos=geo.attributes.position
 const water=Float32Array.from({length:pos.count},(_,i)=>1-T.MathUtils.smoothstep(shore(pos.getX(i),pos.getZ(i)),-2,10))
 geo.setAttribute('bank',new T.BufferAttribute(water,1))
 const uniforms={cloud:{value:map},offsetXZ:{value:new T.Vector2()},opacity:{value:0},lightLevel:{value:1}}
 const layer=new T.Mesh(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   attribute float bank;
   varying vec2 point;
   varying float density;
   uniform vec2 offsetXZ;
   void main(){
    point=position.xz;
    density=.42+.58*bank;
    vec3 p=position;
    p.y=.68+.48*bank+.31*sin(dot(point-offsetXZ,vec2(.27,.39)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform sampler2D cloud;
   uniform vec2 offsetXZ;
   uniform float opacity,lightLevel;
   varying vec2 point;
   varying float density;
   void main(){
    float f=texture2D(cloud,(point-offsetXZ)*.019).r;
    float g=texture2D(cloud,(point-offsetXZ*.68)*vec2(.043,.078)).r;
    gl_FragColor=vec4(vec3(.72,.8,.87)*lightLevel,opacity*density*smoothstep(.34,.76,f*.67+g*.33));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}))
 layer.name='Bancos de niebla'
 layer.visible=false
 scene.add(layer)
 return (sky,dt,day,heading)=>{
  layer.visible=sky.fog>0
  if(!layer.visible)return
  uniforms.offsetXZ.value.addScaledVector(heading,dt*(.15+sky.wind*.94))
  uniforms.opacity.value=.38*sky.fog
  uniforms.lightLevel.value=.17+.83*day
 }
}

// Lluvia en un solo lote. Cada gota es un segmento cuya posición envuelve al foco
// de la cámara, así que no hay trabajo por gota en la CPU.
const COUNT=3200,AREA=64,TOP=30
export function weather(scene){
 const mist=banks(scene),ray=strikes(scene),hail=hailstones(scene),center={x:size/2,z:size/2}
 const seeds=new Float32Array(COUNT*6),tail=new Float32Array(COUNT*2)
 let n=18731
 const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<COUNT;i++){
  const p=[rand(),rand(),rand()]
  seeds.set(p,i*6);seeds.set(p,i*6+3)
  tail[i*2+1]=1
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(seeds,3))
 geometry.setAttribute('tail',new T.BufferAttribute(tail,1))
 const uniforms={fall:{value:0},drift:{value:new T.Vector2()},heading:{value:new T.Vector2(1,0)},center:{value:new T.Vector2()},slant:{value:0},alpha:{value:0},tint:{value:new T.Color()}}
 const drops=new T.LineSegments(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
  attribute float tail;
  uniform float fall,slant;
  uniform vec2 center,drift,heading;
  varying float fade;
  void main(){
   float speed=.85+.3*fract(position.x*37.);
   float y=fract(position.y-fall*speed)*${TOP.toFixed(1)};
   vec2 p=position.xz*${AREA.toFixed(1)}+drift;
   // Repetición en torno al foco: la cortina acompaña a la cámara sin saltos.
   p=center+mod(p-center+${(AREA/2).toFixed(1)},${AREA.toFixed(1)})-${(AREA/2).toFixed(1)};
   vec3 world=vec3(p.x,y,p.y)+tail*vec3(-slant*heading.x,.95,-slant*heading.y);
   fade=(1.-.7*tail)*(1.-smoothstep(${(AREA*.36).toFixed(1)},${(AREA*.5).toFixed(1)},distance(p,center)));
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:`
  uniform float alpha;
  uniform vec3 tint;
  varying float fade;
  void main(){
   gl_FragColor=vec4(tint,alpha*fade);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}))
 drops.frustumCulled=false
 drops.visible=false
 scene.add(drops)
 let last=0,flash=-10,turbine=0
 return {
  bolt(t,e){flash=t;if(e)ray.fall(center,e)},
  // Un resplandor único que decae, sin parpadeo repetido.
  glow:t=>t>=flash&&t<flash+.7?Math.exp(-(t-flash)*6.5):0,
  // Reloj propio de los aerogeneradores: acelera con el viento sin saltar de ángulo.
  get turbine(){return turbine},
  update(t,sky,focus,day,light,pixels=720){
   const dt=Math.min(.2,Math.max(0,t-last));last=t
   turbine+=dt*(.75+.72*sky.wind)
   uniforms.fall.value=(uniforms.fall.value+dt*(.78+.25*sky.wind))%1000
   // La lluvia cae inclinada hacia donde sopla el viento.
   uniforms.heading.value.set(Math.cos(sky.heading||0),Math.sin(sky.heading||0))
   mist(sky,dt,day,uniforms.heading.value)
   Object.assign(center,focus)
   hail(sky,dt,focus,day,light,pixels,uniforms.heading.value)
   ray.show(t>=flash&&t<flash+.55&&sky.rain>0?Math.exp(-(t-flash)*5):0)
   uniforms.drift.value.addScaledVector(uniforms.heading.value,dt*sky.wind*7.5)
   uniforms.slant.value=sky.wind*.53
   uniforms.center.value.set(focus.x,focus.z)
   uniforms.alpha.value=(.24+.3*day)*Math.min(1,sky.rain*1.5)
   uniforms.tint.value.setRGB(.5,.6,.72).multiplyScalar(.55+.75*day)
   geometry.setDrawRange(0,2*Math.floor(COUNT*(light?.45:1)*sky.rain))
   drops.visible=sky.rain>.02
  }
 }
}
