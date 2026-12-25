import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,techs,attackPower} from './sim.js'
import {blocked} from './world.js'

const units=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team)=>units(g,type,team)[0]
function until(g,condition,seconds=40){
  for(let step=0;step<seconds*20&&!condition();step++)g.step(.05)
  assert.ok(condition(),'No se cumplió la condición en '+seconds+' segundos simulados')
}
function platoon(n){
  const g=createGame(),hq=first(g,'hq'),factory=first(g,'factory')
  const initial=g.teams[0].pop
  assert.ok(g.train(factory.id,'soldier'))
  assert.ok(g.train(hq.id,'truck'))
  for(let i=0;i<n;i++)assert.equal(g.train(hq.id,'soldier'),undefined)
  assert.equal(g.train(factory.id,'truck'),undefined)
  assert.equal(g.teams[0].reserved,n+1)
  until(g,()=>units(g,'soldier').length===n&&first(g,'truck'))
  g.step(.05)
  assert.equal(g.teams[0].pop,initial+n+1)
  return {g,truck:first(g,'truck'),soldiers:units(g,'soldier'),initial}
}

test('Embarque mixto respeta plazas, población, identidad y salud al desembarcar',()=>{
  const {g,truck,soldiers,initial}=platoon(5)
  const ids=soldiers.map(s=>s.id),tank=first(g,'tank')
  for(const s of soldiers)s.hp-=9
  const health=new Map(soldiers.map(s=>[s.id,s.hp]))
  assert.ok(g.unload(tank.id))
  assert.equal(g.order([...ids,tank.id],truck.x,truck.z,truck.id),undefined)
  assert.equal(tank.task,'idle')
  until(g,()=>truck.cargo.length===defs.truck.capacity)
  assert.equal(truck.cargo.length,4)
  const [extra]=units(g,'soldier')
  assert.ok(g.order([extra.id],truck.x,truck.z,truck.id))
  const embarked=truck.cargo.map(s=>s.id)
  assert.equal(embarked.length,new Set(embarked).size)
  assert.ok(embarked.every(id=>!g.entities.some(e=>e.id===id)))
  assert.ok(g.order(embarked,40,60))
  assert.equal(g.order([truck.id],46,57),undefined)
  until(g,()=>truck.task==='idle'&&truck.x>42)
  assert.equal(g.teams[0].pop,initial+6)
  assert.equal(g.unload(truck.id),undefined)
  assert.equal(truck.cargo.length,0)
  assert.ok(g.unload(truck.id))
  const deployed=units(g,'soldier')
  assert.deepEqual(new Set(deployed.map(s=>s.id)),new Set(ids))
  for(const s of deployed){
    assert.equal(s.hp,health.get(s.id))
    if(!embarked.includes(s.id))continue
    assert.equal(s.task,'idle')
    assert.ok(Math.hypot(s.x-truck.x,s.z-truck.z)<8)
    assert.equal(blocked(s.x,s.z),false)
  }
  assert.equal(g.order(embarked,45,42),undefined)
  g.step(.1)
  assert.equal(g.teams[0].pop,initial+6)
})

test('Al caer un transporte se liberan también las plazas de los pasajeros',()=>{
  const {g,truck,soldiers,initial}=platoon(2)
  assert.equal(g.order(soldiers.map(s=>s.id),truck.x,truck.z,truck.id),undefined)
  until(g,()=>truck.cargo.length===2)
  truck.hp=0
  g.step(.15)
  assert.equal(g.teams[0].pop,initial)
  assert.equal(units(g,'soldier').length,0)
  assert.ok(g.unload(truck.id))
  assert.ok(g.order(soldiers.map(s=>s.id),20,20))
})

test('Laboratorio exige las etapas en orden y la potencia mejora también en combate',()=>{
  const g=createGame(),t=g.teams[0],hq=first(g,'hq')
  assert.equal(g.train(hq.id,'soldier'),undefined)
  assert.equal(g.build(first(g,'worker').id,'lab',28,48),undefined)
  until(g,()=>first(g,'lab')?.progress===1&&first(g,'soldier'))
  const lab=first(g,'lab'),s=first(g,'soldier')
  assert.ok(g.research(lab.id,'advanced'))
  for(const [key,factor] of [['weapons',1.2],['advanced',1.4]]){
    until(g,()=>t.metal>=techs[key].metal&&t.crystal>=techs[key].crystal,70)
    assert.equal(g.research(lab.id,key),undefined)
    assert.ok(g.research(lab.id,key))
    until(g,()=>t.tech.includes(key),90)
    for(const type of ['soldier','tank','heli','drone','tower']){
      assert.ok(Math.abs(attackPower(type,t)-defs[type].hit*factor)<1e-6,type)
      assert.equal(attackPower(type,{tech:[]}),defs[type].hit)
    }
    assert.equal(attackPower('hq',t),defs.hq.hit)
    assert.equal(attackPower('truck',t),0)
  }
  // Aislamos un disparo real lejos de la base, sin otros aliados en alcance.
  const target=first(g,'tank',1)
  Object.assign(s,{x:16,z:30,cool:0})
  Object.assign(target,{x:18,z:30})
  const before=target.hp
  assert.equal(g.order([s.id],target.x,target.z,target.id),undefined)
  g.step(.05)
  assert.ok(Math.abs(before-target.hp-attackPower('soldier',t))<1e-6)
})

test('Ambas IA combinan infantería y blindados e investigan los dos niveles a paso del juego',()=>{
  const g=createGame(),capital=first(g,'hq')
  const deployed=team=>new Set(g.entities.filter(e=>e.team===team&&e.task==='attack'&&e.target===capital.id).map(e=>e.type))
  for(const team of [1,2]){
    until(g,()=>deployed(team).size>0,150)
    assert.ok(deployed(team).has('soldier'))
    assert.ok(deployed(team).has('tank'))
  }
  until(g,()=>g.teams.slice(1).every(t=>t.tech.includes('advanced')),100)
  for(const {tech} of g.teams.slice(1)){
    assert.ok(tech.includes('weapons'))
    assert.ok(tech.indexOf('weapons')<tech.indexOf('advanced'))
  }
})
