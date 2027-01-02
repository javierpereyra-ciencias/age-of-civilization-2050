import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'
import {cloud} from './mortar.js'

// Sólo visual. Tiro directo: fogonazo con humo en la boca, proyectil sólido e impacto.
// El daño ya lo resolvió la simulación al disparar.
const limit=110,capacity=2600
// speed en unidades por segundo. muzzle y hit, tamaño del fogonazo y del impacto.
const kinds={
 tank:{speed:32,shell:true,muzzle:1,hit:1},
 tower:{speed:52,muzzle:.62,hit:.5,flak:true},
 turret:{speed:46,muzzle:.42,hit:.34},
 hq:{speed:46,muzzle:.42,hit:.34},
 heli:{speed:50,muzzle:.34,hit:.34},
 drone:{speed:46,muzzle:.22,hit:.24},
 soldier:{speed:50,muzzle:.32,hit:.22}
}
export function rounds(scene){
 const list=[],smoke=cloud(scene,capacity),dummy=new T.Object3D(),at=new T.Vector3()
 const batch=(geometry,material)=>{
  const mesh=new T.InstancedMesh(geometry,material,limit)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0;mesh.frustumCulled=false
  scene.add(mesh)
  return mesh
 }
 const metal=batch(new T.CapsuleGeometry(.07,.24,3,8).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0x4a4434,roughness:.42,metalness:.7}))
 // Bala trazadora: corta, fina y del color del fósforo, sin el color del bando.
 const tracer=batch(new T.CylinderGeometry(.022,.008,.46,5).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0xffc27a}))
 function fire(weapon,from,to,start,air=false){
  if(list.length>=limit)list.shift()
  const kind=kinds[weapon]||kinds.soldier,d=Math.max(.01,from.distanceTo(to))
  list.push({kind,air,start,x:from.x,y:from.y,z:from.z,dx:(to.x-from.x)/d,dy:(to.y-from.y)/d,dz:(to.z-from.z)/d,d,flight:d/kind.speed,seed:Math.random()*6.28})
 }
 function update(t,height,day,blow){
  smoke.begin(height,day)
  const {put}=smoke,wind=list.length&&blow?blow(1.5):{x:.25,z:0}
  let shells=0,bullets=0
  for(let i=list.length-1;i>=0;i--){
   const s=list[i],{kind,x,y,z,dx,dy,dz,d,seed,flight}=s,age=t-s.start,m=kind.muzzle,h=kind.hit
   const big=!!kind.shell,after=age-flight,life=big?1.3:s.air&&kind.flak?.85:.5
   if(age<0||after>=life){list.splice(i,1);continue}
   // Fogonazo: lengua de fuego hacia adelante y humo que queda flotando.
   if(age<.09)for(let j=0;j<(big?6:2);j++){
    const k=age/.09,r=m*(.12+j*(big?.17:.2))*(.6+.7*k)
    put(x+dx*r,y+dy*r,z+dz*r,m*(.95-j*.11)*(1-.35*k),.95*(1-k*k),2.95-.1*j-.4*k,seed+j)
   }
   const haze=big?1.2:.42
   if(age<haze)for(let j=0;j<(big?9:2);j++){
    const k=age/haze,a=seed+j*2.4,r=m*(.25+j*(big?.13:.25))*(1-Math.exp(-age*9))+.1
    const side=m*.3*Math.sin(a)*(k+.25)
    put(x+dx*r+dz*side+wind.x*age*age,y+dy*r+m*.45*k+.06*Math.cos(a),z+dz*r-dx*side+wind.z*age*age,m*(.34+.85*k),(big?.5:.3)*(1-k)*Math.min(1,age*25),0,a+age)
   }
   if(after<0){
    const p=age*kind.speed
    at.set(x+dx*p,y+dy*p,z+dz*p)
    // El obús describe una parábola apenas visible; las balas van rectas.
    if(big)at.y+=.05*d*age/flight*(1-age/flight)
    dummy.position.copy(at)
    dummy.lookAt(at.x+dx,at.y+dy,at.z+dz)
    dummy.scale.setScalar(big?1:kind.flak?1.35:kind.muzzle<.3?.75:1)
    dummy.updateMatrix()
    if(big){
     metal.setMatrixAt(shells++,dummy.matrix)
     put(at.x-dx*.2,at.y-dy*.2,at.z-dz*.2,.2,.8,2.65,seed)
    }else if(p>.2)tracer.setMatrixAt(bullets++,dummy.matrix)
   }
   if(big){
    // Estela gris que se ensancha donde pasó el obús y se deshace con el viento.
    const passed=Math.min(d,age*kind.speed)
    for(let j=1;j<=14;j++){
     const u=j/15,p=d*u
     if(p>passed)break
     const old=age-p/kind.speed,k=old/.62
     if(k>=1)continue
     put(x+dx*p+wind.x*old*old,y+dy*p+.05*d*u*(1-u)+.16*old,z+dz*p+wind.z*old*old,.17+.42*k,.5*(1-k),0,seed+j)
    }
   }
   if(after<0)continue
   const hx=x+dx*d,hy=y+dy*d,hz=z+dz*d,k=after/life
   if(s.air&&kind.flak){
    // Granada antiaérea: estalla en el aire y deja una bocanada gris.
    if(after<.1)put(hx,hy,hz,.62*(1-after*4),.95*(1-after/.1),2.9,seed)
    for(let j=0;j<4;j++){
     const a=seed+j*1.57,r=.24*(1-Math.exp(-after*8))
     put(hx+r*Math.cos(a)+wind.x*after,hy+r*Math.sin(a),hz+r*Math.sin(a)+wind.z*after,.3+.5*k,.5*(1-k),0,a)
    }
    continue
   }
   if(after<.15)for(let j=0;j<(big?7:1);j++){
    const a=seed+j*2.4,u=after/.15,r=big?.38*Math.sqrt(u):0
    put(hx+r*Math.cos(a)-dx*.1,hy+r*Math.sin(a*1.7),hz+r*Math.sin(a)-dz*.1,h*(.95-.3*u),(1-u)*.95,2.95-.7*u,a)
   }
   // Polvo que rebota hacia el tirador y esquirlas que caen.
   for(let j=0;j<(big?9:2);j++){
    const a=seed+j*2.4,r=h*.8*(1-Math.exp(-after*6))*(j%3+1)/3
    put(hx+r*Math.cos(a)-dx*h*.5*k+wind.x*after*after,hy+h*.75*k*(1+j%2),hz+r*Math.sin(a)-dz*h*.5*k+wind.z*after*after,h*(.5+.95*k),(big?.7:.42)*(1-k)*Math.min(1,after*30+.3),j%3===1?1:0,a+after)
   }
   if(after<.42)for(let j=0;j<(big?12:3);j++){
    const a=seed+j*2.4,v=h*(2.2+1.6*Math.sin(j*3.7))+.6,py=hy+after*(1.4+2.2*h*Math.abs(Math.cos(j*2.1)))-6*after*after
    if(py>.05)put(hx+after*v*Math.cos(a)-dx*after*1.4,py,hz+after*v*Math.sin(a)-dz*after*1.4,big?.1:.07,1-after/.42,2.85-after,a)
   }
  }
  metal.count=shells;tracer.count=bullets
  metal.visible=shells>0;tracer.visible=bullets>0
  uploadActive(metal.instanceMatrix,shells)
  uploadActive(tracer.instanceMatrix,bullets)
  smoke.end()
 }
 return {fire,update,get flying(){return metal.count+tracer.count}}
}
