import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {defs} from './sim.js'
import {canopy} from './biomeCanopy.js'
import {size} from './world.js'
import {urbanBuilding,urbanLevel,cityGrowth} from './evolucion.js'

// Urbanización de los tres núcleos. El segundo mapa almacena iluminancia estática.
export function district(scene,initial,marks){
 const lamps=[[-9.18,1.2],[-6.7,3.18],[-5.8,-1.15],[-2.15,3.54],[1.89,5.72],[2.85,3.5],[6.1,-.1],[8.6,2.08],[4.05,-2.6],[-5.25,-3.45],[-1.4,9.95],[3.2,8.1]]
 const paths=[
  'M-8 -2 L-8 4','M-8 6.25 V8 Q-8 9.4 -6.5 9.4 H3 Q5.1 9.4 5.1 7 V-3 Q5.1 -4.1 6.5 -4.1 H7 V-3',
  'M-8 0 H-4.9 Q-4.2 0 -4.2 1 V3 Q-4.2 4.5 -2.8 4.5 H3.8 Q5.1 4.5 5.1 3',
  'M-4.2 1 V-5 H-6','M0 3 V5.9','M0 8 V9.4','M5.1 1 H10','M7 -3.8 V1'
 ].map(s=>new Path2D(s))
 const make=light=>{
  const c=document.createElement('canvas')
  const w=c.width=c.height=1024,ctx=c.getContext('2d')
  ctx.translate(512,512);ctx.scale(w/24,w/24)
  if(light){
   ctx.fillStyle='#000';ctx.fillRect(-12,-12,24,24)
   for(const [x,z] of lamps){
    const g=ctx.createRadialGradient(x,z,0,x,z,2.5)
    g.addColorStop(0,'#ffdda5');g.addColorStop(.38,'#99572b');g.addColorStop(1,'#542c1000')
    ctx.fillStyle=g;ctx.fillRect(x-2.5,z-2.5,5,5)
   }
  }else{
   ctx.lineJoin='round'
   ctx.fillStyle='#777771';ctx.beginPath();ctx.arc(3,-7,2.31,0,Math.PI*2);ctx.fill()
   ctx.strokeStyle='#e8dcb7';ctx.lineWidth=.05
   ctx.beginPath();ctx.arc(3,-7,1.66,0,Math.PI*2);ctx.stroke()
   ctx.fillStyle='#dbdcd6'
   for(const x of [2.45,3.32])ctx.fillRect(x,-7.78,.23,1.56)
   ctx.fillRect(2.56,-7.11,.9,.22)
   ctx.fillStyle='#63676a';ctx.fillRect(-2,-7.76,3.1,1.52);ctx.fillRect(-2,-7.7,1.44,5)
   for(let i=0;i<11;i++){
    const a=i*Math.PI*2/11
    ctx.fillStyle='#e0ae60';ctx.fillRect(3+2.12*Math.cos(a),-7+2.12*Math.sin(a),.16,.16)
   }
   for(const [width,color] of [[2.18,'#565858'],[2.09,'#b2ab99'],[1.78,'#d5cfbf'],[1.7,'#494d50'],[1.44,'#bab9aa'],[1.39,'#505357']]){
    ctx.lineWidth=width;ctx.strokeStyle=color
    for(const p of paths)ctx.stroke(p)
   }
   // Juntas del hormigón y rodadas difusas. Los trazos siguen el eje curvo.
   ctx.save()
   ctx.globalCompositeOperation='source-atop'
   for(const [x,z,angle,n] of [[-8,-1.9,0,15],[5.1,-2.8,0,21],[-7,9.4,-Math.PI/2,23],[-4.2,-4.9,0,14],[-3,4.5,-Math.PI/2,15]]){
    ctx.save();ctx.translate(x,z);ctx.rotate(angle)
    for(const sign of [-1,1]){
     for(let j=0;j<n;j++){
      ctx.fillStyle='rgba(40,37,31,.52)'
      ctx.fillRect(sign*.96-.092,j*.45,.184,.025)
      if(j%9===2){
       ctx.fillStyle='#282e34'
       ctx.fillRect(sign*.82-.07,j*.45,.14,.27)
       ctx.fillStyle='#888780'
       for(let k=0;k<5;k++)ctx.fillRect(sign*.82-.07,j*.45+.055*k,.14,.018)
      }
     }
     for(const u of [.23,.61]){
      ctx.fillStyle='rgba(29,24,22,.14)'
      ctx.fillRect(sign*u-.065,0,.13,n*.45)
     }
    }
    ctx.restore()
   }
   ctx.restore()
   ctx.strokeStyle='#e3be75';ctx.setLineDash([.33,.27]);ctx.lineWidth=.032
   for(const p of paths)ctx.stroke(p)
   ctx.fillStyle='#d4d4c6'
   for(const [x,z,a] of [[0,4.39,0],[-6.14,0,Math.PI/2],[5.1,2.6,0],[.6,9.4,Math.PI/2]]){
    ctx.save();ctx.translate(x,z);ctx.rotate(a)
    for(let j=-3;j<=3;j++)ctx.fillRect(.18*j-.045,-.24,.092,.48)
    ctx.restore()
   }
   const data=ctx.getImageData(0,0,w,w)
   let seed=76
   for(let j=0;j<data.data.length;j+=4){
    seed=Math.imul(seed,1664525)+1013904223|0
    const u=j/4%w,v=Math.floor(j/4/w)
    const grain=(seed/2147483648)*18+3*Math.cos(j*.03)+
      4*Math.sin(u*.061+1.4*Math.sin(v*.13))+2*Math.sin(v*.022+u*.032)
    for(let k=0;k<3;k++)data.data[j+k]+=grain
   }
   ctx.putImageData(data,0,0)
  }
  const texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return texture
 }
 const road=new T.MeshStandardMaterial({map:make(false),emissiveMap:make(true),emissive:0xffdeb4,alphaTest:.48,roughness:.82})
 const ground=new T.PlaneGeometry(24,24).rotateX(-Math.PI/2)
 const pole=[],cities=[]
 let seed=156
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const gardens=canopy(rand)
 const utilities=[],sources=[]
 for(const hq of initial.filter(e=>e.type==='hq')){
  // Cada ciudad tiene su propio alumbrado para poder apagarse por separado.
  const street=road.clone(),bulbs=new T.MeshBasicMaterial(),light=[]
  // La misma proyección mundial evita cortar las huellas en las veredas.
  if(marks)street.onBeforeCompile=shader=>{
   shader.uniforms.roadScars={value:marks.map}
   shader.uniforms.soaked=marks.moisture
   shader.vertexShader='varying vec2 roadSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    roadSite=(modelMatrix*vec4(position,1.)).xz/${size.toFixed(1)};
   `)
   shader.fragmentShader='varying vec2 roadSite;uniform sampler2D roadScars;uniform float soaked;\n'+shader.fragmentShader
    .replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     vec4 marks=texture2D(roadScars,roadSite);
     diffuseColor.rgb*=1.-.18*soaked-.41*marks.r;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.024,.022),marks.g);
     diffuseColor.rgb*=1.-.73*marks.b;
     diffuseColor.rgb+=vec3(.073,.051,.034)*marks.a;
    `)
    .replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor-=soaked*(.36+.18*marks.r);
    `)
  }
  cities.push({team:hq.team,street,bulbs})
  const base=new T.Mesh(ground,street)
  base.position.set(hq.x,.006,hq.z);base.receiveShadow=true;scene.add(base)
  for(const [dx,dz] of lamps){
   const x=hq.x+dx,z=hq.z+dz
   sources.push([x,z])
   pole.push(new T.CylinderGeometry(.022,.035,1.04,6).translate(x,.52,z),new T.BoxGeometry(.23,.05,.09).translate(x+.07,1.04,z),
    new T.CylinderGeometry(.051,.081,.165,8).translate(x,.09,z),
    new T.BoxGeometry(.024,.18,.023).rotateZ(-.77).translate(x+.06,.946,z))
   utilities.push(new T.BoxGeometry(.2,.067,.2).translate(x,.036,z))
   light.push(new T.BoxGeometry(.16,.04,.094).translate(x+.096,1.016,z))
  }
  // Pastos bajos en los espacios entre las curvas y los bloques industriales.
  for(const [cx,cz,w,d] of [[-4.36,7,2.65,1.92],[2.89,6.98,1.56,2.06],
    [-6.21,2.29,1.16,1.8],[8.31,-1.35,1.84,1.32],[8,-7.42,2.84,1.05],
    [4.2,-3.04,.85,1.52],[-3.15,-6.77,1.57,2.9],[-9.99,.25,1.02,4.88]]){
   for(let k=0;k<w*d*10;k++){
    const x=cx+w*(rand()-.5),z=cz+d*(rand()-.5)
    const tint=new T.Color(rand()>.35?0x8c8b44:0x526028).multiplyScalar(.68+rand()*.72)
    gardens.herb(hq.x+x,.01,hq.z+z,.17+rand()**2*.43,tint)
   }
  }
  for(const [dx,dz] of [[-4.56,7.05],[3.19,7.15],[-9.29,2.78],[6.09,-7.7]]){
   const x=hq.x+dx,z=hq.z+dz
   utilities.push(new T.BoxGeometry(.71,.09,.76).translate(x,.057,z),
    new T.BoxGeometry(.41,.54,.42).translate(x,.36,z),
    new T.BoxGeometry(.46,.034,.45).translate(x,.65,z))
   for(let j=0;j<5;j++)pole.push(new T.BoxGeometry(.26,.026,.025).translate(x,.51-.048*j,z+.21))
   for(let i=-2;i<=2;i++)pole.push(new T.BoxGeometry(.023,.48,.023).translate(x+i*.35,.24,z-.44))
   for(let i=0;i<3;i++)pole.push(new T.BoxGeometry(1.42,.014,.014).translate(x,.44-.15*i,z-.44))
  }
  scene.add(new T.Mesh(mergeGeometries(light),bulbs))
 }
 const boxes=new T.Mesh(mergeGeometries(utilities),new T.MeshStandardMaterial({color:0xb3b7b3,roughness:.66}))
 const patches=gardens.mesh()
 boxes.castShadow=boxes.receiveShadow=patches.castShadow=patches.receiveShadow=true
 scene.add(boxes,patches)
 const steel=new T.Mesh(mergeGeometries(pole),new T.MeshStandardMaterial({color:0x344048,roughness:.58,metalness:.4}))
 steel.castShadow=true;scene.add(steel)
 // Un único lote de penumbras bajo las bases y los móviles.
 const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`varying vec2 p;
 void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;
 void main(){float d=length(max(abs(p)-.35,0.));
 gl_FragColor=vec4(.004,.006,.009,.54*(1.-smoothstep(.08,.65,d)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),shade,512)
 shadows.frustumCulled=false;scene.add(shadows)
 const mat=new T.Matrix4(),footprint=new T.Vector3()
 const buildings=[]
 function update(entities,day,t,teams,wind=.35){
  gardens.breeze.value=t
  gardens.gale.value=1+1.7*Math.max(0,wind-.35)
  let n=0
  for(let i=0;i<teams.length;i++)buildings[i]=0
  for(const e of entities){
   const d=defs[e.type]
   if(!d.unit&&e.team>=0&&urbanBuilding(e))buildings[e.team]++
   if(d.air||e.fall>0||n===512)continue
   const r=d.radius*(d.unit?1.36:1.38)
   if(e.type==='tank'||e.type==='tomahawk'||e.type==='worker'){
    // La sombra de contacto sigue el largo y la orientación del chasis.
    mat.makeRotationY(e.yaw||0).scale(footprint.set(r*.79,1,r*1.12))
   }else mat.makeScale(r,1,r)
   shadows.setMatrixAt(n++,mat.setPosition(e.x,.045,e.z))
  }
  shadows.count=n
  uploadActive(shadows.instanceMatrix,n)
  const night=1-T.MathUtils.smoothstep(day,.05,.76)
  update.night=night
  for(let i=0;i<teams.length;i++)update.levels[i]=urbanLevel(buildings[i],teams[i].tech.length)
  for(const {team,street,bulbs} of cities){
   const on=!teams?.[team].dark&&teams?.[team].alive!==false
   street.emissiveIntensity=on?.46*night:0
   if(on)bulbs.color.setRGB(.75+night*6,.69+night*3,.53+night)
   else bulbs.color.setRGB(.06,.06,.07)
  }
 }
 update.sources=sources
 update.levels=[]
 update.growth=cityGrowth()
 return update
}
