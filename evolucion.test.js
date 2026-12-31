import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame} from './sim.js'
import {urbanStage,cityGrowth} from './evolucion.js'

test('El crecimiento depende de instalaciones terminadas y tecnologías de la misma ciudad',()=>{
 const g=createGame(4)
 const build=(type,progress=1,hp=1)=>g.entities.push({type,progress,hp,team:0})
 assert.equal(urbanStage(g).buildings,4)
 build('mine');build('turret');build('tower');build('lab',.999);build('nuclear',1,0)
 assert.equal(urbanStage(g).next,'Barrio · 1 edificio')
 build('lab')
 assert.equal(urbanStage(g).level,1)
 build('solar')
 assert.equal(urbanStage(g).next,'Ciudad · 2 tecnologías')
 g.teams[0].tech.push('auto','grid')
 assert.equal(urbanStage(g).level,2)
 build('nuclear');build('factory')
 g.teams[0].tech.push('weapons','flight')
 assert.equal(urbanStage(g).level,3)
 assert.equal(urbanStage(g).next,'')
 assert.equal(urbanStage(g,1).level,0)
 g.teams[0].dark=true
 assert.equal(urbanStage(g).powered,false)
 assert.equal(urbanStage(g).level,3)
 g.entities.at(-1).hp=0
 assert.equal(urbanStage(g).level,2)
})

test('Las ampliaciones permanecen en la base, sin alterar la selección ni acumular objetos',()=>{
 const root=new T.Group(),update=cityGrowth()(root,0)
 assert.equal(root.children.length,2)
 let triangles=0
 for(const level of [1,2,3]){
  update(level,1,true)
  let total=0
  for(const mesh of root.children){
   assert.ok(mesh.visible)
   total+=mesh.geometry.index.count/3
   const p=mesh.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    assert.ok(Math.hypot(p.getX(i),p.getZ(i))<1)
    assert.ok(p.getY(i)>1&&p.getY(i)<2.68)
   }
  }
  assert.ok(total>triangles&&total<1500)
  triangles=total
 }
 update(0,1,true)
 assert.ok(root.children.every(mesh=>!mesh.visible))
 assert.equal(new T.Raycaster().intersectObject(root).length,0)
 assert.equal(root.children.length,2)
})

test('Se comparte la geometría entre equipos, con iluminación independiente',()=>{
 const grow=cityGrowth(),a=new T.Group(),b=new T.Group()
 const first=grow(a,0),second=grow(b,1)
 first(2,1,true);second(2,1,false)
 assert.equal(a.children[0].geometry,b.children[0].geometry)
 const light=a.children[1].material.color,off=b.children[1].material.color
 const night=light.r
 first(2,0,true)
 assert.ok(night>light.r&&light.r>off.r)
 first(2,1,false)
 assert.ok(light.equals(off))
})
