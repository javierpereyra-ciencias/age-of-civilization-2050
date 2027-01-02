import * as T from 'three'
import {river,size as worldSize,crossings,cordillera,delta,shore} from './world.js'

// El tablero y su sombra en el río comparten todos los pasos del escenario.
const closestLane=sample=>crossings.map((z,i)=>sample(z,i)).reduceRight((a,b)=>'min('+b+','+a+')')
const deckCenter=crossings.map((z,i)=>i===crossings.length-1?String(river(z)):
  'deck.z<'+((z+crossings[i+1])/2).toFixed(1)+'?'+river(z)+':').join('')
const reach=worldSize+102
const mirrors=new WeakMap()
const waterLevel=-.45
const width=delta?46:9.8

// El cauce se divide en tramos cortos para poder descartar todo el pase
// cuando se ve tierra firme. La cota incluye el desplazamiento de las olas.
function createMirror(surface){
  const reaches=[]
  for(let z=-51;z<worldSize+51;z+=5){
    const area=new T.Box3()
    for(let j=0;j<=5;j++)area.expandByPoint(new T.Vector3(river(z+j),waterLevel,z+j))
    reaches.push(area.expandByVector(new T.Vector3(delta?width/2:5,.04,.03)))
  }
  return {surface,reaches,cam:new T.PerspectiveCamera(),frustum:new T.Frustum(),corner:new T.Vector3(),
    vp:new T.Matrix4(),eye:new T.Vector3(),look:new T.Vector3(),plane:new T.Plane(),
    clip:new T.Vector4(),farCorner:new T.Vector4(),hidden:[],last:-Infinity,
    reflection:{value:null},project:{value:new T.Matrix4()},enabled:{value:0}}
}

// Cubrir sólo la parte de la captura donde puede muestrearse el río.
// El margen absorbe distorsión de olas y reproyección entre capturas.
function mirrorBounds(m,w,h){
  let x0=1,y0=1,x1=-1,y1=-1
  const p=m.corner
  for(const box of m.reaches){
    if(!m.frustum.intersectsBox(box))continue
    for(let i=0;i<8;i++){
      p.set(i&1?box.min.x:box.max.x,i&2?box.min.y:box.max.y,i&4?box.min.z:box.max.z)
      p.applyMatrix4(m.project.value)
      x0=Math.min(x0,p.x);x1=Math.max(x1,p.x)
      y0=Math.min(y0,p.y);y1=Math.max(y1,p.y)
    }
  }
  const lo=(v,n)=>Math.max(0,Math.floor((v*.5+.42)*n))
  const hi=(v,n)=>Math.min(n,Math.ceil((v*.5+.58)*n))
  const x=lo(x0,w),y=lo(y0,h),a=hi(x1,w),b=hi(y1,h)
  m.rt.scissorTest=a>x&&b>y&&(a-x)*(b-y)<w*h*.93
  if(m.rt.scissorTest)m.rt.scissor.set(x,y,a-x,b-y)
}

// Cámara especular con plano cercano oblicuo. La textura conserva la matriz
// de la última captura para reproyectar al desplazar y rotar la cámara.
export function reflectRiver(renderer,scene,cam,profile,t){
  const m=mirrors.get(scene)
  if(!m||!m.surface.visible||cam.position.y<=waterLevel)return
  m.frustum.setFromProjectionMatrix(m.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  if(!m.reaches.some(box=>m.frustum.intersectsBox(box))){
    m.enabled.value=0
    return
  }
  const budget=profile.id==='rendimiento', high=profile.id==='cinematografico'
  const w=budget?240:high?592:392,h=Math.ceil(w/cam.aspect)
  const refresh=budget?.25:high?.071:.13
  if(!m.rt){
    m.rt=new T.WebGLRenderTarget(w,h,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
    m.rt.texture.name='Reflejo del valle'
    m.reflection.value=m.rt.texture
  }
  const elapsed=t-m.last
  if(m.enabled.value&&elapsed>=0&&elapsed<refresh&&m.rt.width===w&&m.rt.height===h&&
    m.eye.distanceToSquared(cam.position)<16&&cam.getWorldDirection(m.look).dot(m.direction)>.99)return
  m.rt.setSize(w,h)
  const mirror=m.cam
  m.eye.copy(cam.position)
  m.direction??=new T.Vector3()
  cam.getWorldDirection(m.direction)
  mirror.position.copy(m.eye)
  mirror.position.y=2*waterLevel-m.eye.y
  m.look.copy(m.direction)
  m.look.y*=-1
  mirror.up.setFromMatrixColumn(cam.matrixWorld,1)
  mirror.up.y*=-1
  mirror.lookAt(m.look.add(mirror.position))
  mirror.updateMatrixWorld()
  mirror.near=cam.near
  mirror.far=cam.far
  const projection=mirror.projectionMatrix.copy(cam.projectionMatrix)
  m.plane.normal.set(0,1,0)
  m.plane.constant=-waterLevel+.015
  m.plane.applyMatrix4(mirror.matrixWorldInverse)
  const n=m.plane.normal
  const plane=m.clip.set(n.x,n.y,n.z,m.plane.constant)
  const q=m.farCorner.set(Math.sign(n.x)||1,Math.sign(n.y)||1,1,1).applyMatrix4(cam.projectionMatrixInverse)
  const denom=plane.dot(q)
  if(denom<=.00001){m.enabled.value=0;return}
  plane.multiplyScalar(2/denom)
  const e=projection.elements
  e[2]=plane.x;e[6]=plane.y;e[10]=plane.z+1;e[14]=plane.w
  mirror.projectionMatrixInverse.copy(projection).invert()
  m.project.value.multiplyMatrices(projection,mirror.matrixWorldInverse)
  mirrorBounds(m,w,h)
  const target=renderer.getRenderTarget(),shadows=renderer.shadowMap
  const background=scene.background,alpha=renderer.getClearAlpha()
  const pending=shadows.needsUpdate,auto=shadows.autoUpdate
  try{
    // No volver a generar sombras ni reflejar cursores, trazadores o la propia lámina.
    shadows.autoUpdate=shadows.needsUpdate=false
    scene.background=null
    renderer.setClearAlpha(0)
    for(const obj of scene.children){
      if(!obj.visible)continue
      if(obj===m.surface||obj.material?.transparent||obj.isPoints||obj.isLine||
        (obj.userData.entity&&Math.abs(obj.position.x-worldSize/2)>(delta?34:budget?10:22))){
        obj.visible=false
        m.hidden.push(obj)
      }
    }
    renderer.setRenderTarget(m.rt)
    renderer.render(scene,mirror)
    m.last=t
    m.enabled.value=1
  }finally{
    for(const obj of m.hidden)obj.visible=true
    m.hidden.length=0
    renderer.setRenderTarget(target)
    renderer.setClearAlpha(alpha)
    scene.background=background
    shadows.needsUpdate=pending
    shadows.autoUpdate=auto
  }
}

// Campo periódico reproducible. RG guarda la pendiente de la superficie,
// B la altura y A el grano. Los mipmaps filtran las escalas subpíxel.
function flowField(){
  let seed=56
  function random(){
    seed=(1664525*seed+1013904223)>>>0
    return seed/4294967296
  }
  const size=256, cells=size*size
  const noise=new Float32Array(cells)
  for(let n=8;n<=128;n*=2){
    const lattice=Float32Array.from({length:n*n},()=>random()-.5)
    const val=(i,j)=>lattice[(i%n)+(j%n)*n]
    const cubic=t=>t*t*(3-2*t)
    const mix=(a,b,t)=>a+t*(b-a)
    for(let i=0;i<cells;i++){
      const x=(i%size)*n/size,z=(i>>8)*n/size
      const a=Math.floor(x),b=Math.floor(z)
      const u=cubic(x-a),v=cubic(z-b)
      noise[i]+=mix(mix(val(a,b),val(a+1,b),u),mix(val(a,b+1),val(a+1,b+1),u),v)*Math.pow(8/n,.67)
    }
  }
  const data=new Uint8ClampedArray(cells*4)
  for(let i=0;i<cells;i++){
    const row=i&~255
    data[4*i]=128+735*(noise[row+((i+1)&255)]-noise[row+((i-1)&255)])
    data[4*i+1]=128+735*(noise[(i+size)%cells]-noise[(i+cells-size)%cells])
    data[4*i+2]=128+200*noise[i]
    data[4*i+3]=255*random()
  }
  const tex=new T.DataTexture(new Uint8Array(data.buffer),size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// Lecho de cantos rodados. Se hornean el relieve y la luz de cada piedra
// en una textura de luminancia sin bordes y con filtrado por distancia.
function gravel(){
  let seed=21977
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=512, luma=new Uint8Array(n*n)
  for(let i=0;i<luma.length;i++)luma[i]=8+rnd()*27
  for(let i=0;i<14800;i++){
    const x=Math.floor(rnd()*n),y=Math.floor(rnd()*n)
    const a=1.6+Math.pow(rnd(),4)*(i<8500?8:17),b=a*(.51+.6*rnd())
    const value=60+rnd()*137,theta=rnd()*6.28,c=Math.cos(theta),s=Math.sin(theta),r=Math.ceil(Math.max(a,b)*1.1)
    for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){
      const u=(j*c-k*s)/a,v=(j*s+k*c)/b
      const d=u*u+v*v+.11*u*v+.09*rnd()+.08*u
      if(d>1)continue
      const m=((x+j)&511)+n*((y+k)&511)
      const light=.2+.62*Math.sqrt(1-d)+.43*(j-k)/a+.23*rnd()
      luma[m]=Math.min(255,Math.max(9,value*light))
    }
  }
  const map=new T.DataTexture(luma,n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function water(scene,field,clock,day,bridgeZ,roots,rain){
  const g=new T.PlaneGeometry(width,reach,delta?56:12,2*reach)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const z=worldSize/2-p.getY(i)
    p.setXYZ(i,river(z)+p.getX(i),-.45,z)
    if(delta)g.attributes.uv.setY(i,4.6+shore(p.getX(i),z))
  }
  g.computeVertexNormals()
  // La estela de cada roca se hornea sobre la cuadrícula, sin iterar
  // por las piedras en el sombreador ni agregar transparencias.
  const wake=new Float32Array(p.count),columns=g.parameters.widthSegments+1
  for(const [x,z,r,,,,kind] of roots){
    if(kind||r<.19||Math.abs(shore(x,z))>r+.58)continue
    const start=Math.max(0,Math.floor(2*(z+51-r-.63)))
    const end=Math.min(reach*2,Math.ceil(2*(z+51+r*3+.87)))
    for(let i=start*columns;i<(end+1)*columns;i++){
      const dz=p.getZ(i)-z,dx=p.getX(i)-x
      const power=1-(dx/(r+.62))**2-((dz-.32)/(dz>0?3*r+.61:r+.71))**2
      wake[i]=Math.max(wake[i],power*Math.min(1,r*2.1))
    }
  }
  g.setAttribute('wake',new T.BufferAttribute(wake,1))
  const mat=new T.MeshPhysicalMaterial({roughness:.137,ior:1.333,metalness:0})
  const stones=gravel()
  const surface=new T.Mesh(g,mat)
  const mirror=createMirror(surface)
  mirrors.set(scene,mirror)
  mat.addEventListener('dispose',()=>{
    mirror.rt?.dispose();stones.dispose()
    if(mirrors.get(scene)===mirror)mirrors.delete(scene)
  })
  // Se conserva el BRDF y la iluminación de Three, incluidas las sombras.
  mat.onBeforeCompile=s=>{
    s.uniforms.riverClock=clock
    s.uniforms.riverDay=day
    s.uniforms.riverRain=rain
    s.uniforms.bridgeZ=bridgeZ
    s.uniforms.flowMap={value:field}
    s.uniforms.stones={value:stones}
    s.uniforms.reflectionMap=mirror.reflection
    s.uniforms.reflectionVP=mirror.project
    s.uniforms.reflectStrength=mirror.enabled
    const base='uniform float riverClock,riverRain; varying float turbulence; varying vec3 stream; varying vec4 reflectionUV; uniform mat4 reflectionVP; uniform float bridgeZ['+crossings.length+'];\n'
    s.vertexShader='attribute float wake;\n'+base+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      turbulence=wake;
      stream=vec3((uv.x-.5)*${width.toFixed(1)},position.z,uv.y);
      reflectionUV=reflectionVP*vec4(position,1.);
      transformed.y+=.021*sin(stream.x*2.7+stream.y*3.2-riverClock*2.2)
                    +.012*sin(stream.x*1.2-stream.y*4.7+riverClock*3.6);
    `)
    s.fragmentShader=base+'uniform float riverDay, reflectStrength; uniform sampler2D flowMap, stones, reflectionMap;\n'+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      float t=riverClock;
      vec2 q=stream.xy;
      vec4 swell=texture2D(flowMap,q*vec2(.105,.081)-vec2(.013,.057)*t);
      vec4 crossFlow=texture2D(flowMap,q.yx*vec2(.237,.162)-vec2(.095,-.022)*t+.021*swell.rg);
      vec4 flecks=texture2D(flowMap,q*vec2(.4,.16)-vec2(0.,.103)*t+.025*crossFlow.rg);
      vec4 grain=texture2D(flowMap,vec2(.59*q.x+.24*q.y,.92*q.y-.18*q.x)-vec2(.11,.47)*t);
      vec2 ripple=.38*(swell.rg-.5)+.26*(crossFlow.gr-.5)+.24*(flecks.rg-.5)+.18*(grain.rg-.5);
      ripple+=riverRain*.13*(grain.gr-.5)+turbulence*.29*(flecks.rg-.5);
      float bank=${delta?'stream.z':'abs(q.x)'}+.39*(swell.b-.5)+.14*(crossFlow.b-.5);
      float shallows=smoothstep(1.4,4.5,bank);
      float depth=clamp((4.54-bank)*(.92+.29*swell.b)-.56*turbulence,.0,3.5);
      vec3 transmittance=exp(-depth*vec3(1.5,.91,.98));
      float stone=texture2D(stones,(q+.16*ripple)*.146).r;
      vec3 bed=vec3(.48,.55,.39)*stone*(.68+.82*grain.b);
      vec3 deep=${delta?'vec3(.072,.118,.078)':cordillera?'vec3(.008,.129,.169)':'vec3(.003,.058,.074)'}*(.29+.66*swell.b+.45*crossFlow.b+.22*flecks.b);
      vec3 body=mix(deep,bed,transmittance);
      float crest=abs(.38*flecks.b+.32*crossFlow.b+.3*swell.b-.651);
      float foam=(1.-smoothstep(.003,.046,crest))*smoothstep(.41,.86,grain.b+.36*(flecks.a-.5));
      foam+=smoothstep(3.97,4.63,bank)*smoothstep(.60,.78,.45*crossFlow.b+.55*grain.b);
      foam*=.35+.72*smoothstep(0.,1.3,depth);
      foam+=turbulence*smoothstep(.36,.74,.52*grain.b+.32*flecks.b+.16*grain.a)*1.26;
      diffuseColor.rgb=mix(body,vec3(.51,.62,.67),min(.91,foam)*(.29+.93*grain.a));
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=min(.98,roughness+foam*.42+riverRain*.084);
    `).replace('#include <normal_fragment_maps>',`
      normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y));
    `).replace('#include <opaque_fragment>',`
      // La reflectancia aumenta en las vistas rasantes. Atenuar bordes
      // cuando una ola desvía el rayo fuera del encuadre de la captura.
      vec2 uvMirror=.5+.5*reflectionUV.xy/max(.01,reflectionUV.w);
      vec2 tilt=(mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)).xy;
      uvMirror+=tilt*vec2(.035,.068);
      vec2 rim=min(uvMirror,1.-uvMirror);
      float fade=reflectStrength*smoothstep(.0,.057,min(rim.x,rim.y));
      float fresnel=.31+.67*pow(1.-clamp(dot(normalize(vViewPosition),normal),.0,1.),4.);
      vec4 mirrorRadiance=texture2D(reflectionMap,uvMirror);
      float reflectAmount=fade*(1.-.84*min(foam,1.))*(1.-.66*shallows)*(1.-.19*riverRain);
      // El cielo ya llega por el entorno HDR. El alfa sólo mide geometría.
      outgoingLight+=(mirrorRadiance.rgb-outgoingLight*mirrorRadiance.a)*reflectAmount*fresnel;
      vec3 reflected=transpose(mat3(viewMatrix))*reflect(-normalize(vViewPosition),normal);
      float glitter=smoothstep(.31,.51,ripple.x-ripple.y)*smoothstep(.54,.79,grain.a);
      outgoingLight+=riverDay*glitter*vec3(2.9,2.65,2.2);
      float zHit=q.y+.31*reflected.z/max(reflected.y,.14);
      float bridgeDist=${closestLane((z,i)=>'abs(zHit-bridgeZ['+i+'])')};
      outgoingLight*=.32+.68*smoothstep(3.12,3.62,bridgeDist);
      float spill=exp(-2.6*abs(bridgeDist-3.45))*smoothstep(.4,.95,flecks.b);
      outgoingLight+=vec3(.22,.112,.04)*spill*(1.-riverDay)*smoothstep(1.1,4.55,bank);
      #include <opaque_fragment>
    `)
  }
  surface.name=delta?'Paraná · canales del delta':'Río · corriente de deshielo'
  surface.receiveShadow=true
  scene.add(surface)
}

// El Delta separa cada viaducto para poder retirar también sus balizas.
// En los otros niveles se siguen usando dos lotes para los tres puentes.
function bridges(scene,field,day){
  const body=[],light=[]
  const spans=[],parts=[]
  const solids=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.14})
  const bulbs=new T.MeshBasicMaterial({vertexColors:true})
  const box=new T.BoxGeometry().toNonIndexed()
  const cyl=new T.CylinderGeometry(.5,.5,1,8).toNonIndexed()
  const direction=new T.Vector3(0,1,0)
  const transform=new T.Matrix4(),identity=new T.Quaternion()
  // Datos intercalados de posición, normal y color.
  function part(shape,x,y,z,w,h,d,color,rotation=identity,lit=false){
    const arr=lit?light:body, c=new T.Color(color)
    transform.compose(new T.Vector3(x,y,z),rotation,new T.Vector3(w,h,d))
    const {position,normal}=shape.attributes
    const pt=new T.Vector3(),n=new T.Vector3()
    for(let i=0;i<position.count;i++){
      pt.fromBufferAttribute(position,i).applyMatrix4(transform)
      n.fromBufferAttribute(normal,i).applyQuaternion(rotation)
      arr.push(pt.x,pt.y,pt.z,n.x,n.y,n.z,c.r,c.g,c.b)
    }
  }
  function block(...args){part(box,...args)}
  function beam(a,b,w,d,col,round=false){
    const delta=b.clone().sub(a),m=a.clone().lerp(b,.5)
    const len=delta.length()
    part(round?cyl:box,m.x,m.y,m.z,w,len,d,col,new T.Quaternion().setFromUnitVectors(direction,delta.normalize()))
  }
  const steel=0x80979e,concrete=0xa69f93,iron=0x384449,paint=0xe8e2ca
  function span(x,z){
    block(x,-.14,z,14,.32,6.38,concrete)
    block(x,.029,z,14.02,.023,5.46,0x584e4a)
    for(const j of [-5,-3,-1,1,3,5]){
      for(const lane of [-1,1])block(x+j,.045,z+.032*lane,1.11,.008,.024,0xf4b352)
    }
    for(const s of [-1,1]){
      block(x,.05,z+s*2.49,14.01,.01,.048,0xb5ada4)
      block(x,.073,z+s*2.696,14,.08,.08,iron)
      block(x,.093,z+s*2.96,14.04,.14,.53,concrete)
      block(x,-.197,z+s*3.18,14.04,.122,.071,iron)
      block(x,.328,z+s*2.751,13.93,.045,.046,steel)
      block(x,.406,z+s*2.751,13.93,.044,.046,steel)
      block(x,.52,z+s*2.75,13.93,.043,.056,paint)
      for(let i=-6.65;i<=6.7;i+=.95){
        block(x+i,.314,z+s*2.78,.051,.38,.067,iron)
        part(box,x+i,.412,z+s*2.724,.073,.04,.038,0xffcf90,identity,true)
      }
      block(x+6.21*s,.049,z,.089,.014,5.42,iron)
      block(x+6.21*s,-.46,z,.96,.88,6.13,concrete)
      for(const r of [-1,1]){
        const base=x+r*5.98, edge=z+s*3.032
        block(base,.303,edge,.64,.42,.41,iron)
        block(base,.46,edge,.56,.065,.431,steel)
        for(const side of [-1,1])block(base+.195*side,.514,edge,.056,.044,.29,concrete)
        const a=new T.Vector3(x+4.77*r,.15,edge)
        const b=new T.Vector3(a.x,1.98,edge)
        const c=new T.Vector3(a.x,2.18,edge-.68*s)
        beam(a,b,.071,.071,iron,true)
        beam(b,c,.047,.047,iron)
        block(c.x,c.y,c.z,.173,.052,.35,iron)
        part(box,c.x,c.y-.041,c.z,.181,.05,.36,0xffda97,identity,true)
      }
      // Arcos atirantados de sección cajón con péndolas verticales.
      const point=u=>new T.Vector3(x+u*5.98,.475+2.35*(1-u*u),z+s*3.05)
      for(let j=-12;j<12;j++){
        const a=point(j/12),b=point((j+1)/12)
        beam(a,b,.208,.247,0x9fa4ac)
        if(!(j%2)&&j!==-12){
          const foot=new T.Vector3(a.x,.164,a.z)
          beam(foot,a,.038,.038,steel)
          block(foot.x,.218,foot.z,.132,.142,.142,steel)
          const collar=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.atan(-.786*j/12))
          part(box,a.x,a.y,a.z,.155,.229,.267,0x84878a,collar)
          block(a.x,a.y-.141,a.z,.088,.1,.141,iron)
          for(const r of [-1,1])block(a.x,a.y+.12,a.z+r*.092,.043,.02,.037,iron)
        }
      }
      for(const r of [-1,1]){
        block(x+r*5.61,.215,z+s*2.7,.116,.37,.122,0xe2a249)
        part(box,x+r*5.61,.404,z+s*2.7,.119,.083,.124,0xffb63c,identity,true)
      }
    }
  }
  for(const z of crossings){
    spans.push({z,body:body.length,light:light.length})
    for(const offset of delta?[-14,0,14]:[0])span(river(z)+offset,z)
  }
  solids.onBeforeCompile=s=>{
    s.uniforms.grit={value:field}
    s.uniforms.riverDay=day
    s.vertexShader='varying vec3 deck;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndeck=position;')
    s.fragmentShader='uniform sampler2D grit; uniform float riverDay; varying vec3 deck;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec4 patina=texture2D(grit,deck.xz*.36);
      float distLane=${closestLane(z=>'abs(deck.z-'+z.toFixed(1)+')')};
      float tracks=1.-smoothstep(.10,.45,abs(abs(distLane-1.27)-.475));
      float asphalt=step(.039,deck.y)*step(deck.y,.042);
      vec4 dust=texture2D(grit,deck.xz*vec2(.068,.94));
      vec4 chips=texture2D(grit,deck.xz*.227+deck.y*.235);
      diffuseColor.rgb*=(.56+.38*patina.b+.54*chips.a)*(1.-asphalt*tracks*.29);
      // Cuatro manchas de luz por tablero sin doce PointLight adicionales.
      float cx=${deckCenter};
      ${delta?'cx+=14.*clamp(floor((deck.x-cx)/14.+.5),-1.,1.);':''}
      float shoulder=smoothstep(4.3,7.08,abs(deck.x-cx)+.6*(dust.b-.5));
      float seam=abs(fract((deck.x-cx)*.5+.017*patina.b)-.5);
      float joint=1.-smoothstep(.003,.016,seam);
      float crack=1.-smoothstep(.002,.016,abs(distLane-1.25+.075*(dust.b-.5)));
      diffuseColor.rgb*=1.+asphalt*(.36*(dust.b-.5)-.25*joint-.4*crack);
      diffuseColor.rgb+=vec3(.165,.118,.086)*shoulder*asphalt*(.35+dust.b);
      diffuseColor.rgb*=1.-.36*asphalt*smoothstep(2.44,2.7,distLane);
      vec2 delta=vec2(abs(deck.x-cx)-4.77,distLane-2.);
      float pool=exp(-dot(delta,delta)*.53)*(1.-smoothstep(.16,.75,deck.y));
      totalEmissiveRadiance+=vec3(.92,.58,.26)*pool*(1.-riverDay)*diffuseColor.rgb;
    `)
  }
  function batch(arr,mat,name,z){
    const g=new T.BufferGeometry()
    const buffer=new T.InterleavedBuffer(new Float32Array(arr),9)
    for(const [i,key] of ['position','normal','color'].entries())g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,3,3*i))
    const o=new T.Mesh(g,mat)
    o.name=name
    o.castShadow=o.receiveShadow=mat===solids
    scene.add(o)
    if(delta)parts.push({z,mesh:o})
  }
  for(const [arr,mat,name,key] of [[body,solids,'Viaductos de acero','body'],[light,bulbs,'Balizas y luminarias','light']]){
    if(delta)spans.forEach(({z,[key]:start},i)=>batch(arr.slice(start,spans[i+1]?.[key]),mat,name,z))
    else batch(arr,mat,name)
  }
  box.dispose();cyl.dispose()
  return {bulbs,parts}
}

export function waterways(scene,roots=[]){
  const field=flowField(),clock={value:0},day={value:1},rain={value:0}
  const bridgeZ={value:new Float32Array(crossings)}
  water(scene,field,clock,day,bridgeZ,roots,rain)
  const {bulbs,parts}=bridges(scene,field,day)
  const update=(time,sun=1,precipitation=0)=>{
    clock.value=time
    rain.value=precipitation
    day.value=sun
    bulbs.color.setScalar(.52+(1-sun)*3.2)
  }
  update.setBridges=zs=>{
    if(!delta)return
    for(const {z,mesh} of parts)mesh.visible=zs.includes(z)
    for(let i=0;i<crossings.length;i++){
      const z=crossings[i]
      bridgeZ.value[i]=zs.includes(z)?z:-1000
    }
  }
  return update
}
