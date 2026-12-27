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
    fleck(x+cos(a)*r,y+h,1+rand()*3,55+rand()*136+h*2.6+y*.26)
  }
  tile=2
  // Ramillas de segundo orden. El pedúnculo nace en la base del panel.
  stroke(128,4,128,221,3,88,true)
  for(let branch=0;branch<21;branch++){
    const base=16+branch*8.5,dir=branch%2?1:-1
    const len=(45+rand()*61)*sin(PI*(branch+6)/29)
    const tip=128+dir*len,end=base+52+rand()*18
    stroke(128,base,tip,end,1.7,83,true)
    for(let j=0;j<9;j++){
      const t=.15+.81*rand(),x=128+t*(tip-128),y=base+t*(end-base)
      const u=x+dir*(7+rand()*18),v=y+rand()*47-14
      stroke(x,y,u,v,1.3,84)
      const shade=48+rand()*87+t*76
      for(let k=0;k<24;k++){
        const a=rand()*6.28,r=rand()**.57*16
        fleck(u+cos(a)*r,v+sin(a)*r,rand()*2.3+1.2,shade+sin(a)*r*8+rand()*44)
      }
    }
  }
  fleck(128,77,13,239)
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
  const pos=[],uv=[],col=[],idx=[],motion=[],norm=[]
  const atlas=leafAtlas(rand)
  const breeze={value:0},gale={value:1},damp={value:0}
  function panel(tile,x,y,z,theta,w,h,dy,base,flex,horizontal=0){
    const half=w*.5,dx=cos(theta)*half,dz=sin(theta)*half
    const sx=-sin(theta)*horizontal,sz=cos(theta)*horizontal
    const start=pos.length/3
    for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
      pos.push(x+a*dx+sx*b, y+b*h+dy*a, z+a*dz+sz*b)
      uv.push(((tile%2)+(a+1)*.5)*.5,((tile>>1)+b)*.5)
      const l=tile===2?(b?1.1:.82):b?1:.59
      // Normales de una envolvente curva en lugar de las de cada tarjeta.
      const bx=cos(theta)*a,bz=sin(theta)*a
      const reach=tile===2?b*.72:0
      norm.push(bx*.5-sin(theta)*reach,.89+b*.46,bz*.5+cos(theta)*reach)
      col.push(l*base.r,l*base.g,l*base.b)
      motion.push(flex*(tile===2?.82:b))
    }
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  // Tronco cónico y horquillas con sección triangular, en el mismo lote.
  function stem(x,y,z,dx,dy,dz,r,sides,angle){
    const base=pos.length/3
    for(let k=0;k<sides;k++){
      const a=angle+2*PI*k/sides,u=cos(a),v=sin(a)
      for(let j=0;j<=1;j++){
        const s=j?r*.24:r
        pos.push(x+u*s+j*dx,y+j*dy,z+v*s+j*dz)
        norm.push(u,-(u*dx+v*dz)/dy,v)
        uv.push(.25,.5+77/512)
        const l=.63+j*.61+.32*cos(a*3.4)
        col.push(l*.195,l*.132,l*.087)
        motion.push(0)
      }
      const a0=base+2*k,b0=base+2*((k+1)%sides)
      idx.push(a0,a0+1,b0,a0+1,b0+1,b0)
    }
  }
  function tree(x,y,z,h,broad) {
    const angle=rand()*PI
    const shrub=h<1.36
    const tint=new T.Color(broad?0x445320:0x263618)
    tint.lerp(new T.Color(broad?0xb79b1d:0x77822d),rand()**1.7)
    const grove=.5+.5*sin(x*.33+cos(z*.43)*1.6+z*.17)
    tint.lerp(new T.Color(broad?0x477239:0x254935),grove*.54)
    if(y>.42)tint.lerp(new T.Color(0x8b8146),min(.64,y*.25))
    tint.multiplyScalar(.73+rand()*.65)
    const w=h*(shrub?1.35+rand()*.55:broad?.82+rand()*.28:.42+rand()*.21)
    const lean=(rand()-.5)*.145
    if(!shrub){
      stem(x,y-.17,z,lean*h,h*.89+.17,0,h*.026,5,angle)
      if(h>2.1)for(let i=0;i<3;i++){
        const a=angle+i*2.399,t=.16+i*.095
        stem(x+lean*h*t,y+h*t,z,cos(a)*w*.31,h*.28,sin(a)*w*.31,h*.012,3,a)
      }
    }
    for(let i=0;i<2;i++){
      const rise=shrub?0:broad?.34:.19
      panel(broad?1:0,x+lean*h*.55,y+rise*h,z,angle+PI*i/2,w*.78,h*(1-rise),.01,tint,h*.012)
    }
    const n=shrub?4:broad?18:15
    for(let i=0;i<n;i++){
      const t=(i+rand()*.78)/n,theta=angle+i*2.399+rand()*.82
      const r=w*(broad?.19+rand()*.11:(.36-t*.29)*(.72+rand()*.53))
      const offset=w*(broad?.205:.09)*(1-t)*(.48+rand()*.66)
      const u=h*(broad?.32+t*.45:.28+t*.67)
      const slope=r*(broad?.2+rand()*1.56:rand()*1.14-.47)
      const c=tint.clone().multiplyScalar(.53+t*.91+rand()*.51)
      // Brotes en las puntas y ramas más frías cerca del tronco.
      c.r*=.81+.33*t
      c.b*=1.12-.32*t
      panel(2,x-sin(theta)*offset+lean*u,y+u,z+cos(theta)*offset,theta,
            r*1.83,slope,r*sin(7*i+theta)*.71,c,h*.012,1.86*r)
    }
  }
  function herb(x,y,z,h,tint){
    const a=rand()*PI
    for(let j=0;j<2;j++)panel(3,x,y-.03,z,a+j*1.71,h*2.34,h*(.81+.37*rand()),0,tint,.035,h*.68)
  }
  function mesh(){
    const mat=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.31,vertexColors:true})
    mat.shadowSide=T.DoubleSide
    mat.onBeforeCompile=shader=>{
      shader.uniforms.windTime=breeze
      shader.uniforms.gale=gale
      shader.uniforms.damp=damp
      shader.vertexShader='attribute float flex; uniform float windTime,gale,damp;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wave=sin(windTime*1.88+position.x*.62+position.z*.67);
        // Con temporal las copas oscilan más y quedan inclinadas a favor del viento.
        transformed.x+=flex*(gale*(wave+.38*sin(windTime*3.4+position.z*.82))-1.5*(gale-1.));
        transformed.z+=flex*(gale*.53*wave-.6*(gale-1.));
        transformed.y+=flex*(.23*gale*sin(windTime*4.24+position.x*2.1+position.y*1.2)-.52*damp);
      `).replace('#include <color_vertex>',`
        #include <color_vertex>
        vColor.rgb*=vec3(1.-.18*damp,1.-.11*damp,1.-.06*damp);
      `)
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        diffuseColor*=texture2D(map,vMapUv,-1.18);
      `).replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal=normalize(normal*faceDirection+mat3(viewMatrix)*vec3(0.,.27,0.));
      `)
    }
    const geom=new T.BufferGeometry()
    geom.setIndex(idx)
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setAttribute('flex',new T.Float32BufferAttribute(motion,1))
    geom.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    geom.normalizeNormals()
    return new T.Mesh(geom,mat)
  }
  return {tree,herb,mesh,count:()=>pos.length/3,breeze,gale,damp}
}
