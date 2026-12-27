import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {missiles} from './missile.js'
import {industry} from './industry.js'
import {wrecks} from './wrecks.js'
import {mortars} from './mortar.js'

const wind=seconds=>({x:0,z:seconds*.18})
const points=scene=>scene.children.find(o=>o.isPoints).geometry
function valid(scene){
 const g=points(scene)
 for(const a of Object.values(g.attributes)){
  assert.ok(g.drawRange.count<=a.count)
  assert.ok(a.array.subarray(0,g.drawRange.count*a.itemSize).every(Number.isFinite))
 }
}
test('Todos los perímetros y relojes siguen visibles al exceder el presupuesto de polvo',()=>{
 const scene=new Scene(),fx=missiles(scene)
 const zones=Array.from({length:15},(_,x)=>({x,z:20,r:9,start:0,until:90}))
 const step=(t,z)=>fx.update(t,45,[],z,null,{blast:9},720,1,[],wind)
 for(let i=0;i<3;i++)fx.blast({x:i,z:6},0)
 step(.22,zones)
 const rings=()=>scene.children.filter(o=>o.visible&&o.geometry?.type==='RingGeometry')
 const timers=rings().filter(o=>o.geometry.parameters.innerRadius>1)
 assert.equal(timers.length,zones.length)
 assert.ok(timers.every(o=>o.geometry.drawRange.count===240))
 assert.equal(rings().filter(o=>o.scale.x===9).length,30)
 valid(scene)
 step(14,[])
 assert.equal(fx.bursts,0)
 assert.equal(rings().length,0)
 assert.equal(points(scene).drawRange.count,0)
})
test('Vapor de las dos torres a favor del viento, con variación por desgaste',()=>{
 const scene=new Scene(),fx=industry(scene)
 const plant={type:'nuclear',progress:1,x:22,z:32,hp:700,maxHp:700,id:2}
 fx(1,1,[plant],720,wind)
 const g=points(scene),original=g.attributes.plume.array.slice(0,72)
 assert.equal(g.drawRange.count,36)
 assert.ok(g.attributes.position.array.slice(0,108).some((v,i)=>i%3===2&&v>33))
 plant.hp=130
 fx(1,1,[plant],720,wind)
 valid(scene)
 assert.notDeepEqual(g.attributes.plume.array.slice(0,72),original)
 fx(2,1,[],720,wind)
 assert.equal(g.drawRange.count,0)
})
test('Colapso simultáneo de centrales, vapor, fragmentos y posterior limpieza',()=>{
 const scene=new Scene(),fx=wrecks(scene)
 for(let i=0;i<25;i++)fx.add({kind:'nuclear',progress:1,x:i+5,z:10,team:0,fromId:i},0)
 fx.update(.3,720,wind)
 valid(scene)
 const rubble=scene.children.find(o=>o.isInstancedMesh)
 assert.equal(rubble.count,24*9)
 assert.ok(rubble.instanceMatrix.array.every(Number.isFinite))
 assert.ok(points(scene).attributes.particle.array.some((v,i)=>i%4===2&&v===-3))
 fx.update(15,720,wind)
 assert.equal(rubble.count,0)
 assert.equal(fx.fires.length,0)
 assert.equal(points(scene).drawRange.count,0)
})
test('El polvo de mina dura más que el de mortero y se disipa',()=>{
 const scene=new Scene(),fx=mortars(scene)
 for(let i=0;i<24;i++)fx.blast({kind:i%2?'mine':'gunner',x:i,z:8},0)
 fx.update(.16,720,1,wind)
 valid(scene)
 fx.update(2,720,1,wind)
 assert.equal(points(scene).drawRange.count,12*30)
 fx.update(3,720,1,wind)
 assert.equal(points(scene).drawRange.count,0)
})

function vehicle(kind,blast){
 const scene=new Scene(),fx=wrecks(scene)
 const e={kind,x:44,z:60,team:0,fromId:4,yaw:.64,from:{x:43,z:60,blast}}
 assert.ok(fx.add(e,0))
 const mesh=scene.children.find(o=>o.isGroup)
 function step(t){
  fx.update(t,720,wind)
  valid(scene)
  const g=points(scene),heat=g.attributes.particle
  return Array.from({length:g.drawRange.count},(_,i)=>heat.getZ(i))
 }
 return {fx,mesh,e,step}
}
test('Las ruedas del blindado quedan apoyadas sin rebote, giro ni vuelco, incluso bajo el misil',()=>{
 for(const blast of [0,.6,.7,1,1.6]){
  const {fx,mesh,e,step}=vehicle('tank',blast)
  assert.equal(fx.fires[0].lit,0)
  for(let i=0;i<140;i++){
   step(i/10)
   assert.deepEqual(mesh.position.toArray(),[e.x,0,e.z])
   assert.deepEqual(mesh.rotation.toArray().slice(0,3),[0,e.yaw,0])
   assert.equal(mesh.scale.y,mesh.scale.x)
  }
 }
})
test('El minero recibe impulso, vuelca y prende después de aterrizar',()=>{
 let distance=0
 for(const blast of [.6,1.6]){
  const {fx,mesh,e,step}=vehicle('worker',blast)
  const {lit,x}=fx.fires[0]
  assert.ok(lit>0&&x-e.x>distance)
  distance=x-e.x
  assert.ok(step(lit/2).every(h=>h>=0&&h<=1),'En vuelo solo quedan las chispas del estallido')
  assert.ok(mesh.position.y>2)
  assert.ok(step(lit+1).some(heat=>heat>1))
  assert.ok(mesh.matrix.makeRotationFromQuaternion(mesh.quaternion).elements[5]<0)
  assert.equal(step(lit+14).length,0)
  assert.equal(fx.fires.length,0)
 }
})
test('Tras la explosión, el fuego se apaga, el humo se aclara y se disipa por completo',()=>{
 const {fx,step}=vehicle('tank',1)
 const burst=step(.1),fire=step(2),black=step(6.6),gray=step(10)
 assert.ok(burst.length&&burst.every(h=>h>=0&&h<=1))
 assert.ok(fire.length&&fire.every(h=>h>1))
 assert.ok(black.length&&black.every(h=>h===-1))
 assert.ok(gray.length&&gray.length<black.length&&gray.every(h=>h===-2))
 assert.equal(step(13.1).length,0)
 assert.equal(fx.fires.length,1)
 step(14)
 assert.equal(fx.fires.length,0)
})
