import * as T from 'three'
import {uploadActive} from './dynamicBuffers.js'

// Un lote por pieza de prototipo. Los originales mantienen la jerarquía animada
// y la selección por rayos. Cada instancia conserva su transformación exacta.
export function fleet(scene){
 const batches=new Map(),moving=new Set(['tank','tomahawk','worker','heli','drone'])
 function prepare(root,type){
  if(!moving.has(type))return
  const parts=[]
  root.traverse(o=>{
   if(!o.isMesh)return
   let batch=batches.get(o.geometry)
   if(!batch){
    batch=new T.InstancedMesh(o.geometry,o.material,64)
    batch.name='Flota '+type
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.castShadow=o.castShadow
    batch.receiveShadow=o.receiveShadow
    batch.count=0
    batch.visible=false
    scene.add(batch)
    batches.set(o.geometry,batch)
   }
   parts.push([o,batch])
  })
  return parts
 }
 function draw(items,matricesReady=false){
  for(const batch of batches.values())batch.count=0
  for(const {mesh,parts} of items.values()){
   if(!parts||!mesh.visible)continue
   if(!matricesReady)mesh.updateMatrixWorld(true)
   for(const [piece,batch] of parts){
    // Si se supera la capacidad se sigue dibujando la pieza individual.
    piece.visible=batch.count>=batch.instanceMatrix.count
    if(!piece.visible)batch.setMatrixAt(batch.count++,piece.matrixWorld)
   }
  }
  for(const batch of batches.values()){
   batch.visible=batch.count>0
   if(!batch.visible)continue
   batch.computeBoundingSphere()
   uploadActive(batch.instanceMatrix,batch.count)
  }
 }
 return {prepare,draw}
}
