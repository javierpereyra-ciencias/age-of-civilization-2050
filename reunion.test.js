import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={hash:'#delta'}
const {createGame}=await import('./sim.js')
const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
const newest=(g,type)=>g.entities.findLast(e=>!e.team&&e.type===type)

test('Reunión solo en edificios de producción propios terminados y terreno accesible',()=>{
  const g=createGame(),b=first(g,'barracks')
  for(const other of [first(g,'hq',1),first(g,'solar'),first(g,'tank')])
    assert.ok(g.rally(other.id,44,80))
  b.progress=.5
  assert.ok(g.rally(b.id,44,80))
  b.progress=1
  assert.equal(g.rally(b.id,44.2,79.9),undefined)
  for(const p of [[NaN,80],[60,Infinity],[-8,80],[b.x,b.z],[80,52],[75,59]]) {
    assert.ok(g.rally(b.id,...p))
    assert.deepEqual(b.rally,{x:44,z:80})
  }
  assert.equal(g.rally(b.id),undefined)
  assert.equal(b.rally,undefined)
})

test('Centro, complejo y fábrica envían refuerzos a su propia bandera incluso al reanudar',()=>{
  const g=createGame()
  const orders=[['hq','gunner',44],['barracks','soldier',48],['factory','tank',52]]
  for(const [type,unit,x] of orders){
    const b=first(g,type)
    assert.equal(g.rally(b.id,x,80),undefined)
    assert.equal(g.train(b.id,unit),undefined)
  }
  g.step(5)
  const next=createGame()
  assert.equal(next.load(JSON.parse(JSON.stringify(g.save()))),true)
  assert.equal(newest(next,'soldier').task,'move')
  next.step(22)
  for(const [type,unit,x] of orders){
    const u=newest(next,unit)
    assert.deepEqual(first(next,type).rally,{x,z:80})
    assert.equal(u.task,'idle')
    assert.ok(Math.hypot(u.x-x,u.z-80)<1,unit)
  }
})

test('Cambiar la bandera solo afecta a futuras salidas y los civiles conservan su oficio',()=>{
  const g=createGame(),hq=first(g,'hq')
  g.rally(hq.id,44,80)
  for(const unit of ['soldier','worker','gunner'])assert.equal(g.train(hq.id,unit),undefined)
  g.step(6)
  const soldier=newest(g,'soldier')
  g.rally(hq.id,52,80)
  assert.deepEqual(soldier.dest,{x:44,z:80})
  g.step(6)
  assert.equal(newest(g,'worker').task,'gather')
  g.rally(hq.id)
  g.step(8)
  assert.equal(newest(g,'gunner').task,'idle')
})

test('Al perder los puentes, la tropa no recibe una ruta imposible al salir',()=>{
  const g=createGame(),b=first(g,'barracks')
  assert.equal(g.rally(b.id,111,80),undefined)
  assert.equal(g.train(b.id,'soldier'),undefined)
  for(const bridge of g.entities.filter(e=>e.type==='bridge'))bridge.hp=0
  g.step(4)
  assert.equal(newest(g,'soldier').task,'idle')
  assert.equal(b.rally,undefined)
  assert.ok(g.events.some(e=>e.fromId===b.id&&e.text?.includes('cancelado')))
})
