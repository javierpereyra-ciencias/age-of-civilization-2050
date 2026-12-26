import * as T from 'three'

// Lluvia en un solo lote. Cada gota es un segmento cuya posición envuelve al foco
// de la cámara, así que no hay trabajo por gota en la CPU.
const COUNT=3200,AREA=64,TOP=30
export function weather(scene){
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
  bolt(t){flash=t},
  // Un resplandor único que decae, sin parpadeo repetido.
  glow:t=>t>=flash&&t<flash+.7?Math.exp(-(t-flash)*6.5):0,
  // Reloj propio de los aerogeneradores: acelera con el viento sin saltar de ángulo.
  get turbine(){return turbine},
  update(t,sky,focus,day,light){
   const dt=Math.min(.2,Math.max(0,t-last));last=t
   turbine+=dt*(.75+.72*sky.wind)
   uniforms.fall.value=(uniforms.fall.value+dt*(.78+.25*sky.wind))%1000
   // La lluvia cae inclinada hacia donde sopla el viento.
   uniforms.heading.value.set(Math.cos(sky.heading||0),Math.sin(sky.heading||0))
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
