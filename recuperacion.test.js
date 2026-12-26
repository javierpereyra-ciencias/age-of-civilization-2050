import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'

const own=(g,type)=>g.entities.filter(e=>e.team===0&&(!type||e.type===type))
const first=(g,type)=>own(g,type)[0]
function destroy(g,...types){
 for(const e of own(g))if(types.includes(e.type))e.hp=0
 g.step(.05)
}
function resisting(g){
 assert.equal(g.winner,null)
 assert.ok(!g.lossReason)
 assert.equal(g.teams[0].alive,true)
 assert.equal(g.teams[0].recovering,true)
}
function defeated(g){
 assert.equal(g.winner,-1)
 assert.equal(g.teams[0].alive,false)
 assert.equal(typeof g.lossReason,'string')
 assert.ok(g.lossReason.trim().length)
}

test('Austral conserva su ejército y economía sin capital, incluso con la única solar de noche',()=>{
 const g=createGame(),team=g.teams[0],tank=first(g,'tank')
 g.step(96)
 assert.equal(g.day,0)
 assert.equal(g.train(first(g,'hq').id,'worker'),undefined)
 destroy(g,'wind','hq')
 resisting(g)
 assert.equal(team.power,0)
 assert.equal(team.reserved,0)
 assert.equal(team.cap,defs.house.cap)
 assert.ok(!first(g,'hq'))
 assert.ok(g.entities.includes(tank))
 const metal=team.metal
 assert.equal(g.order([tank.id],18,45),undefined)
 g.step(5)
 resisting(g)
 assert.ok(team.metal>metal)
 assert.ok(tank.z<55)
})

test('Un ingeniero sin recursos ni arquitecto puede reconstruir un único centro y volver a producir',()=>{
 const g=createGame(),team=g.teams[0],eng=first(g,'engineer')
 assert.ok(g.canBuild(eng.id,'hq',28,48))
 destroy(g,'hq')
 resisting(g)
 assert.ok(g.build(first(g,'architect').id,'hq',28,60))
 assert.ok(g.build(eng.id,'hq',-5,60))
 destroy(g,'architect','worker')
 team.metal=team.crystal=0
 assert.equal(g.canBuild(eng.id,'hq',28,60),undefined)
 assert.equal(g.build(eng.id,'hq',28,60),undefined)
 const h=first(g,'hq')
 assert.ok(g.build(eng.id,'hq',28,48))
 assert.equal(own(g,'hq').length,1)
 assert.equal(eng.target,h.id)
 assert.equal(eng.task,'build')
 assert.equal(team.metal,0)
 assert.equal(team.crystal,0)
 g.step(5)
 resisting(g)
 assert.ok(h.progress>0&&h.progress<1)
 assert.equal(team.cap,defs.house.cap)
 g.step(defs.hq.time+5)
 assert.equal(h.progress,1)
 assert.equal(team.recovering,false)
 assert.equal(team.cap,defs.house.cap+defs.hq.cap)
 assert.ok(g.build(eng.id,'hq',28,48))
 destroy(g,'engineer','wind','solar')
 assert.equal(g.winner,null)
 team.metal=defs.worker.metal
 assert.equal(g.train(h.id,'worker'),undefined)
 g.step(defs.worker.time*5+1)
 assert.equal(own(g,'worker').length,1)
})

test('Si destruyen la obra antes de terminarla se puede volver a empezar',()=>{
 const g=createGame(),eng=first(g,'engineer')
 destroy(g,'hq')
 assert.equal(g.build(eng.id,'hq',28,60),undefined)
 g.step(2)
 destroy(g,'hq')
 resisting(g)
 assert.equal(g.build(eng.id,'hq',28,48),undefined)
 g.step(defs.hq.time+10)
 assert.equal(first(g,'hq').progress,1)
 assert.equal(g.teams[0].recovering,false)
})

for(const [reason,types] of [['ingeniero',['engineer']],['fuente terminada',['wind','solar']]]){
 test('Sin '+reason+' la caída de la capital es definitiva, incluso en un mismo turno',()=>{
  const g=createGame()
  destroy(g,'hq',...types)
  defeated(g)
 })
 test('Sin '+reason+' el centro en obra no alcanza para evitar la derrota',()=>{
  const g=createGame()
  destroy(g,'hq')
  assert.equal(g.build(first(g,'engineer').id,'hq',28,60),undefined)
  g.step(2)
  resisting(g)
  destroy(g,...types)
  defeated(g)
 })
}

test('Una central en construcción no reemplaza a la última fuente operativa',()=>{
 const g=createGame()
 assert.equal(g.build(first(g,'architect').id,'solar',28,48),undefined)
 const active=first(g,'solar')
 assert.equal(own(g,'solar').length,2)
 active.hp=0
 destroy(g,'wind','hq')
 defeated(g)
})

test('Los centros rivales siguen siendo los objetivos de victoria durante la resistencia',()=>{
 const g=createGame()
 destroy(g,'hq')
 resisting(g)
 for(const e of g.entities)if(e.team>0&&e.type==='hq')e.hp=0
 g.step(.05)
 assert.equal(g.winner,0)
 assert.ok(!g.lossReason)
})

test('En un combate real del Valle el ingeniero salva la partida replegándose al noroeste',()=>{
 const g=createGame(0),team=g.teams[0],initial=first(g,'hq')
 // Sin antiaéreas ni tropas que respondan, los paracaidistas voltean la última fuente.
 for(const t of g.teams)t.nextDrop=1e9
 // Los rivales también buscan al ingeniero: hay que ponerlo a salvo antes del asalto final.
 assert.equal(g.order([first(g,'engineer').id],21,46),undefined)
 // La IA ataca por su cuenta. No se modifica la vida ni la posición de ninguna unidad.
 while(!team.recovering&&g.winner===null&&g.time<600)g.step(.05)
 resisting(g)
 assert.ok(!g.entities.includes(initial))
 assert.equal(g.build(first(g,'engineer').id,'hq',15,46),undefined)
 const limit=g.time+40
 while(team.recovering&&g.winner===null&&g.time<limit)g.step(.05)
 assert.equal(g.winner,null)
 assert.equal(team.recovering,false)
 assert.equal(first(g,'hq').progress,1)
})
