import test from 'node:test'
import assert from 'node:assert/strict'
import {groundMarks} from './groundMarks.js'
import {river,size} from './world.js'

function sample(m,x,z,channel){
  const {width,data}=m.map.image
  return data[4*(Math.floor(z*width/size)*width+Math.floor(x*width/size))+channel]
}
test('El suelo se moja con lluvia, conserva la humedad en pausa y se seca gradualmente',()=>{
  const m=groundMarks()
  m.update(0,[],0)
  m.update(3,[],1)
  const wet=m.moisture.value
  assert.ok(wet>.6&&wet<.7)
  m.update(3,[],0)
  assert.equal(m.moisture.value,wet)
  m.update(27,[],0)
  assert.ok(m.moisture.value>.2&&m.moisture.value<.25)
})
test('Orugas dobles sin unir posiciones ocultas ni tocar las entidades',()=>{
  const m=groundMarks(),tank={x:10,z:10,type:'tank'}
  m.update(0,[tank],0)
  tank.x=11
  m.update(.25,[tank],0)
  assert.deepEqual(tank,{x:11,z:10,type:'tank'})
  assert.ok(sample(m,10.5,10.46,0)>0)
  assert.ok(sample(m,10.5,9.54,0)>0)
  assert.equal(sample(m,10.5,10,0),0)
  m.update(.5,[],0)
  tank.x=12
  m.update(.75,[tank],0)
  assert.equal(sample(m,11.5,10.46,0),0)
  for(let i=1;i<=400;i++)m.update(i*.25+1,[],1)
  assert.equal(sample(m,10.5,10.46,0),0)
  assert.equal(m.enabled.value,0)
})
test('El agua y la infantería no dejan cráteres. Reiniciar limpia el mapa',()=>{
  const m=groundMarks()
  m.update(1,[],0)
  m.impact({type:'blast',x:river(60),z:60})
  m.impact({type:'destroy',kind:'soldier',x:30,z:30})
  assert.equal(m.enabled.value,0)
  m.impact({type:'destroy',kind:'mine',x:12,z:12})
  m.impact({type:'destroy',kind:'tank',x:17,z:17})
  m.impact({type:'nuke',x:33,z:34})
  m.update(2,[],0)
  assert.ok(sample(m,12,12,2)>220)
  assert.ok(sample(m,17,17,1)>100)
  assert.equal(sample(m,17,17,2),0)
  assert.ok(sample(m,33,34,2)>220)
  assert.ok(sample(m,33,40,1)>0)
  assert.ok(m.map.updateRanges.length>0)
  m.update(0,[],0)
  assert.equal(m.enabled.value,0)
  assert.ok(m.map.image.data.every(v=>v===0))
})
