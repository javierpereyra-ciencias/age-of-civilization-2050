import * as T from 'three'
import {model} from './models.js'
import {water,bridge} from './world.js'

const limit=16,lifetime=7.5
const people=['soldier','para','gunner','cluster','architect','engineer','geologist']
// Sólo visual: el caído no se selecciona, no estorba el paso ni recibe disparos.
export function fallen(scene){
 const active=[],free=[]
 function remove(i){
  const [s]=active.splice(i,1)
  scene.remove(s.mesh)
  free.push(s)
 }
 function add(e,start){
  if(!people.includes(e.kind))return false
  if(active.length===limit)remove(0)
  const key=e.kind+e.team,at=free.findIndex(s=>s.key===key)
  let slot=at<0?null:free.splice(at,1)[0]
  if(!slot){
   const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:.08,alphaHash:true})
   const mesh=model(e.kind,e.team)
   mesh.traverse(o=>{if(o.isMesh)o.material=skin})
   mesh.userData.deploy?.(0,0)
   slot={key,skin,mesh,legs:mesh.children.filter(o=>o.userData.leg)}
  }
  // De frente a quien le disparó. La mayoría cae de espaldas y algunos, hacia adelante.
  const from=e.from,blast=Boolean(from?.heavy),force=from?.blast||0
  const yaw=from?Math.atan2(from.x-e.x,from.z-e.z):e.yaw||0
  Object.assign(slot,{x:e.x,z:e.z,yaw,start,blast,force,id:e.fromId,back:blast||e.fromId%3>0?-1:1})
  // Quien sale despedido hacia el cauce termina a la altura del agua.
  const push=blast?2.1+2.4*force:.25,x=e.x-Math.sin(yaw)*push,z=e.z-Math.cos(yaw)*push
  slot.base=water(x,z)&&!bridge(z)?-.5:0
  scene.add(slot.mesh);active.push(slot)
  return true
 }
 function update(t){
  for(let i=active.length-1;i>=0;i--){
   const s=active[i],age=t-s.start
   if(age>=lifetime||age<0){remove(i);continue}
   const {mesh,yaw,back,id}=s,time=s.blast?.72+.42*s.force:.62,u=Math.min(1,age/time)
   // Las piernas ceden primero y el cuerpo acelera hasta tocar el suelo, con un rebote corto.
   const drop=s.blast?u:u*u*(1.4-.4*u),rest=Math.max(0,age-time)
   const bounce=.07*Math.abs(Math.sin(rest*13))*Math.exp(-7*rest)
   const push=s.blast?(2.1+2.4*s.force)*(1-(1-u)**1.6):.25*drop
   const y=(s.blast?(5.2+8*s.force)*u*(1-u):0)+.17*drop+bounce+s.base*u*u
   mesh.position.set(s.x-Math.sin(yaw)*push,y,s.z-Math.cos(yaw)*push)
   mesh.rotation.set(back*(Math.PI/2-.06+(s.force?Math.PI*2:0))*drop,yaw+(id%5-2)*.16*drop,(id%2?1:-1)*(s.blast?.75*Math.sin(Math.PI*u):.1*drop),'YXZ')
   for(const leg of s.legs){
    const side=leg.userData.leg,bend=Math.sin(Math.PI*Math.min(1,u*1.1))
    leg.rotation.x=-.5*bend+(side===(id%2?1:-1)?-.42*drop:.05)
    leg.rotation.z=side*.2*drop
    leg.children[1].rotation.x=.9*bend+(side===(id%2?1:-1)?.8*drop:.1)
   }
   s.skin.opacity=1-T.MathUtils.smoothstep(age,5.6,lifetime)
  }
 }
 return {add,update,get bodies(){return active.map(({id,x,z,blast})=>({id,x,z,blast}))}}
}
