import * as T from 'three'
import {river, height, bridge} from './world.js'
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

function batch(indexGround=false) {
  const xyz = [], rgb = [], indices=[]
  // Compartimos vértices de la planicie y mantenemos las aristas de la roca.
  function index(p,c) {
    if(p.index===undefined) {
      const i=xyz.length/3
      xyz.push(...p)
      rgb.push(c.r,c.g,c.b)
      if(p[1]<.3) p.index=i
      return i
    }
    return p.index
  }
  function triangle(a,b,c, ca,cb=ca,cc=ca) {
    if(indexGround) {
      indices.push(index(a,ca),index(b,cb),index(c,cc))
      return
    }
    xyz.push(...a,...b,...c)
    rgb.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b)
  }
  function mesh(material = new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide})) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    if(indexGround) g.setIndex(indices)
    g.computeVertexNormals()
    const m = new T.Mesh(g,material)
    m.receiveShadow = true
    return m
  }
  return {triangle,mesh,count:()=>xyz.length/3}
}

function grainMap() {
  const n = 256, p = new Uint8Array(n*n*4), rand = randomGenerator(395)
  for (let i = 0; i < p.length; i+=4) {
    const f = 194 + 60*rand()
    p[i] = f; p[i+1] = f; p[i+2] = f; p[i+3] = 255
  }
  const tex = new T.DataTexture(p,n,n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

function outside(x,z) {
  return max(0,-x,-z,x-120,z-120)
}
function relief(x,z) {
  const margin = outside(x,z)
  if (!margin) return height(x,z)
  const folds = 0.5 + 0.2*cos(x*.17+z*.19) + .2*sin(x*.32-z*.09) + .1*sin(x*.64+z*.62)
  // Retraso de la ladera para que la cámara no atraviese la corona exterior.
  const wall = sat((margin-4)/34) * (7+18*folds) * sat((abs(x-river(z))-5)/14)
  return height(x,z) + wall
}

// Caminos de ripio que cruzan el valle entre los centros de población.
const roads=[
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
  if(x<25||x>97||z<22||z>98) return 100
  let d2=100
  for(const seg of segments){
    const a=x-seg.x, b=z-seg.z
    const t=sat((a*seg.dx+b*seg.dz)*seg.inv)
    d2=min(d2,(a-t*seg.dx)**2+(b-t*seg.dz)**2)
  }
  return Math.sqrt(d2)
}

export function terrain(scene,entities=[]) {
  const rng = randomGenerator(2050)
  const range = (a,b) => mix(a,b,rng())
  const choose = arr => arr[Math.floor(rng()*arr.length)]
  const landscape = batch(true), riverbed = batch(), glitter = batch(), forest = batch(), civil = batch()
  const add = (mesh,name,cast=false) => {
    mesh.name = name
    mesh.castShadow = cast
    scene.add(mesh)
    return mesh
  }
  const roots = []
  const clear = (x,z,r) => !entities.some(e => (e.x-x)**2 + (e.z-z)**2 < ((defs[e.type]?.radius||.8)+r)**2)

  // Geometría de anillos compartida por árboles, afloramientos y matas.
  function frustum(x,y,z, r0,r1,h, n, base, angle, stretch=1) {
    const point = (i,r,dy) => {
      const phi = angle + 2*PI*i/n
      return [x+r*cos(phi),y+dy,z+r*sin(phi)*stretch]
    }
    const low = base.clone().multiplyScalar(.59)
    for(let j=0; j<n; j++) {
      const a=point(j,r0,0), b=point(j+1,r0,0), c=point(j,r1,h), d=point(j+1,r1,h)
      forest.triangle(a,c,b,low,base,low)
      if(r1) {
        forest.triangle(c,d,b,base,base,low)
        forest.triangle(c,[x,y+h,z],d,base)
      }
    }
  }
  function pine(x,y,z,h) {
    const start=forest.count()
    const theta=range(0,PI), crown=color(choose([0x22745c,0x427946,0x428855,0x216257,0x397c5b,0x659241]))
    frustum(x,y-.18,z,.052*h,.036*h,.65*h,4,color(0x775539),theta)
    frustum(x,y+.19*h,z,.236*h,0,h*.56,7,crown,theta)
    frustum(x,y+.39*h,z,.19*h,0,h*.50,7,crown.multiplyScalar(1.14),theta+.6)
    frustum(x,y+.60*h,z,.133*h,0,h*.43,6,crown.multiplyScalar(1.12),theta+.3)
    roots.push([x,z,h*.4,start,forest.count()])
  }
  function stone(x,y,z,r) {
    const start=forest.count()
    frustum(x,y-r*.37,z,r,r*.48,r*range(.76,1.46),5,color(choose([0xb2b1a3,0x7c8780,0x888e89,0x9ba29a])),rng()*PI,range(.65,1.2))
    roots.push([x,z,r,start,forest.count()])
  }
  const clusters=[[16,52],[37,48],[20,68],[42,70],[11,64],[33,76],[44,55],[27,45],[9,47]]
  for(let i=0;i<128;i++) {
    const x=range(-14,134), z=range(-14,134)
    if(hypot(x-28,z-60)>23) clusters.push([x,z])
  }
  for(const [cx,cz] of clusters) {
    const count=range(4,13)
    for(let j=0;j<count;j++){
      const x=cx+range(-4,4),z=cz+range(-4,4),y=relief(x,z)
      if(abs(x-river(z))<5.6 || trail(x,z)<2 || y>3 || y<-.1 || !clear(x,z,1.6)) continue
      if(roots.some(([a,b])=>(x-a)**2+(z-b)**2<1.35)) continue
      const near=entities.some(e => hypot(x-e.x,z-e.z)<10)
      if(rng()<.17) stone(x,y,z,range(.22,.73))
      else pine(x,y,z,range(1.25,near ? 2.65 : 4.25))
    }
  }
  for(let i=0;i<500;i++){
    const z=range(-12,132),x=river(z)+choose([-1,1])*range(3.65,5.05)
    if(!bridge(z)) stone(x,max(-.62,relief(x,z)),z,range(.08,.46))
  }

  // Mezcla de pastizales, pedregal, arena y nieve. La oclusión en el
  // suelo de los pinos se hornea en los colores para evitar luces extra.
  const bins = new Map()
  const key=(x,z)=>Math.floor(x/3)+100*Math.floor(z/3)
  for(const root of roots){
    const k=key(root[0],root[1])
    if(!bins.has(k)) bins.set(k,[])
    bins.get(k).push(root)
  }
  function sample(x,z) {
    const y=relief(x,z)
    const moisture=.44+.21*sin(.29*x+.39*z)+.17*sin(.68*x-.15*z)+.14*sin(.95*z+.74*x)+.16*rng()
    const tint=color(0x669951).lerp(color(0xb9c864),sat(moisture))
    tint.lerp(color(0x4a966a),sat(.5+.4*sin(x*.156+z*.176)+.25*cos(z*.274)))
    const bank=abs(x-river(z))
    tint.lerp(color(0xdac695),sat((6.1-bank)*1.25))
    const distance=trail(x,z)
    tint.lerp(color(0xc9b381),sat((1.52-distance)*1.28))
    tint.lerp(color(0xecd197),sat(1-abs(distance-.67)*3)*.47)
    if(y>.025) {
      tint.lerp(color(0x788073),sat(y*.65))
      tint.lerp(color(0x515f68),sat((y-1)*.19))
      tint.lerp(color(0xe3f8ff),sat((y-5+range(-1,1))*.56))
    } else {
      const k=key(x,z)
      for(const delta of [-101,-100,-99,-1,0,1,99,100,101]) {
        const neighbors=bins.get(k+delta)
        if(neighbors) for(const [a,b,r] of neighbors) {
          const d2=(x-a)**2+(z-b)**2
          tint.multiplyScalar(.54+.46*sat(d2/(r*r*1.5)))
        }
      }
    }
    tint.multiplyScalar(range(.9,1.15))
    return {p:[x,y-.022,z], tint}
  }

  // Malla fina cerca de los ríos y caminos. La corona de montañas
  // continúa fuera del tablero sin afectar al cálculo de rutas.
  const coords=[]
  for(let i=-51;i<0;i+=3) coords.push(i)
  for(let i=0;i<=160;i++) coords.push(i*.75)
  for(let i=123;i<=171;i+=3) coords.push(i)
  let prev
  for(const z of coords){
    const row=coords.map(x=>sample(x+range(-.18,.18),z+range(-.18,.18)))
    if(prev) for(let i=1;i<row.length;i++) {
      const a=prev[i-1], b=prev[i], c=row[i-1], d=row[i]
      if(rng()<.5){
        landscape.triangle(a.p,c.p,b.p,a.tint,c.tint,b.tint)
        landscape.triangle(b.p,c.p,d.p,b.tint,c.tint,d.tint)
      } else {
        landscape.triangle(a.p,c.p,d.p,a.tint,c.tint,d.tint)
        landscape.triangle(a.p,d.p,b.p,a.tint,d.tint,b.tint)
      }
    }
    prev=row
  }
  const ground = add(landscape.mesh(),'Valle cordillerano')
  const position=ground.geometry.attributes.position
  const uvs=new Float32Array(position.count*2)
  for(let i=0;i<position.count;i++){
    uvs[2*i]=position.getX(i)*.08
    uvs[2*i+1]=position.getZ(i)*.08
  }
  ground.geometry.setAttribute('uv',new T.BufferAttribute(uvs,2))
  ground.material.map=grainMap()
  ground.material.side=T.FrontSide

  // Barrancas turquesa, cauce profundo y pequeñas crestas móviles.
  let last
  for(let z=-51;z<=171;z+=.75){
    const row=[-5,-4,-3,-1,1,3,4,5].map(d=>{
      const c=color(0x076f99).lerp(color(0x36d5cb),sat((abs(d)-1)/3))
      c.lerp(color(0xa5f6e8),sat((abs(d)-4)))
      c.multiplyScalar(range(.84,1.12))
      if(bridge(z)) c.multiplyScalar(.58)
      return {p:[river(z)+d,-.45,z], c}
    })
    if(last) for(let i=1;i<row.length;i++){
      const a=last[i-1],b=last[i],c=row[i-1],d=row[i]
      riverbed.triangle(a.p,c.p,b.p,a.c,c.c,b.c)
      riverbed.triangle(b.p,c.p,d.p,b.c,c.c,d.c)
    }
    last=row
  }
  add(riverbed.mesh(),'Río de deshielo')
  for(let i=0;i<1070;i++){
    const z=range(-10,130), x=river(z)+range(-4.35,4.35), s=range(.085,.68)
    const c=color(choose([0x97f8ef,0x6dd7cb,0xe2fff9]))
    glitter.triangle([x-s*.14,0,z],[x,0,z+s],[x+s*.08,0,z+s*.19],c)
  }
  const mist=add(glitter.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false})),'Destellos')
  mist.position.y=-.43
  mist.receiveShadow=false

  // Ingeniería vial. Tablero, barandas, juntas, señalización y soportes.
  const block=new T.BoxGeometry().toNonIndexed().attributes.position
  function box(x,y,z,w,h,d,hex) {
    const point=i=>[x+w*block.getX(i),y+h*block.getY(i),z+d*block.getZ(i)]
    const c=color(hex)
    for(let i=0;i<block.count;i+=3) civil.triangle(point(i),point(i+1),point(i+2),c)
  }
  for(const z of [25,60,95]){
    const x=river(z)
    box(x,-.16,z,14,.32,6.35,0x536474)
    box(x,.013,z,14,.024,5.9,0x75848a)
    for(let i=-6;i<=6;i+=2) box(x+i,.032,z,1.1,.014,.076,0xffcc65)
    for(const s of [-1,1]) {
      box(x,.047,z+s*2.68,14,.045,.105,0xe9ecdf)
      box(x,.055,z+s*3.03,14,.16,.35,0xc6d4d4)
      box(x,.5,z+s*3.03,14,.09,.11,0xeff7f2)
      box(x,-.24,z+s*3.13,14,.16,.19,0x164859)
      for(let i=-6;i<=6;i+=1.5) box(x+i,.28,z+s*3.03,.10,.5,.1,0x1c4e5c)
      for(const side of [-1,1]){
        box(x+side*4,-.5,z+s*2.6,1,.91,.82,0x839196)
        box(x+side*6.8,.36,z+s*3.03,.44,.81,.46,0x164859)
        box(x+side*6.8,.81,z+s*3.03,.44,.16,.46,0xeaebae)
      }
    }
  }
  add(civil.mesh(),'Viaductos',true)

  // Praderas floridas. La hierba y los pétalos comparten lote con el bosque.
  for(let i=0;i<1330;i++){
    const x=range(0,120),z=range(0,120)
    if(abs(x-river(z))<5.4 || trail(x,z)<1.6 || height(x,z)>.2 || !clear(x,z,.4)) continue
    const flowering = rng()<.24
    const tint=color(choose([0xffbf36,0xfffbcc,0xffe057,0xf6eed7,0xe6906b]))
    const green=color(choose([0x699445,0x658c44,0x87a744,0xa6bc45]))
    const count=range(3,9)
    for(let j=0;j<count;j++){
      const a=x+range(-.65,.65), b=z+range(-.55,.55), h=range(.11,.36)
      forest.triangle([a-.08,-.03,b],[a+.08,-.03,b],[a+.06,h,b-.08],green)
      forest.triangle([a,-.03,b-.08],[a,-.03,b+.08],[a-.07,h*.75,b],green)
      if(flowering) forest.triangle([a-.05,h,b-.14],[a+.15,h,b-.1],[a+.055,h,b+.015],tint)
    }
  }
  const trees=add(forest.mesh(),'Bosques y praderas',true)
  const attr=trees.geometry.attributes.position
  let nextCheck=0
  const cleared=new Set()
  return (time,live=entities) => {
    mist.position.z=sin(time*.58)*.36
    mist.material.opacity=.42+sin(time*2)*.12
    if(time<nextCheck && time>=nextCheck-.4) return
    nextCheck=time+.4
    for(const e of live) {
      const d=defs[e.type]
      if(!d || d.unit || cleared.has(e)) continue
      cleared.add(e)
      for(const root of roots) {
        const [x,z,r,start,end]=root
        if(root[5] || (x-e.x)**2+(z-e.z)**2>(d.radius+r)**2) continue
        root[5]=true
        for(let i=start;i<end;i++) attr.setY(i,-6)
        attr.addUpdateRange(start*3,(end-start)*3)
        attr.needsUpdate=true
      }
    }
  }
}

