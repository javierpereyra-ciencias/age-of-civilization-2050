import * as T from 'three'
import {river} from './world.js'

// Chorros de vapor en coordenadas del mundo, cooperan con la prueba de profundidad.
export function industry(scene){
 const vertexShader=`
 attribute vec2 plume;
 varying float alpha;
 uniform float scale;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=scale*plume.x/max(1.,-eye.z);
  alpha=plume.y;
 }`
 const fragmentShader=`
 varying float alpha;
 uniform float daylight;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  float dust=.77+.12*sin(p.y*11.+p.x*7.)+.1*cos(p.x*19.-p.y*3.);
  gl_FragColor=vec4(mix(vec3(.09,.12,.17),vec3(.82,.83,.84),daylight),alpha*dust*(1.-smoothstep(.0,1.,d)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
 const uniforms={scale:{value:1},daylight:{value:1}}
 const geo=new T.BufferGeometry()
 const coords=new T.BufferAttribute(new Float32Array(4096*3),3)
 const plume=new T.BufferAttribute(new Float32Array(4096*2),2)
 geo.setAttribute('position',coords);geo.setAttribute('plume',plume)
 const points=new T.Points(geo,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,transparent:true}))
 points.frustumCulled=false;scene.add(points)
 const chute=new T.BoxGeometry(1,1,1)
 const concrete=new T.MeshStandardMaterial({color:0x8c8984})
 const current=new T.MeshStandardMaterial({color:0x338e9e,roughness:.24,metalness:.23})
 const channels=new Map()
 function tailrace(e){
  const group=new T.Group()
  const dist=Math.abs(river(e.z)-e.x)-4.45
  const length=Math.max(.25,dist-1.6)
  for(const i of [-1,0,1]){
   const wall=new T.Mesh(chute,i?concrete:current)
   wall.scale.set(i?.155:2.36,i?.78:.12,Math.hypot(length,.85))
   wall.position.set(i*1.23,i?-.13:-.08,1.6+length/2)
   wall.rotation.x=Math.atan2(.85,length)
   wall.receiveShadow=true
   group.add(wall)
  }
  group.rotation.y=Math.sign(river(e.z)-e.x)*Math.PI/2
  group.position.set(e.x,0,e.z);scene.add(group)
  channels.set(e,group)
 }
 return (t,day,entities,height,blow)=>{
  uniforms.scale.value=height*1.4;uniforms.daylight.value=day
  const wind=blow?.(13)??{x:2.3,z:-.45}
  let n=0
  for(const e of entities){
   if(e.progress<1)continue
   if(e.type==='hydro'&&!channels.has(e))tailrace(e)
   const large=e.type==='nuclear'
   if(!large&&e.type!=='factory')continue
   const wear=large?1-T.MathUtils.smoothstep(e.hp/e.maxHp,.12,.9):0
   for(const side of [-1,1]){
    const x=e.x+(large?side*.738:-1.3455+.3075*side)
    const z=e.z-(large?.536:1.803)
    for(let j=0;j<18&&n<4096;j++){
     const u=(t*.23+j/18+e.id*.12+side*.17+1)%1
     const spread=(large?.28:.105)*Math.sin(j*13.66+t*.7)
     const pulse=1+wear*.36*Math.sin(t*3+side*2-u*7)
     const curve=u*u*(1+wear*.35)
     coords.setXYZ(n,x+wind.x*curve+spread*u,(large?3.25:3.95)+u*(large?4:2.7)*pulse,z+wind.z*curve+u*.3*Math.cos(t+j*2.4))
     plume.setXY(n++,(large?1.2:.38)+u*(1.95+wear),(1-u)**1.7*(large?.24+.14*wear:.13)*pulse)
    }
   }
  }
  for(const [e,obj] of channels)if(!entities.includes(e)){scene.remove(obj);channels.delete(e)}
  geo.setDrawRange(0,n)
  if(n){
   coords.clearUpdateRanges();coords.addUpdateRange(0,n*3);coords.needsUpdate=true
   plume.clearUpdateRanges();plume.addUpdateRange(0,n*2);plume.needsUpdate=true
  }
 }
}
