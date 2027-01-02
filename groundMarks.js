import * as T from 'three'
import {size,water} from './world.js'
import {defs,strikeRules} from './sim.js'

// Un mapa compartido por el suelo, sin geometría por impacto. R = orugas,
// G = hollín, B = depresión, A = borde de tierra expulsada. La fila exterior
// queda siempre limpia para que el filtrado no prolongue huellas al horizonte.
export function groundMarks(){
  const n=1024,scale=n/size,bytes=new Uint8Array(n*n*4)
  const map=new T.DataTexture(bytes,n,n)
  map.name='Orugas, cenizas y cráteres'
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const {min,max,floor,ceil,hypot,abs}=Math
  const sat=x=>min(1,max(0,x))
  let previous=new Map(),next=0,last=-1,cursor=0,full=true,activeRows=0
  const active=new Uint8Array(n),left=new Int16Array(n).fill(n),right=new Int16Array(n)
  const dirty=new Set()
  const moisture={value:0},flood={value:0},ice={value:0},enabled={value:0}
  function touch(y,a,b){
    if(a>b)return
    if(!active[y])activeRows++
    active[y]=1
    left[y]=min(left[y],a)
    right[y]=max(right[y],b)
    dirty.add(y)
    enabled.value=1
  }
  function stamp(x,z,r,crater){
    if(water(x,z))return
    const x0=max(1,floor((x-r)*scale)),x1=min(n-2,ceil((x+r)*scale))
    for(let j=max(1,floor((z-r)*scale));j<=min(n-2,ceil((z+r)*scale));j++){
      for(let i=x0;i<=x1;i++){
        const k=(j*n+i)*4
        const rough=((i*137+j*61+i*j*7)&255)/255-.5
        const u=((i+.5)/scale-x)/r,v=((j+.5)/scale-z)/r
        const d=hypot(u,v)*(1+.17*rough+.059*Math.sin(u*11+v*5)*Math.cos(v*9))
        if(d>1)continue
        bytes[k+1]=max(bytes[k+1],(209+rough*76)*sat((1-d)*1.84))
        if(crater){
          bytes[k+2]=max(bytes[k+2],255*sat(1-(d/.58)**2))
          bytes[k+3]=max(bytes[k+3],(184+rough*49+42*(u-v))*sat(1-abs(d-.59)*6.5))
        }
      }
      touch(j,x0,x1)
    }
  }
  function impact(e){
    if(e.type==='blast'&&!e.air)stamp(e.x,e.z,e.kind==='tomahawk'?2.6:e.kind==='bomblet'?.85:1.48,true)
    if(e.type==='nuke')stamp(e.x,e.z,strikeRules.radius*1.08,true)
    if(e.type==='destroy'){
      const def=defs[e.kind]
      if(e.kind==='mine')stamp(e.x,e.z,1.82,true)
      else if(e.kind==='tank'||e.kind==='tomahawk')stamp(e.x,e.z,1.42,false)
      else if(def&&!def.unit&&e.kind!=='bridge')stamp(e.x,e.z,def.radius*1.16,false)
    }
  }
  function treads(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz)
    if(d<.04||d>2)return
    const ux=dx/d,uz=dz/d
    const x0=max(1,floor((min(a.x,b.x)-.74)*scale)),x1=min(n-2,ceil((max(a.x,b.x)+.74)*scale))
    for(let j=max(1,floor((min(a.z,b.z)-.74)*scale));j<=min(n-2,ceil((max(a.z,b.z)+.74)*scale));j++){
      const z=(j+.5)/scale-a.z
      for(let i=x0;i<=x1;i++){
        const x=(i+.5)/scale-a.x,forward=x*ux+z*uz
        if(forward<-.06||forward>d+.06)continue
        const lane=abs(abs(x*uz-z*ux)-.46)
        const k=(j*n+i)*4
        const groove=(forward+a.path)*3.3
        const weight=groove-floor(groove)<.29?168:244
        bytes[k]=max(bytes[k],weight*sat((.19-lane)*9))
      }
      touch(j,x0,x1)
    }
    b.path=a.path+d
  }
  function reset(){
    bytes.fill(0)
    active.fill(0)
    previous.clear()
    cursor=activeRows=enabled.value=moisture.value=flood.value=ice.value=0
    full=true
    next=0
    last=-1
  }
  function update(time,live,rain,profile,hail=0){
    if(time<last)reset()
    const dt=time-last
    moisture.value=last<0?rain:rain+(moisture.value-rain)*Math.exp(-dt/(rain>moisture.value?3:24))
    // Los charcos se llenan con lluvia fuerte y tardan en irse. El granizo se derrite antes.
    const settle=(u,goal,rise,fall)=>{u.value=last<0?goal:goal+(u.value-goal)*Math.exp(-dt/(goal>u.value?rise:fall))}
    settle(flood,Math.max(0,(rain-.45)/.55),9,40)
    settle(ice,hail,7,13)
    last=time
    if(time>=next){
      const interval=profile==='rendimiento'?.2:.12
      next=time+interval
      // Sólo se enlazan posiciones visibles en dos muestras consecutivas.
      const current=new Map()
      for(const e of live)if((e.type==='tank'||e.type==='tomahawk')&&!water(e.x,e.z)){
        const prev=previous.get(e),now={x:e.x,z:e.z,path:prev?.path||0}
        if(prev)treads(prev,now)
        current.set(e,now)
      }
      previous=current
      // Desgaste escalonado. No se recorre la imagen completa por cuadro.
      const rows=Math.ceil(n*interval/7)
      for(let i=0;i<rows;i++){
        const y=cursor++%n
        if(!active[y])continue
        let a=n,b=0
        active[y]=0
        activeRows--
        for(let x=1,k=(y*n+1)*4;x<n-1;x++,k+=4){
          if(!(bytes[k]|bytes[k+1]|bytes[k+2]|bytes[k+3]))continue
          bytes[k]=max(0,bytes[k]-24-22*rain)
          bytes[k+1]=max(0,bytes[k+1]-6-6*rain)
          bytes[k+2]=max(0,bytes[k+2]-5)
          bytes[k+3]=max(0,bytes[k+3]-5)
          a=min(a,x);b=x
        }
        touch(y,a,b)
      }
      if(!activeRows)enabled.value=0
    }
    if(!dirty.size&&!full)return
    if(map.updateRanges.length+dirty.size>512)full=true
    if(full)map.clearUpdateRanges()
    for(const y of dirty){
      if(!full)map.addUpdateRange((y*n+left[y])*4,(right[y]-left[y]+1)*4)
      left[y]=n;right[y]=0
    }
    full=false
    dirty.clear()
    map.needsUpdate=true
  }
  return {map,moisture,flood,ice,enabled,impact,update,reset}
}
