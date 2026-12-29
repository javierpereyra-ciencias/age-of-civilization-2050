import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,isSource} from './sim.js'

function start(){
  const g=createGame()
  assert.equal(g.setPersonalities('expansionista','militarista'),true)
  return g
}
const units=(g,i,type)=>g.entities.filter(u=>u.team===i&&u.type===type)
const finds=(g,i)=>g.entities.filter(v=>v.foundBy===i&&v.amount>0)
const mined=(g,i)=>finds(g,i).filter(v=>v.amount<(v.type==='metal'?600:350))

test('La expansión adelanta al geólogo, aumenta el personal y explota las dos reservas neutrales',()=>{
  const g=start()
  g.step(120)
  assert.equal(units(g,1,'geologist').length,1)
  assert.equal(units(g,1,'worker').length,7)
  assert.deepEqual(new Set(mined(g,1).map(v=>v.type)),new Set(['metal','crystal']))
  assert.ok(finds(g,1).every(v=>v.team===-1))
  assert.equal(units(g,2,'geologist').length,0)
  assert.equal(units(g,2,'worker').length,5)
  g.step(120)
  assert.equal(units(g,2,'geologist').length,1)
  assert.ok(mined(g,2).length>0)
  for(const i of [1,2])assert.ok(finds(g,i).length<=6)
})

test('La prospección rival conserva el campamento y el progreso al reanudar',()=>{
  const g=start()
  g.step(37)
  const [u]=units(g,1,'geologist')
  assert.equal(u.task,'dig')
  const copy=createGame()
  assert.ok(copy.load(g.save()))
  assert.deepEqual(units(copy,1,'geologist')[0],u)
  g.step(55)
  copy.step(55)
  assert.deepEqual(finds(copy,1),finds(g,1))
  assert.deepEqual(units(copy,1,'worker'),units(g,1,'worker'))
})

test('Un apagón corta la prospección y evita reponer al geólogo',()=>{
  const g=start()
  g.step(37)
  for(const u of g.entities)if(u.team===1&&isSource(u.type))u.hp=0
  g.step(25)
  assert.ok(g.teams[1].dark)
  const [u]=units(g,1,'geologist')
  assert.equal(u.task,'idle')
  u.hp=0
  g.step(65)
  assert.equal(units(g,1,'geologist').length,0)
  assert.equal(finds(g,1).length,0)
  assert.ok(!units(g,1,'hq')[0].queue.some(q=>q.key==='geologist'))
})
