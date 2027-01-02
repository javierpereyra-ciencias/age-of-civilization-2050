import {waterways} from './river.js'
import {noise,groundMaterial,boulderMaterial} from './biomeGround.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {canopy} from './biomeCanopy.js'
import {groundMarks} from './groundMarks.js'
import * as T from 'three'
import {river,height,bridge,size,crossings,cordillera,bases,delta,shore,halfWidth,pampa} from './world.js'
import {defs} from './sim.js'

// La semilla fija mantiene las mismas costas y bosques en cada partida.
function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const { sin, cos, abs, min, max, hypot, PI } = Math
const sat = n => max(0, min(1, n))
const mix = (a,b,t) => a + (b-a)*t
const color = h => new T.Color(h)
// Las texturas y los márgenes de plantación se diseñaron para la orilla
// del Valle, a 4,6 del eje. En el Delta se miden desde cada costa.
const bankAt=(x,z)=>delta?4.6+shore(x,z):abs(x-river(z))

function relief(x,z) {
  const margin=max(0,-x,-z,x-size,z-size)
  const base=height(x,z)
  if(!margin && base<=0) return base
  const folds=.4*noise(.04*x,.04*z)+.32*noise(.082*x,.087*z)+.28*noise(.18*x,.18*z)
  const wall=sat((margin-3)/35)*(5+24*folds)*sat((bankAt(x,z)-5)/14)*(delta?.19:cordillera?1.36:1)
  // El fondo es más accidentado que la zona jugable. Se conserva la planta
  // de las montañas que usa A*, incluidos los pasos entre dos laderas.
  const h=base+wall
  if(h<.06)return h
  const ridge=1-abs(2*noise(x*.32+folds,z*.26)-1)
  return max(.02,h+sat(h*.52)*((ridge-.56)*1.88+(noise(x*.82,z*.81)-.5)*.93))
}
function steep(x,z){
  // Gradiente local en dos direcciones, sólo durante la siembra.
  return hypot(relief(x+.5,z)-relief(x-.5,z),relief(x,z+.5)-relief(x,z-.5))
}
// Caminos de ripio que cruzan el valle entre los centros de población.
function mountainRoads(){
  const [home,north,south]=bases,[upper,center,lower]=crossings
  // Los dos ramales occidentales rodean los macizos por fuera y vuelven
  // al río por corredores anchos. Los orientales convergen en la retaguardia.
  const junction=[126,center]
  const result=[[[home.x,home.z],[44,center],[60,center],[92,center],[112,center],junction]]
  for(const [z,base,side] of [[upper,north,-1],[lower,south,1]]){
    result.push([[home.x,home.z],[31,center+side*16],[31,z-side*9],[33,z-side*3],
      [39,z],[65,z],[100,z],[113,z-side*2],[base.x,base.z]])
    result.push([junction,[126,center+side*16],[129,center+side*31],[base.x,base.z]])
  }
  return result
}
// Dos colectoras rodean las lomas, con un camino de ripio por cada puente.
function pampaRoads(){
  const [home,north,south]=bases
  const paths=crossings.map(z=>[[40,z],[62,z],[112,z],[139,z]])
  paths.push([[home.x,home.z],[40,home.z]])
  for(const [city,sign] of [[north,-1],[south,1]]){
    const outer=sign<0?crossings[0]:crossings.at(-1)
    paths.push([[40,home.z],[43,home.z+sign*18],[40,home.z+sign*36],[40,outer]])
    paths.push([[139,home.z],[139,home.z+sign*36],[city.x,city.z],[139,outer]])
  }
  return paths
}
const roads=pampa?pampaRoads():cordillera||delta?mountainRoads():[
  [[28,60],[35,61],[44,61],[51,60],[70,60],[72,58],[72,40],[76,30],[80,27]],
  [[72,58],[71,64],[74,72],[78,88],[81,93]],
  [[44,61],[46,57],[48,47],[49,33],[51,27],[55,25],[72,25],[80,27],[94,28]],
  [[44,61],[48,66],[48,78],[47,87],[49,93],[54,95],[72,95],[81,93],[94,92]]
]
const segments=roads.flatMap(path=>path.slice(1).map(([a,b],i)=>{
  const [x,z]=path[i], dx=a-x,dz=b-z
  return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)}
}))
function trail(x,z) {
  if(pampa?(x<24||x>154||z<12||z>168):cordillera||delta?(x<24||x>134||z<18||z>142):(x<25||x>97||z<22||z>98))return 100
  let d2=100
  for(const seg of segments){
    const a=x-seg.x, b=z-seg.z
    const t=sat((a*seg.dx+b*seg.dz)*seg.inv)
    d2=min(d2,(a-t*seg.dx)**2+(b-t*seg.dz)**2)
  }
  return Math.sqrt(d2)
}


export function terrain(scene,entities=[]) {
  const rng=randomGenerator(2050)
  const range=(a,b)=>mix(a,b,rng())
  const choose=arr=>arr[Math.floor(rng()*arr.length)]
  function add(mesh,name,shadow=true) {
    mesh.name=name
    mesh.castShadow=shadow
    mesh.receiveShadow=true
    scene.add(mesh)
    return mesh
  }
  const roots=[], leaves=canopy(randomGenerator(1835))
  const towns=entities.filter(e=>e.type==='hq')
  const portals=crossings.map(z=>({z,x:river(z)}))
  const extension=delta?14:0
  // El ensanche pertenece sólo al eje del puente, sin deformar los cruces.
  function roadDistance(x,z){
    let d=trail(x,z)/(cordillera?1.55:1)
    for(const p of portals){
      const dx=abs(x-p.x)-extension,dz=abs(z-p.z)
      if(dz>5||dx>12)continue
      const shoulder=1+1.75*sat((11.8-dx)*.23)
      d=min(d,hypot(dz/shoulder,max(0,dx-10.5)))
    }
    return d
  }
  const crossing=(x,z,pad)=>portals.some(p=>abs(x-p.x)<7.1+extension+pad&&abs(z-p.z)<3.28+pad)
  const urban=(x,z)=>towns.some(e=>x>=e.x-11&&x<=e.x+10.7&&z>=e.z-8&&z<=e.z+11.6)
  const clear=(x,z,r)=>!urban(x,z)&&!crossing(x,z,r+.88)&&!entities.some(e=>
    (e.x-x)**2+(e.z-z)**2<((defs[e.type]?.radius||.8)+r)**2)

  // Las caras de los cantos rodados proceden de un icosaedro de vértices
  // perturbados. Los guijarros comparten la misma malla en todas las riberas.
  const stones=[],shades=[],stoneIdx=[]
  const poly=[0,1].map(n=>mergeVertices(new T.IcosahedronGeometry(1,n).deleteAttribute('normal').deleteAttribute('uv')))
  function stone(x,y,z,r){
    const start=stones.length/3
    const proto=poly[Number(r>.32)],shape=proto.attributes.position
    for(const i of proto.index.array)stoneIdx.push(start+i)
    const theta=range(0,PI),u=cos(theta),v=sin(theta)
    const tone=color(choose([0x897e72,0x948e7c,0x75786f,0x636766,0x868581,0x969385]))
    const aspect=range(.61,1.36),h=range(.46,1.03)
    for(let i=0;i<shape.count;i++){
      const a=shape.getX(i),b=shape.getY(i),c=shape.getZ(i)
      // Superelipsoide erosionado, limitado por un plano de fractura oblicuo.
      const s=r*(.83+.33*noise(x+a*8,z+c*9+b))/(a**4+b**4+c**4)**.16
      stones.push(x+s*(a*u-c*v), y+s*(min(b,.77+a*.29+c*.13)*h-.14), z+s*(a*v+c*u)*aspect)
      const l=.48+.42*b+.29*noise(a*17+x,c*31+z)
      shades.push(tone.r*l,tone.g*l,tone.b*l)
    }
    roots.push([x,z,r,start,stones.length/3,false,0])
  }
  function tree(x,y,z,h,broad){
    const start=leaves.count()
    leaves.tree(x,y,z,h,broad)
    roots.push([x,z,h*(broad?.52:.37),start,leaves.count(),false,1])
  }
  // Rodales de distinta edad y densidad, con corredores abiertos cerca de los depósitos.
  const clusters=pampa?[[15,85],[17,98],[25,73],[39,76],[35,107],[49,98],[74,34],[107,73],[75,110],[106,145]]:
    delta?[[16,68],[15,86],[39,68],[42,94],[26,96],[16,93],[80,45],[81,59],[78,101],[82,116],[53,56],[53,99],[109,69],[108,91]]:
    cordillera?[[16,68],[15,86],[39,68],[42,94],[26,96],[16,93],[40,56],[43,110],[63,61],[62,101],[117,69],[118,91]]:
    [[16,52],[37,48],[20,71],[42,70],[11,64],[33,76],[44,55],[27,45],[9,47],[12,56],[26,49],[39,72]]
  for(let i=0;i<(pampa?178:delta?222:cordillera?205:157);i++) {
    const x=range(-12,size+12),z=range(-12,size+12)
    if(hypot(x-bases[0].x,z-bases[0].z)>23)clusters.push([x,z])
  }
  for(const [cx,cz] of clusters){
    const count=range(8,23),broad=rng()<(pampa?.77:delta?.92:cordillera?.075:.36)
    for(let j=0;j<count;j++){
      const x=cx+range(-5,5),z=cz+range(-5,5),y=relief(x,z)
      if(bankAt(x,z)<(delta?9.6:5.6)||trail(x,z)<(cordillera?3.65:1.92)||y>2.85||y<-.1||!clear(x,z,1.6))continue
      if(y>.1&&steep(x,z)>.91)continue
      if(roots.some(([a,b])=>(x-a)**2+(z-b)**2<1.04))continue
      const near=entities.some(e=>hypot(x-e.x,z-e.z)<10)
      if(rng()<.09)stone(x,y,z,range(.21,.65))
      else tree(x,y-min(.39,y*.5),z,range(1.28,near?3.2:4.65),rng()<.82?broad:!broad)
    }
  }
  // Macizos en los claros y en torno a las laderas.
  for(let i=0;i<540;i++){
    const x=range(0,size),z=range(0,size)
    if(!clear(x,z,.85)||bankAt(x,z)<(delta?7.6:6)||trail(x,z)<(cordillera?3.25:2)||height(x,z)>1.2)continue
    const n=range(1,4)
    for(let j=0;j<n;j++){
      const a=x+range(-.63,.63),b=z+range(-.63,.63)
      const y=relief(a,b)
      if(y>.1&&steep(a,b)>.76)continue
      tree(a,y,b,range(.52,1.35),true)
    }
  }
  for(let i=0;i<(delta?230:880);i++){
    const z=range(-4,size+4),side=choose([-1,1]),x=river(z)+side*(range(4.23,5.48)+(delta?halfWidth(z)-4.6:0))
    if(bridge(z)||crossing(x,z,.54))continue
    const radius=.093+rng()**2*.58
    stone(x,max(-.58,relief(x,z)),z,radius)
    const count=range(0,3)
    for(let j=0;j<count;j++){
      const a=x+range(-.56,.56),b=z+range(-.41,.41)
      stone(a,max(-.51,relief(a,b)),b,range(.046,.18))
    }
    if(rng()<.16)tree(x+side*.96,0,z,range(.57,1.24),true)
  }
  for(let i=0;i<460;i++){
    const x=range(0,size),z=range(0,size)
    if(bankAt(x,z)<6||!clear(x,z,1.1)||trail(x,z)<(cordillera?2.65:1.5))continue
    const h=relief(x,z)
    if(h>5||h<.1&&rng()<.8)continue
    stone(x,h,z,h>.2?range(.43,1.18):range(.16,.37))
  }
  poly.forEach(p=>p.dispose())
  const stoneGeo=new T.BufferGeometry()
  stoneGeo.setAttribute('position',new T.Float32BufferAttribute(stones,3))
  stoneGeo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  stoneGeo.setIndex(stoneIdx)
  stoneGeo.computeVertexNormals()
  const flow=waterways(scene,roots)
  const marks=groundMarks()
  const valleyMaterial=groundMaterial(marks)
  const rocks=add(new T.Mesh(stoneGeo,boulderMaterial(valleyMaterial.userData.stone)),'Morrenas y cantos rodados')

  // Oclusión de contacto horneada con un índice espacial.
  const bins=new Map()
  const key=(x,z)=>Math.floor(x/4)+100*Math.floor(z/4)
  for(const root of roots){
    const k=key(root[0],root[1])
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(root)
  }
  function occlusion(x,z) {
    const k=key(x,z)
    let ao=1
    for(const delta of [-101,-100,-99,-1,0,1,99,100,101]){
      const neighbors=bins.get(k+delta)
      if(!neighbors)continue
      for(const [a,b,r,,,hidden] of neighbors){
        if(hidden)continue
        const d=(x-a)**2+(z-b)**2
        ao*=.38+.62*sat(d/(r*r*1.81))
      }
    }
    return max(.22,ao)
  }

  // La malla comparte normales. En UV se interpolan las distancias al camino
  // y al eje del río para que el sombreador defina los bordes por píxel.
  const coords=[],xyz=[],tints=[],uvs=[],idx=[],baseTints=[]
  for(let i=-51;i<0;i+=3) coords.push(i)
  for(let i=0;i<=size;i+=.625) coords.push(i)
  for(let i=size+3;i<=size+51;i+=3) coords.push(i)
  const width=coords.length
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
    const x=coords[i]+range(-.12,.12),z=coords[j]+range(-.12,.12)
    const y=relief(x,z)
    const moisture=.51*noise(.068*x,.068*z)+.32*noise(.18*x,.18*z)+.17*noise(.52*x,.52*z)
    const tint=color(0x38462a).lerp(color(0xaf944b),sat(moisture*3.23-.96))
    tint.lerp(color(0x394824),sat((noise(x*.126+5,z*.115)-.44)*1.36))
    if(cordillera)tint.lerp(color(0x587467),sat(.82-abs(x-river(z))*.023+.32*moisture))
    if(delta)tint.lerp(color(0x377633),sat(.56+moisture*.36))
    if(pampa)tint.lerp(color(0xa5a14c),sat(.38+moisture*.45-abs(x-river(z))*.002))
    tint.multiplyScalar(range(.89,1.12))
    baseTints.push(tint.r,tint.g,tint.b)
    tint.multiplyScalar(occlusion(x,z))
    xyz.push(x,y-.022,z)
    tints.push(tint.r,tint.g,tint.b)
    uvs.push(min(6,roadDistance(x,z)),bankAt(x,z))
    if(i&&j){
      const d=i+j*width,c=d-1,b=d-width,a=b-1
      if(rng()<.5)idx.push(a,c,b,b,c,d)
      else idx.push(a,c,d,a,d,b)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  add(new T.Mesh(geo,valleyMaterial),pampa?'Llanura pampeana':delta?'Delta del Paraná':cordillera?'Paso Cordillerano':'Valle cordillerano',false)
  // Al despejar una parcela desaparecen también las sombras de contacto.
  const natural=new Float32Array(baseTints)
  function refreshShade(x,z,r){
    const col=geo.attributes.color,p=geo.attributes.position
    const lo=coords.findIndex(v=>v>=x-r),hi=coords.findLastIndex(v=>v<=x+r)
    for(let j=0;j<width;j++){
      if(abs(coords[j]-z)>r)continue
      for(let i=lo;i<=hi;i++){
        const k=j*width+i,l=occlusion(p.getX(k),p.getZ(k))
        col.setXYZ(k,l*natural[k*3],l*natural[k*3+1],l*natural[k*3+2])
      }
      col.addUpdateRange((j*width+lo)*3,(hi-lo+1)*3)
    }
    col.needsUpdate=true
  }

  // Los claros, las zonas bajas y las orillas reciben especies diferentes.
  const herbStart=leaves.count()
  const herbs=delta?[0x639430,0x9cae4e,0x6ea84a,0x617d27,0x587432]:[0x746c29,0xadb048,0xce9844,0x697027,0x666928,0xc3ab65]
  for(let i=0;i<(pampa?9200:delta?7500:6450);i++){
    let a=range(0,size),b=range(0,size)
    if(delta&&i>=6450)a=river(b)+choose([-1,1])*(halfWidth(b)+range(.11,1.2))
    const bank=bankAt(a,b), reeds=bank<5.82&&bank>4.7
    if((bank<5.4&&!reeds)||trail(a,b)<1.5||height(a,b)>.36||!clear(a,b,.22))continue
    const count=range(2,5)
    const tint=color(choose(herbs)).multiplyScalar(range(.87,1.38))
    const start=leaves.count()
    for(let j=0;j<count;j++){
      const x=a+range(-.61,.61),z=b+range(-.61,.61)
      const h=reeds?range(.34,delta?.64:.65):range(.14,.41)
      if(roadDistance(x,z)>1.3)leaves.herb(x,relief(x,z),z,h,tint)
    }
    roots.push([a,b,.62,start,leaves.count(),false,1])
  }
  const trees=add(leaves.mesh(),pampa?'Talares y pastizal pampeano':delta?'Monte ribereño y juncales':'Bosque andino y pastizal')
  if(delta)trees.material.color.multiply(color(0xb0ffca))
  const attributes=[rocks.geometry.attributes.position,trees.geometry.attributes.position]
  let nextCheck=0
  const cleared=new WeakSet()
  const update=(time,live=entities,day=1,wind=.35,rain=0,simTime=time,profile='realista',hail=0)=>{
    flow(time,day,rain)
    marks.update(simTime,live,rain,profile,hail)
    leaves.breeze.value=time
    leaves.gale.value=1+1.7*Math.max(0,wind-.35)
    leaves.damp.value=marks.moisture.value
    if(time<nextCheck&&time>=nextCheck-.4)return
    nextCheck=time+.4
    for(const e of live){
      const d=defs[e.type]
      if(!d||d.unit||cleared.has(e))continue
      cleared.add(e)
      let affected=0
      for(const root of roots){
        const [x,z,r,start,end,hidden,kind]=root
        if(hidden||(x-e.x)**2+(z-e.z)**2>(d.radius+r)**2)continue
        root[5]=true
        if(!kind||start<herbStart)affected=max(affected,d.radius+r*2.36+.2)
        if(start===end)continue
        const attr=attributes[kind]
        for(let i=start;i<end;i++)attr.setY(i,-6)
        attr.addUpdateRange(start*3,(end-start)*3)
        attr.needsUpdate=true
      }
      if(affected)refreshShade(e.x,e.z,affected)
    }
  }
  update.setBridges=flow.setBridges
  update.impact=marks.impact
  update.resetMarks=marks.reset
  update.marks=marks
  return update
}
