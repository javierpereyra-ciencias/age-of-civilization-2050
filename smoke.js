import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'
import {cover} from './sim.js'

// Sólo visual. La simulación decide dónde está cada cortina, cuánto tapa y cuándo termina.
const most=14,puffs=54,capacity=most*puffs
export function smokes(scene){
 const geometry=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const data=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',positions)
 geometry.setAttribute('particle',data)
 const scale={value:1},light={value:1}
 // particle: tamaño, opacidad y giro.
 const points=new T.Points(geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{scale,light},
  vertexShader:`
   uniform float scale;
   attribute vec3 particle;
   varying vec2 params;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(scale*particle.x/max(.3,-p.z),1.,340.);
    params=particle.yz;
   }`,
  fragmentShader:`
   uniform float light;
   varying vec2 params;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float edge=dot(p,p)+.17*sin(5.*p.x+params.y)*cos(6.*p.y-params.y);
    float shade=(.62+.42*smoothstep(.8,-.8,p.y))*(.88+.17*sin(params.y*3.1));
    gl_FragColor=vec4(vec3(.6,.62,.63)*light*shade,params.x*(1.-smoothstep(.05,.8,edge)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }))
 points.frustumCulled=false
 points.renderOrder=4
 points.visible=false
 scene.add(points)
 function update(t,time,clouds,height,day){
  let n=0
  scale.value=height*1.41
  light.value=.2+.8*day
  for(const c of clouds){
   if(c.ember||n+puffs>capacity)continue
   const r=cover(c,time)
   if(r<=0)continue
   const seed=(c.start*7.1)%6.28,k=r/c.r
   for(let j=0;j<puffs;j++){
    const a=seed+j*2.39996,ring=Math.sqrt((j+.5)/puffs),slow=t*(.1+.05*Math.sin(j))
    const x=c.x+r*.9*ring*Math.cos(a+slow*.5),z=c.z+r*.9*ring*Math.sin(a+slow*.5)
    const y=.35+(j%4)*.62*k+.18*Math.sin(t*.8+j)
    positions.setXYZ(n,x,y,z)
    data.setXYZ(n++,(2.35+.6*Math.sin(j*3.3))*(.45+.55*k),.62*Math.min(1,k*1.4)*(1-.35*ring),a+slow)
   }
  }
  points.visible=n>0
  geometry.setDrawRange(0,n)
  uploadActive(positions,n)
  uploadActive(data,n)
 }
 return {update}
}
