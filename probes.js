import * as T from 'three'
import {mountain,river,size} from './world.js'
import {defs} from './sim.js'

// Sondas sobre el plano XZ. Cada celda contiene una aproximación de cielo
// visible y transferencia difusa local, en unidades de irradiancia lineal.
export function probeField(scene,lamps,enabled=true){
 const N=size+8,S=N*N,dirs=16
 const alpha=new Float32Array(S),source=new Float32Array(S)
 const terrain=new Float32Array(S),rgb=new Uint8Array(S*3),height=new Float32Array(S)
 const data=new Uint8Array(S*4),occluders=new Uint8Array(S)
 // Mapa auxiliar de altura y color para los rayos especulares del vidrio.
 const solid=new Uint8Array(S*4),moving=solid.slice(),first=solid.slice()
 const city=new T.DataTexture(moving,N,N)
 city.magFilter=city.minFilter=T.LinearFilter
 const reflections={value:0}
 const advanced=!new URLSearchParams(location.search).has('simple')
 const paint=[[13,119,111],[149,31,20],[79,35,149]]
 let lastVehicles=-10
 const target=new T.DataTexture(data,N,N)
 target.minFilter=target.magFilter=T.LinearFilter
 const axes=[],links=new Int32Array(S*dirs),weights=new Float32Array(S*dirs)
 const uniform={value:target},gain={value:enabled?1:0}
 for(let i=0;i<dirs;i++){
  const a=i*2*Math.PI/dirs
  axes.push(Array.from({length:9},(_,j)=>Math.round(Math.sin(a)*(j+1))*N+Math.round(Math.cos(a)*(j+1))))
 }
 const idx=(x,z)=>(z+4)*N+x+4
 const spill=new Float32Array(S)
 for(const [x,z] of lamps){
  for(let j=Math.floor(z)-4;j<=z+4;j++)for(let i=Math.floor(x)-4;i<=x+4;i++){
   spill[idx(i,j)]+=Math.exp(-.55*((i-x)**2+(j-z)**2))
  }
 }
 for(let z=-4;z<size+4;z++)for(let x=-4;x<size+4;x++)terrain[idx(x,z)]=mountain(x,z)
 // Se toma una muestra de la copa por grupo de vértices. La geometría
 // despejada durante la construcción queda bajo el suelo.
 function bake(entities){
  height.set(terrain);occluders.fill(0)
  const trees=scene.getObjectByName('Bosque andino y pastizal')?.geometry.attributes.position
  if(trees)for(let i=0;i<trees.count;i+=9){
   const x=Math.round(trees.getX(i)),z=Math.round(trees.getZ(i)),y=trees.getY(i)
   if(x<0||x>size||z<0||z>size)continue
   const k=idx(x,z)
   if(y>height[k]+.12){height[k]=y;occluders[k]=1}
  }
  for(const e of entities){
   if(defs[e.type].unit||e.team<0||e.type==='mine')continue
   const r=defs[e.type].radius*.76
   const h=({hq:7.3,solar:.76,wind:.8,barracks:2.2,factory:2.4,tower:3.3,nuclear:3.1,silo:1}[e.type]||2)*Math.ceil(e.progress*4)/4
   for(let z=Math.ceil(e.z-r);z<=e.z+r;z++)for(let x=Math.ceil(e.x-r);x<=e.x+r;x++){
    const k=idx(x,z);height[k]=h;occluders[k]=2
   }
  }
  for(let z=-4;z<size+4;z++)for(let x=-4;x<size+4;x++){
   const k=idx(x,z)
   const albedo=occluders[k]===2?[86,103,115]:occluders[k]===1?[22,35,10]:
    terrain[k]>.2?[54,49,44]:Math.abs(x-river(z))<4.5?[7,38,45]:[62,55,28]
   rgb.set(albedo,3*k)
   solid.set(albedo,4*k)
   solid[k*4+3]=Math.min(255,Math.round(16*height[k]))
   let blocked=0
   for(let a=0;a<dirs;a++){
    const offsets=axes[a]
    let slope=0,hit=k
    // Marcha en cada azimut. Se conserva la mayor elevación del horizonte.
    for(let j=0;j<9;j++){
     const id=k+offsets[j]
     if(id<0||id>=S||Math.abs((id%N)-(k%N))>9)break
     const t=(height[id]-terrain[k]-.32)/(j+1)
     if(t>slope){slope=t;hit=id}
    }
    const fraction=slope*slope/(1+slope*slope)
    blocked+=fraction
    // El cielo abierto se aproxima por el suelo iluminado del entorno.
    const sample=fraction>.18?hit:k+offsets[2]
    links[k*dirs+a]=(sample<0||sample>=S||Math.abs(sample%N-k%N)>9)?k:sample
    weights[k*dirs+a]=(.18+.48*fraction)/dirs
   }
   alpha[k]=1-.77*blocked/dirs
  }
 }
 let topology='',last=-10
 function refresh(t,entities,dir,sun,day,cheap){
  if(!enabled)return
  const detailed=advanced&&!cheap
  const changed=reflections.value!==Number(detailed)
  reflections.value=Number(detailed)
  if(changed||t-last>=(cheap?1:.42)){
  last=t
  const stamp=entities.filter(e=>e.team>=0&&e.type!=='mine'&&!defs[e.type].unit).map(e=>e.id+'-'+Math.ceil(e.progress*4)).join()
  if(topology!==stamp){topology=stamp;bake(entities)}
  const horizontal=Math.max(.01,Math.hypot(dir.x,dir.z))
  const dx=dir.x/horizontal,dz=dir.z/horizontal,dy=dir.y/horizontal
  const offsets=Array.from({length:12},(_,j)=>Math.round(dx*(j+1))+N*Math.round(dz*(j+1)))
  for(let k=0;k<S;k++){
   let lit=1
   for(let j=0;j<12;j++){
    const id=k+offsets[j]
    if(id<0||id>=S||Math.abs((id%N)-(k%N))>12)break
    if(height[id]>height[k]+.2+dy*(j+1)){lit=.09;break}
   }
   source[k]=lit*dir.y*sun.intensity
  }
  for(let k=0;k<S;k++){
   let r=0,g=0,b=0
   for(let j=k*dirs;j<(k+1)*dirs;j++){
    const q=links[j],w=weights[j]*source[q]
    r+=w*rgb[q*3];g+=w*rgb[q*3+1];b+=w*rgb[q*3+2]
   }
   const glow=spill[k]*(1-day)*228
   data[k*4]=Math.min(255,r*sun.color.r+glow)
   data[k*4+1]=Math.min(255,g*sun.color.g+.61*glow)
   data[k*4+2]=Math.min(255,b*sun.color.b+.28*glow)
   data[k*4+3]=Math.round(alpha[k]*255)
  }
  if(detailed){
   // Segundo rebote difuso de Jacobi, leyendo el pase completo anterior.
   first.set(data)
   for(let k=0;k<S;k++){
    let r=0,g=0,b=0
    for(let j=k*dirs+1;j<(k+1)*dirs;j+=2){
     const q=links[j],w=weights[j]*2/255
     r+=w*rgb[q*3]*first[4*q]
     g+=w*rgb[q*3+1]*first[4*q+1]
     b+=w*rgb[q*3+2]*first[4*q+2]
    }
    data[k*4]=Math.min(255,Math.round(first[k*4]+r))
    data[k*4+1]=Math.min(255,Math.round(first[k*4+1]+g))
    data[k*4+2]=Math.min(255,Math.round(first[k*4+2]+b))
   }
  }
  target.needsUpdate=true
  lastVehicles=-10
  }
  if(detailed&&t-lastVehicles>=.10){
   lastVehicles=t
   moving.set(solid)
   for(const e of entities){
    if(e.team<0||!defs[e.type].unit||defs[e.type].air)continue
    const i=4*idx(Math.round(e.x),Math.round(e.z))
    if(moving[i+3]>18)continue
    moving.set(e.type==='worker'||e.type==='engineer'?[159,90,14]:paint[e.team],i)
    moving[i+3]=17
   }
   city.needsUpdate=true
  }
 }
 const prepared=new WeakSet()
 function attach(root){
  if(!enabled)return
  root.traverse(o=>{
   const m=o.material
   if(!m||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||prepared.has(m))return
   prepared.add(m)
   const original=m.onBeforeCompile,cache=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>cache+'-austral-field'
   m.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer)
    shader.uniforms.localField=uniform;shader.uniforms.localGain=gain
    shader.uniforms.cityField={value:city};shader.uniforms.traceGlass=reflections
    shader.vertexShader='varying vec3 australWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #ifdef USE_INSTANCING
        australWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        australWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
      #include <project_vertex>
    `)
    shader.fragmentShader='uniform sampler2D cityField;uniform float traceGlass;uniform sampler2D localField;uniform float localGain;varying vec3 australWorld;\n'+shader.fragmentShader.replace('vec3 landscape=texture2D(valley,st,-.82).rgb;',`
      vec3 landscape=texture2D(valley,st,-.82).rgb;
      if(traceGlass>.5 && ray.y<.45){
       // Muestreo en espacio mundial. El mapa de altura no depende de la cámara.
       for(int n=0;n<14;n++){
        float u=float(n);
        vec3 q=australWorld+ray*(1.55+u*(.54+.055*u));
        vec2 uv=(q.xz+4.5)/${N}.;
        vec4 hit=texture2D(cityField,uv);
        if(hit.a*15.9375>=q.y){
         vec4 light=texture2D(localField,uv);
         float fade=1.-smoothstep(9.,14.,u);
         vec3 reflected=hit.rgb*(light.a*1.24+light.rgb);
         landscape=mix(landscape,reflected,fade*.73);
         break;
        }
       }
      }
    `).replace('#include <lights_fragment_end>',`
     vec3 oriented=transformDirectionByInverseViewMatrix(normal,viewMatrix);
     vec2 probeUV=(australWorld.xz+1.05*oriented.xz+4.5)/${N}.;
     vec4 local=texture2D(localField,probeUV);
     float amount=localGain*(1.-smoothstep(1.5,9.,australWorld.y));
     float skyOpen=mix(1.,local.a,amount);
     irradiance=irradiance*skyOpen+local.rgb*amount*(1.-.57*oriented.y);
     iblIrradiance*=skyOpen;
     #include <lights_fragment_end>
    `)
   }
  })
 }
 attach(scene)
 return {attach,refresh}
}
