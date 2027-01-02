import test from 'node:test'
import assert from 'node:assert/strict'
import {capitalUnderAttack,createGame} from './sim.js'

const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
function hit(g,target){
  const tank=first(g,'tank',target.team===0?1:0)
  const {x,z}=tank,before=target.hp
  Object.assign(tank,{x:target.x+5,z:target.z,cool:30,burst:{target:target.id,left:1,wait:0}})
  g.step(.05)
  Object.assign(tank,{x,z})
  assert.ok(target.hp<before)
}

test('Cada ciudad comienza con una torre. Solo responde a los impactos en su capital',()=>{
  const g=createGame()
  for(const team of [0,1,2]){
    const tower=first(g,'siren',team),hq=first(g,'hq',team)
    assert.equal(g.entities.filter(e=>e.type==='siren'&&e.team===team).length,1)
    assert.equal(tower.sounding,false)
    hit(g,first(g,'factory',team))
    assert.equal(tower.sounding,false)
    hit(g,hq)
    assert.equal(tower.sounding,true)
    assert.equal(g.entities.filter(e=>e.sounding).length,1)
    g.step(4)
    hit(g,hq)
    g.step(5.9)
    assert.equal(tower.sounding,true)
    g.step(.2)
    assert.equal(tower.sounding,false)
  }
})

test('Derribar la torre silencia la alarma sin terminar la partida y un ingeniero puede reponerla',()=>{
  const g=createGame(),tower=first(g,'siren'),hq=first(g,'hq'),id=first(g,'engineer').id
  const rebuild=()=>g.build(id,'siren',tower.x,tower.z)
  assert.match(rebuild(),/Ya tenés/)
  hit(g,hq)
  tower.hp=1
  hit(g,tower)
  assert.equal(tower.sounding,false)
  assert.equal(first(g,'siren'),undefined)
  assert.equal(capitalUnderAttack(hq,g.time),true)
  assert.equal(g.winner,null)
  const recovered=createGame()
  assert.ok(recovered.load(g.save()))
  assert.equal(first(recovered,'siren'),undefined)
  assert.equal(rebuild(),undefined)
  assert.match(rebuild(),/Ya tenés/)
  g.step(.1)
  assert.equal(first(g,'siren').sounding,false)
  g.step(15)
  assert.equal(first(g,'siren').progress,1)
  hit(g,hq)
  assert.equal(first(g,'siren').sounding,true)
})

test('La alarma conserva el tiempo restante al cargar y cesa cuando cae el centro cívico',()=>{
  const g=createGame(),loaded=createGame()
  hit(g,first(g,'hq'))
  g.step(4)
  assert.ok(loaded.load(JSON.parse(JSON.stringify(g.save()))))
  assert.equal(first(loaded,'siren').sounding,true)
  loaded.step(2.1)
  assert.equal(first(loaded,'siren').sounding,false)
  first(g,'hq').hp=0
  g.step(.1)
  assert.equal(first(g,'siren').sounding,false)
})
