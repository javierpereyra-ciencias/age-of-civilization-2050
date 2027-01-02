import * as T from 'three'
import {cloud} from './mortar.js'
import {mountain} from './world.js'

// Sólo visual. La simulación guía cada misil y decide cuándo estalla.
const limit=16,puffs=34,burstLimit=10,life=2.4
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
export function tomahawks(scene){
 const active=new Map(),free=[],launches=[],bursts=[]
 const smoke=cloud(scene,limit*(puffs+3)+limit*14+burstLimit*64),{put}=smoke
 const at=new T.Vector3(),ahead=new T.Vector3()
 const paint=new T.MeshStandardMaterial({color:0xd8dcd6,roughness:.42,metalness:.35})
 const red=new T.MeshStandardMaterial({color:0xc8452f,roughness:.5})
 const dark=new T.MeshStandardMaterial({color:0x2f3538,roughness:.5,metalness:.5})
 const body=new T.CylinderGeometry(.085,.085,.95,12).rotateX(Math.PI/2)
 const nose=new T.SphereGeometry(.085,12,8).scale(1,1,1.9)
 const wing=new T.BoxGeometry(.82,.018,.15),fin=new T.BoxGeometry(.36,.018,.12)
 function missile(){
  const root=new T.Group()
  const add=(geo,mat,z,turn=0)=>{
   const mesh=new T.Mesh(geo,mat)
   mesh.position.z=z;mesh.rotation.z=turn;mesh.castShadow=true;root.add(mesh)
  }
  add(body,paint,0);add(nose,red,.475);add(wing,dark,.02)
  add(fin,dark,-.4,Math.PI/4);add(fin,dark,-.4,-Math.PI/4)
  return root
 }
 // Sale de los tubos hacia arriba, cruza a baja altura sobre el relieve y termina en picada.
 function path(s,u,out){
  const k=u*(.35+.65*u),x=s.x+(s.tx-s.x)*k,z=s.z+(s.tz-s.z)*k
  const ground=mountain(s.tx,s.tz)
  const y=Math.max(2.1+3.1*smooth(0,.3,u),(mountain(x,z)+1.3)*smooth(0,.3,u))
  return out.set(x,y+(ground+(s.air?3.6:.5)-y)*smooth(.68,1,u),z)
 }
 function launch(e,start){
  if(launches.length<limit)launches.push({x:e.x,z:e.z,a:Math.atan2(e.tx-e.x,e.tz-e.z),start})
 }
 function blast(e,start){
  if(bursts.length>=burstLimit)bursts.shift()
  bursts.push({x:e.x,y:mountain(e.x,e.z)+(e.air?3.6:.2),z:e.z,air:e.air,start,seed:Math.abs(e.x*5.1+e.z*2.7)%6.28})
 }
 function update(t,time,shells,height,day,blow){
  smoke.begin(height,day)
  const wind=blow?.(1.5)??{x:.25,z:0},flying=shells.filter(s=>s.kind==='tomahawk').slice(0,limit)
  for(const [s,mesh] of active)if(!flying.includes(s)){scene.remove(mesh);free.push(mesh);active.delete(s)}
  for(const s of flying){
   let mesh=active.get(s)
   if(!mesh){mesh=free.pop()||missile();scene.add(mesh);active.set(s,mesh)}
   const u=Math.max(0,Math.min(1,(time-s.start)/(s.at-s.start)))
   path(s,u,mesh.position)
   if(u<1)mesh.lookAt(path(s,Math.min(1,u+.015),ahead))
   for(let j=0;j<puffs;j++){
    const back=u-.02-j*.013
    if(back<0)break
    path(s,back,at)
    put(at.x+wind.x*j*.008,at.y+j*.007,at.z+wind.z*j*.008,.24+.026*j,.6*(1-j/puffs),0,j*2.4)
   }
   for(let j=0;j<3;j++){
    path(s,Math.max(0,u-.012-j*.006),at)
    put(at.x,at.y,at.z,.36-.08*j,.95,2.95-.2*j,t*9+j)
   }
  }
  // Nube del lanzamiento, que sale hacia atrás del vehículo.
  for(let i=launches.length-1;i>=0;i--){
   const {x,z,a,start}=launches[i],age=t-start
   if(age>=1.4||age<0){launches.splice(i,1);continue}
   const k=age/1.4
   for(let j=0;j<14;j++){
    const turn=a+Math.PI+.9*Math.sin(j*2.4),r=.9+(1+.5*Math.cos(j*4))*(1-Math.exp(-age*4))
    const hot=j<5&&age<.16
    put(x+r*Math.sin(turn)+wind.x*age,.5+.9*k*(j%3),z+r*Math.cos(turn)+wind.z*age,.5+1.3*k,hot?.95:.55*(1-k),hot?2.9:0,j+age)
   }
  }
  for(let i=bursts.length-1;i>=0;i--){
   const {x,y,z,air,start,seed}=bursts[i],age=t-start
   if(age>=life||age<0){bursts.splice(i,1);continue}
   const fade=1-age/life
   // Bola de fuego.
   if(age<.6)for(let j=0;j<20;j++){
    const a=seed+j*2.4,k=age/.6,lift=((j%5)/4-(air?.5:0))*1.5,r=1.7*Math.sqrt(k)*(.35+.65*(j%3)/2)
    put(x+r*Math.cos(a),y+lift*(.5+k)+.4*k,z+r*Math.sin(a),2-.8*k,(1-k)*.95,2.98-.85*k,a+age*4)
   }
   // Humo que sube. En el aire queda suspendido.
   for(let j=0;j<20;j++){
    const a=seed+j*2.4,h=(j+1)/20,r=(.7+.7*age)*(.4+.6*Math.sin(j*3.1)**2)
    const rise=air?(h-.5)*1.8:3.6*h*(1-Math.exp(-age*2.6))
    put(x+r*Math.cos(a)+wind.x*age*age,y+rise,z+r*Math.sin(a)+wind.z*age*age,.9+1.1*age,.62*fade*Math.min(1,age*9),!air&&j%3===0?1:0,a+age)
   }
   // Anillo de polvo en tierra o esquirlas encendidas en el aire.
   for(let j=0;j<24;j++){
    const a=seed+j*.2618
    if(air){
     if(age>.9)break
     const r=age*(3+1.6*Math.sin(j*3.7))
     put(x+r*Math.cos(a),y+age*2.4*Math.sin(j*2.1)-3*age*age,z+r*Math.sin(a),.15,1-age/.9,2.8-.7*age,a)
    }else{
     const r=3.1*(1-Math.exp(-age*4.5))
     put(x+r*Math.cos(a),y+.15+.3*age,z+r*Math.sin(a),.6+.9*age,.5*fade*fade,1,a)
    }
   }
  }
  smoke.end()
 }
 return {launch,blast,update,get flying(){return active.size}}
}
