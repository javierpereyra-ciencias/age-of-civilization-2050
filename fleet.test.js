import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {model} from './models.js'
import {fleet} from './fleet.js'
import {uploadActive} from './dynamicBuffers.js'
import {plantSurface} from './archSurface.js'

test('La flota conserva ruedas, selección y sombras, incluso con más de 64 vehículos',()=>{
 const scene=new T.Scene(),vehicles=fleet(scene),items=[]
 for(let i=0;i<66;i++){
  const mesh=model('tank')
  mesh.position.set(i*4,0,0)
  mesh.rotation.y=i*.13
  mesh.userData.animate(1,true)
  mesh.userData.animate(1.2,true)
  items.push({mesh,parts:vehicles.prepare(mesh,'tank')})
 }
 vehicles.draw(items)
 const matrix=new T.Matrix4()
 for(const [piece,batch] of items[23].parts){
  assert.equal(batch.count,64)
  assert.equal(batch.castShadow,piece.castShadow)
  batch.getMatrixAt(23,matrix)
  assert.deepEqual(matrix.elements,piece.matrixWorld.elements.map(Math.fround))
 }
 assert.ok(items[65].parts.every(([piece])=>piece.visible))
 const ray=new T.Raycaster(new T.Vector3(0,5,0),new T.Vector3(0,-1,0))
 assert.ok(ray.intersectObject(items[0].mesh,true).length)
 for(const {mesh} of items)mesh.visible=false
 vehicles.draw(items)
 assert.ok(scene.children.every(o=>!o.count&&!o.visible))
})
test('La flota usa las matrices ya calculadas por la escena en cada cuadro',()=>{
 const scene=new T.Scene(),vehicles=fleet(scene),mesh=model('tank')
 scene.add(mesh)
 const parts=vehicles.prepare(mesh,'tank')
 for(const x of [2,17]){
  mesh.position.x=x
  mesh.rotation.y=.1*x
  scene.updateMatrixWorld()
  vehicles.draw([{mesh,parts}],true)
  for(const [piece,batch] of parts){
   const m=new T.Matrix4()
   batch.getMatrixAt(0,m)
   assert.deepEqual(m.elements,piece.matrixWorld.elements.map(Math.fround))
   assert.deepEqual(batch.instanceMatrix.updateRanges,[{start:0,count:16}])
  }
 }
})
test('Las cargas parciales no acumulan rangos ni actualizan lotes vacíos',()=>{
 for(const size of [3,4,16]){
  const attr=new T.BufferAttribute(new Float32Array(size*120),size)
  uploadActive(attr,0)
  assert.equal(attr.version,0)
  for(const n of [100,3,120]){
   uploadActive(attr,n)
   assert.deepEqual(attr.updateRanges,[{start:0,count:size*n}])
  }
 }
})
test('Las centrales comparten geometría pero se deterioran de forma independiente',()=>{
 const a=model('nuclear'),b=model('nuclear')
 const x=plantSurface(a),y=plantSurface(b)
 x.userData.damageLevel.value=.84
 assert.equal(y.userData.damageLevel.value,0)
 assert.equal(a.children[0].geometry,b.children[0].geometry)
 assert.ok(x.normalMap===y.normalMap&&x.normalMap.generateMipmaps)
 x.dispose()
 y.dispose()
})
