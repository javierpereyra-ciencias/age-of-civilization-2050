import * as T from 'three'
import {texture} from './biomeGround.js'

const {sin,cos,PI,floor,abs,max,min}=Math

// Cuatro parches de follaje dibujados directamente en bytes lineales.
// El recorte alfa permite proyectar las siluetas en el mapa de sombras.
function leafAtlas(rand) {
  const bytes=new Uint8ClampedArray(512*512*4)
  for(let k=0;k<bytes.length;k+=4) {
    bytes[k]=180; bytes[k+1]=181; bytes[k+2]=145
  }
  let tile=0
  function fleck(x,y,r,c,trunk=false) {
    const row=tile>>1, column=tile%2
    for(let j=max(2,floor(y-r));j<=min(253,y+r);j++){
      for(let i=max(2,floor(x-r));i<=min(253,x+r);i++){
        if((i-x)**2+(j-y)**2>r*r)continue
        const k=(i+column*256+(j+row*256)*512)*4
        bytes[k]=trunk?157:c
        bytes[k+1]=trunk?68:c
        bytes[k+2]=trunk?30:c*.91
        bytes[k+3]=255
      }
    }
  }
  function stroke(x,y,a,b,r,c,wood=false) {
    const n=Math.ceil(Math.hypot(a-x,b-y))
    for(let i=0;i<=n;i++){
      const t=i/(n||1)
      fleck(x+(a-x)*t,y+(b-y)*t,r*(1-.53*t),c,wood)
    }
  }
  stroke(128,0,128,242,5,100,true)
  // Ramas superpuestas con sombreado en la base y brotes claros al sol.
  for(let i=0;i<64;i++){
    const t=i/64,y=64+t*180,x=128+sin(t*11)*1.8
    const side=i%2?1:-1, span=(.34+rand()*.68)*(1-t)**.76*104
    const dy=(-.1-rand()*.31)*span
    stroke(x,y,x+side*span,y+dy,2.4,75)
    for(let j=0;j<34;j++){
      const p=rand(),a=x+span*side*p,b=y+dy*p+sin(p*PI)*3
      const l=3+rand()*min(19,span*.39)
      const v=58+rand()*74+p*86+t*58
      stroke(a,b,a+side*l,b+l*(rand()*1.82-.49),2.4,v)
    }
  }
  tile=1
  // Árbol de hoja ancha, con tronco bifurcado y copa irregular.
  stroke(128,0,128,187,7,64,true)
  const crowns=[]
  for(let i=0;i<41;i++){
    const a=i*2.4, r=rand()**.53, x=128+cos(a)*88*r, y=142+sin(a)*76*r
    stroke(128,53+rand()*47,x,y,3.7,63,true)
    crowns.push([x,y])
  }
  crowns.sort((a,b)=>a[1]-b[1])
  for(const [x,y] of crowns)for(let j=0;j<180;j++){
    const a=rand()*6.28,r=rand()**.61*31
    const h=sin(a)*r
    fleck(x+cos(a)*r,y+h,2+rand()*5,67+rand()*103+h*2+y*.26)
  }
  tile=2
  // Roseta para cerrar la copa en vistas cenitales.
  for(let branch=0;branch<17;branch++){
    const a=branch*2.4,len=41+rand()*78
    for(let j=0;j<115;j++){
      const r=rand()*len,t=a+(rand()-.5)*.41
      fleck(128+cos(t)*r,128+sin(t)*r,rand()*4.8+1.38,51+rand()*128+r*.52)
    }
  }
  tile=3
  for(let i=0;i<91;i++){
    const x=34+rand()*188, k=(x-128)/94
    const y=(61+rand()*170)*(1-.63*abs(k))
    const tip=x+k*28+rand()*18-3
    const c=rand()*94+124
    stroke(x,0,x+k*11,y*.64,rand()*2+1.6,c*.61)
    stroke(x+k*11,y*.64,tip,y,1.98,c)
    if(i%9===0)fleck(tip,y,3+rand()*3,255)
  }
  return texture(new Uint8Array(bytes.buffer),512)
}

export function canopy(rand) {
  const pos=[],uv=[],col=[],idx=[],motion=[]
  const atlas=leafAtlas(rand)
  const breeze={value:0}
  function panel(tile,x,y,z,theta,w,h,dy,base,flex,horizontal=0){
    const half=w*.5,dx=cos(theta)*half,dz=sin(theta)*half
    const sx=-sin(theta)*horizontal,sz=cos(theta)*horizontal
    const start=pos.length/3
    for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
      pos.push(x+a*dx+sx*b, y+b*h+dy*a, z+a*dz+sz*b)
      uv.push(((tile%2)+(a+1)*.5)*.5,((tile>>1)+b)*.5)
      const l=tile===2?.96:b?1:.69
      col.push(l*base.r,l*base.g,l*base.b)
      motion.push(flex*(tile===2?.82:b))
    }
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  function tree(x,y,z,h,broad) {
    const angle=rand()*PI
    const shrub=h<1.36
    const tint=new T.Color(broad?0x4b5f25:0x253c22)
    tint.lerp(new T.Color(broad?0xb09522:0x647331),rand())
    tint.multiplyScalar(.73+rand()*.65)
    const w=h*(shrub?1.35+rand()*.55:broad?.82+rand()*.28:.42+rand()*.21)
    for(let i=0;i<2;i++){
      panel(broad?1:0,x,y-.08,z,angle+PI*i/2,w*.66,h,.01,tint,h*.012)
    }
    const n=shrub?5:broad?15:12
    const lean=(rand()-.5)*.21
    for(let i=0;i<n;i++){
      const t=(i+rand()*.78)/n,theta=angle+i*2.399+rand()*.82
      const r=w*(broad?.242+rand()*.18:(.55-t*.44)*(.72+rand()*.61))
      const offset=w*(broad?.38:.205)*(1-t)*(.48+rand()*.66)
      const u=h*(broad?.34+t*.47:.22+t*.69)
      const slope=r*(.24+rand()*1.47)
      const c=tint.clone().multiplyScalar(.42+t*.96+rand()*.52)
      panel(2,x+sin(theta)*(r+offset)+lean*h*t,y+u-slope*.43,z-cos(theta)*(r+offset),theta,
            r*2,slope,r*.18,c,h*.012,2*r)
    }
  }
  function herb(x,y,z,h,tint){
    const a=rand()*PI
    for(let j=0;j<2;j++)panel(3,x,y-.03,z,a+j*1.71,h*2.34,h*(.81+.37*rand()),0,tint,.035,h*.68)
  }
  function mesh(){
    const mat=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.39,vertexColors:true})
    mat.shadowSide=T.DoubleSide
    mat.onBeforeCompile=shader=>{
      shader.uniforms.windTime=breeze
      shader.vertexShader='attribute float flex; uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wave=sin(windTime*1.88+position.x*.62+position.z*.67);
        transformed.x+=flex*(wave+.38*sin(windTime*3.4+position.z*.82));
        transformed.z+=flex*.53*wave;
      `)
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal*.47+mat3(viewMatrix)*vec3(0.,1.,0.));
      `)
    }
    const geom=new T.BufferGeometry()
    geom.setIndex(idx)
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setAttribute('flex',new T.Float32BufferAttribute(motion,1))
    geom.computeVertexNormals()
    return new T.Mesh(geom,mat)
  }
  return {tree,herb,mesh,count:()=>pos.length/3,breeze}
}
