import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'
import {river,bridge,water,halfWidth,waterSound} from './world.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
test('El sonido del río se centra sobre el agua y sigue ambas márgenes del valle',()=>{
  for(const z of [0,25,60,95,120]){
    const center=river(z)
    assert.deepEqual(waterSound(center,z),{x:center,z,calm:false})
    for(const sign of [-1,1]){
      const bank=center+sign*halfWidth(z)
      const src=waterSound(bank+sign*3,z)
      assert.ok(!src.calm&&water(src.x,src.z))
      assert.ok(Math.hypot(src.x-bank-sign*3,src.z-z)<=3.01)
      assert.ok(sign*(src.x-center)>0)
    }
  }
})

test('Extracción, obras, investigación, energía y producción',()=>{
  const g=createGame(),t=g.teams[0],w=first(g,'architect'),f=first(g,'factory')
  g.step(1)
  assert.ok(t.metal>365&&t.crystal>125)
  assert.ok(g.build(w.id,'lab',28,60))
  assert.ok(g.build(w.id,'hydro',28,48))
  assert.equal(g.canBuild(w.id,'hydro',river(50)-9,50),undefined)
  assert.equal(g.build(w.id,'lab',28,48),undefined)
  assert.ok(g.train(f.id,'drone'))
  g.step(21)
  const l=first(g,'lab')
  assert.equal(l.progress,1)
  assert.ok(g.research(l.id,'flight'))
  assert.equal(g.research(l.id,'auto'),undefined)
  assert.ok(g.research(l.id,'auto'))
  g.step(20)
  assert.ok(t.tech.includes('auto'))
  assert.equal(g.train(f.id,'drone'),undefined)
  g.step(10)
  assert.equal(list(g,'drone').length,1)
  const power=t.power
  g.step(59)
  assert.equal(g.day,0)
  assert.ok(t.power<power&&t.rate<1)
})
test('Cruce terrestre por puente, selección grupal y orden de detención',()=>{
  const g=createGame(),units=list(g,'tank'),ids=units.map(u=>u.id)
  // Aislar el cruce del fuego rival. Una baja no puede recibir la orden de detenerse.
  for(const u of units)u.hp=u.maxHp=10000
  assert.equal(g.order(ids,76,35),undefined)
  let crossing=false
  for(let i=0;i<300;i++){
    g.step(.1)
    for(const u of units) if(Math.abs(u.x-river(u.z))<3){
      assert.ok(bridge(u.z))
      crossing=true
    }
  }
  assert.ok(crossing&&units.every(u=>u.x>70))
  assert.equal(g.order(ids,20,60),undefined)
  g.step(1)
  assert.ok(units.every(u=>g.entities.includes(u)))
  assert.equal(g.order(ids,null,null),undefined)
  assert.ok(units.every(u=>u.task==='idle'))
})
test('Los rivales progresan y ganan sin intervención del jugador',()=>{
  const g=createGame()
  g.step(135)
  assert.ok(g.teams[1].tech.length&&g.teams[2].tech.length)
  assert.ok(first(g,'tower',1))
  g.step(600)
  assert.equal(g.winner,-1)
  assert.equal(g.teams[0].alive,false)
})
test('Partida completa ganable mediante órdenes públicas',()=>{
  const g=createGame(),w=first(g,'architect'),m=first(g,'metal',-1)
  for(let i=0;i<600&&g.winner===null;i++){
    if(i===0) g.build(first(g,'engineer').id,'tower',35,62)
    if(i===34) g.build(w.id,'wind',23,48)
    for(const u of list(g,'worker')) if(u.task==='idle') g.order([u.id],m.x,m.z,m.id)
    if(i<=1) g.train(first(g,'hq').id,'worker')
    const f=first(g,'factory')
    if(f&&!f.queue.length) g.train(f.id,'tank')
    if(i>170&&i%4===0){
      const h=g.entities.find(b=>b.type==='hq'&&b.team>0)
      const squad=g.entities.filter(b=>!b.team&&defs[b.type].unit&&defs[b.type].hit)
      g.order(squad.map(u=>u.id),h.x,h.z,h.id)
    }
    g.step(1)
  }
  assert.equal(g.winner,0)
  assert.equal(g.teams.filter(t=>t.alive).length,1)
  const time=g.time
  g.step(1)
  assert.equal(g.time,time)
})
test('Plazas reservadas, cola limitada, propiedad y reparación',()=>{
  const g=createGame(),t=g.teams[0],h=first(g,'hq'),w=first(g,'architect')
  assert.ok(g.train(first(g,'hq',1).id,'worker'))
  assert.ok(g.build(first(g,'architect',1).id,'barracks',28,48))
  for(let i=0;i<5;i++) assert.equal(g.train(h.id,'worker'),undefined)
  assert.equal(t.reserved,5)
  assert.match(g.train(h.id,'worker'),/Cola llena/)
  g.step(31)
  assert.equal(t.pop,13)
  assert.equal(t.reserved,0)
  h.hp-=120
  g.order([w.id],h.x,h.z,h.id)
  assert.equal(w.task,'repair')
  // Reparar lleva su tiempo: a los 5 segundos todavía falta.
  g.step(5)
  assert.ok(h.hp<h.maxHp)
  g.step(12)
  assert.equal(h.hp,h.maxHp)
  assert.equal(w.task,'idle')
})
test('El agotamiento del yacimiento reasigna a sus obreros',()=>{
  const g=createGame(),m=first(g,'metal',-1),w=first(g,'worker')
  m.amount=1
  g.step(1)
  assert.ok(!g.entities.includes(m))
  assert.equal(w.task,'gather')
  assert.notEqual(w.target,m.id)
  assert.equal(g.entities.find(e=>e.id===w.target).type,'metal')
})

test('Energía hídrica, nuclear y mejoras de red',()=>{
 const g=createGame(),w=first(g,'architect'),t=g.teams[0]
 assert.ok(g.build(w.id,'nuclear',28,48))
 assert.ok(g.build(w.id,'barracks',river(60),60))
 assert.equal(g.build(w.id,'hydro',river(50)-9,50),undefined)
 g.step(24)
 assert.equal(first(g,'hydro').mw,65)
 assert.equal(g.build(w.id,'lab',28,48),undefined)
 g.step(23)
 assert.equal(g.research(first(g,'lab').id,'grid'),undefined)
 g.step(70)
 assert.ok(t.tech.includes('grid'))
 assert.equal(first(g,'solar').mw,0)
 assert.equal(first(g,'hydro').mw,81.25)
 assert.equal(g.build(w.id,'nuclear',17,45),undefined)
 g.step(28)
 assert.equal(first(g,'nuclear').mw,193.75)
})
