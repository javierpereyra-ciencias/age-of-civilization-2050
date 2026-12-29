import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,isSource} from './sim.js'

const list=(g,type,team=1)=>g.entities.filter(e=>e.type===type&&e.team===team)
const first=(g,type,team)=>list(g,type,team)[0]

test('El complejo rival forma infantería en paralelo con los mineros sin duplicar cupos',()=>{
  const g=createGame()
  g.step(10)
  for(const team of [1,2]){
    assert.equal(first(g,'hq',team).queue[0]?.key,'worker')
    assert.equal(first(g,'barracks',team).queue[0]?.key,'soldier')
  }
  g.step(15)
  assert.ok([1,2].includes(list(g,'soldier').length))
  assert.equal(list(g,'soldier',2).length,1)
  assert.equal(list(g,'worker').length,5)
})

test('El centro vuelve a entrenar infantería si cae el complejo',()=>{
  const g=createGame()
  first(g,'barracks').hp=0
  g.step(16)
  assert.equal(first(g,'hq').queue[0]?.key,'soldier')
  g.step(6)
  assert.equal(list(g,'soldier').length,1)
})

test('El artillero rival se forma en el complejo y respeta la primera cuota de apoyo',()=>{
  const g=createGame()
  g.teams[1].wave=500
  g.teams[2].wave=500
  g.step(329)
  for(let i=0;i<10&&!first(g,'barracks').queue.length;i++)g.step(1)
  assert.equal(first(g,'barracks').queue[0]?.key,'gunner')
  g.step(12)
  assert.equal(list(g,'gunner').length,1)
})

test('La IA cuenta una sola vez el daño de la ráfaga y ajusta por armamento y apagón',()=>{
  for(const dark of [false,true]){
    const g=createGame()
    g.teams[0].tech.push('weapons')
    if(dark)for(const e of g.entities)if(e.team===0&&isSource(e.type))e.hp=0
    g.step(4)
    assert.equal(g.teams[0].dark,dark)
    assert.equal(defs.heli.burst,4)
    const base=2*defs.tank.hp*defs.tank.hit/defs.tank.delay+defs.heli.hp*defs.heli.hit/defs.heli.delay
    assert.ok(Math.abs(g.teams[1].seen-base*1.2*(dark?.5:1))<1e-7)
  }
})
