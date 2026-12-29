import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'

const first=(g,type,team=1)=>g.entities.find(e=>e.type===type&&e.team===team)

for(const level of ['tranquila','normal','dificil'])test('La tecnológica paga un dron y reconoce la red antes de la primera oleada · '+level,()=>{
  const g=createGame()
  g.setLevel(level)
  g.setPersonalities('tecnologica','militarista')
  const t=g.teams[1],departure=t.wave
  g.step(5)
  assert.deepEqual(t.intel.contacts,[])
  while(!t.scoutId&&g.time<departure)g.step(1)
  const scout=first(g,'drone')
  assert.ok(scout&&t.tech.includes('auto'))
  assert.equal(t.scoutId,scout.id)
  assert.equal(scout.task,'move')
  assert.equal(t.intel.sources.length,0)
  const copy=createGame()
  assert.ok(copy.load(g.save()))
  for(const game of [g,copy])game.step(16)
  assert.deepEqual(copy.teams[1].intel,t.intel)
  assert.ok(t.intel.sources.includes(first(g,'solar',0).id))
  assert.ok(t.intel.seenAt<departure)
  assert.equal(t.scoutId,null)
  assert.ok(g.entities.some(u=>u.id===scout.id&&u.x>60))
})

test('La fábrica responde a antiaéreas, aeronaves y columnas terrestres observadas',()=>{
  for(const [type,group,answer] of [['tower','aa','tank'],['heli','air','drone'],['tank','tanks','heli']]){
    const g=createGame()
    g.setPersonalities('militarista','expansionista')
    const t=g.teams[1]
    t.nextScout=900
    t.tech.push('auto','flight')
    const group0=g.entities.filter(u=>u.team===0&&u.type==='tank')
    group0.forEach((u,i)=>Object.assign(u,{type,x:82,z:28+i*3,hp:defs[type].hp,maxHp:defs[type].hp}))
    g.step(3.3)
    assert.ok(t.intel[group]>0)
    assert.equal(first(g,'factory').queue[0]?.key,answer)
  }
})

test('El puesto no puede ver detrás del humo ni seguir objetivos fuera de vista',()=>{
  const g=createGame()
  g.setPersonalities('defensiva','militarista')
  // Aislar el puesto fijo. Una patrulla móvil podría perseguir y volver a ver al blanco.
  const data=g.save()
  data.entities=data.entities.filter(e=>e.team!==1||['hq','wind','solar'].includes(e.type))
  data.teams[1].metal=0
  assert.ok(g.load(data))
  const t=g.teams[1],target=first(g,'tank',0)
  t.nextScout=t.wave=900
  Object.assign(target,{x:82,z:28})
  g.clouds.push({x:target.x,z:target.z,r:4,start:-1,until:5,team:0})
  g.step(4)
  assert.deepEqual(t.intel.contacts,[])
  g.step(2)
  const observed=t.intel.contacts.find(c=>c.id===target.id)
  assert.ok(observed)
  Object.assign(target,{x:15,z:19})
  g.step(3)
  assert.deepEqual(t.intel.contacts.find(c=>c.id===target.id),observed)
  g.step(66)
  assert.ok(!t.intel.contacts.some(c=>c.id===target.id))
})
