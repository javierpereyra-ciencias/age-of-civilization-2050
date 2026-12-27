import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {model} from './models.js'
import {fleet} from './fleet.js'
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
