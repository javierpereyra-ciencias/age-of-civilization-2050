import * as T from 'three'
import {size} from './world.js'

// El rayo es una cinta que siempre mira a la cámara: tronco quebrado y tres ramas.
const TRUNK=26,FORKS=4,FORK=8
export function strikes(scene){
 const pieces=TRUNK+FORKS*FORK
 const position=new Float32Array(pieces*12),along=new Float32Array(pieces*12),side=new Float32Array(pieces*4),index=[]
 for(let i=0;i<pieces;i++){
  side.set([-1,1,-1,1],i*4)
  index.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(position,3))
 geometry.setAttribute('along',new T.BufferAttribute(along,3))
 geometry.setAttribute('side',new T.BufferAttribute(side,1))
 geometry.setIndex(index)
 const uniforms={power:{value:0}}
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`
  attribute vec3 along;
  attribute float side;
  varying float edge;
  void main(){
   edge=side;
   vec4 p=modelViewMatrix*vec4(position,1.);
   vec2 d=normalize((modelViewMatrix*vec4(along,0.)).xy+vec2(.0001));
   p.xy+=vec2(-d.y,d.x)*side*.24;
   gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`
  uniform float power;
  varying float edge;
  void main(){
   float r=abs(edge),core=1.-smoothstep(.1,.24,r),halo=(1.-r)*(1.-r);
   gl_FragColor=vec4((vec3(.45,.62,1.)*halo*.7+vec3(1.)*core*1.6)*power,1.);
  }`}))
 mesh.name='Rayo'
 mesh.frustumCulled=false
 mesh.visible=false
 scene.add(mesh)
 function path(at,from,to,n,wide){
  const nodes=[from]
  for(let i=1;i<=n;i++){
   const a=nodes[i-1],j=i===n?0:wide
   const b=from.clone().lerp(to,i/n).add(new T.Vector3((Math.random()-.5)*j,(Math.random()-.5)*j*.4,(Math.random()-.5)*j))
   const d=b.clone().sub(a),o=(at+i-1)*12
   for(let v=0;v<4;v++){
    const p=v<2?a:b
    position.set([p.x,p.y,p.z],o+v*3)
    along.set([d.x,d.y,d.z],o+v*3)
   }
   nodes.push(b)
  }
  return nodes
 }
 return {
  // Cae a la vista pero en las afueras del foco, del lado que marca el mapa.
  fall(focus,e){
   const a=Math.atan2(e.z-size/2,e.x-size/2),far=8+Math.hypot(e.x-size/2,e.z-size/2)*.1
   const x=focus.x+far*Math.cos(a),z=focus.z+far*Math.sin(a)
   const top=new T.Vector3(x+(Math.random()-.5)*9,36,z+(Math.random()-.5)*9)
   const nodes=path(0,top,new T.Vector3(x,0,z),TRUNK,2.6)
   for(let i=0;i<FORKS;i++){
    const from=nodes[6+i*4],b=Math.random()*Math.PI*2
    path(TRUNK+i*FORK,from,from.clone().add(new T.Vector3(Math.cos(b)*5,-6,Math.sin(b)*5)),FORK,1.1)
   }
   for(const k of ['position','along'])geometry.attributes[k].needsUpdate=true
  },
  show(power){uniforms.power.value=power;mesh.visible=power>.02}
 }
}

// Granizo: piedras que caen rápido, rebotan una vez y envuelven al foco como la lluvia.
const STONES=1500,PATCH=52
export function hailstones(scene){
 const seeds=new Float32Array(STONES*3)
 let n=9127
 for(let i=0;i<seeds.length;i++)seeds[i]=((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(seeds,3))
 const uniforms={fall:{value:0},center:{value:new T.Vector2()},lean:{value:new T.Vector2()},pixels:{value:720},light:{value:1}}
 const stones=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,
  vertexShader:`
  uniform float fall,pixels;
  uniform vec2 center,lean;
  void main(){
   float u=fract(position.y+fall*(.9+.2*fract(position.x*53.)));
   float drop=min(1.,u/.72),hop=max(0.,(u-.72)/.28);
   float y=.06+22.*(1.-drop)+5.2*hop*(1.-hop);
   vec2 p=position.xz*${PATCH.toFixed(1)};
   p=center+mod(p-center+${(PATCH/2).toFixed(1)},${PATCH.toFixed(1)})-${(PATCH/2).toFixed(1)};
   p+=lean*(drop-1.)*7.+(vec2(fract(position.x*91.),fract(position.z*67.))-.5)*1.8*hop;
   vec4 view=viewMatrix*vec4(p.x,y,p.y,1.);
   gl_Position=projectionMatrix*view;
   gl_PointSize=clamp(.085*pixels*projectionMatrix[1][1]*.5/-view.z,1.3,6.);
  }`,
  fragmentShader:`
  uniform float light;
  void main(){
   vec2 p=gl_PointCoord*2.-1.;
   float r=dot(p,p);
   if(r>1.)discard;
   gl_FragColor=vec4(vec3(.86,.93,1.)*light*(1.-.35*r-.2*p.y),.92);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}))
 stones.name='Granizo'
 stones.frustumCulled=false
 stones.visible=false
 scene.add(stones)
 return (sky,dt,focus,day,light,pixels,heading)=>{
  const hail=sky.hail||0
  stones.visible=hail>.02
  if(!stones.visible)return
  uniforms.fall.value=(uniforms.fall.value+dt*1.15)%1000
  uniforms.center.value.set(focus.x,focus.z)
  uniforms.lean.value.copy(heading).multiplyScalar(sky.wind)
  uniforms.pixels.value=pixels
  uniforms.light.value=.4+.6*day
  geometry.setDrawRange(0,Math.floor(STONES*(light?.45:1)*hail))
 }
}
