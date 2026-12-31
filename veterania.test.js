import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPower,createGame,defs,rankOf,ranks} from './sim.js'

const close=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-7,actual+' ≠ '+want)
function duel(team=0,type='tank',target='tank'){
 const g=createGame()
 const u=g.entities.find(e=>e.team===team&&e.type==='tank')
 const v=g.entities.find(e=>e.team===(team+1)%3&&e.type==='tank')
 Object.assign(u,{type,x:43,z:56,task:'attack',target:v.id})
 Object.assign(v,{type:target,x:48,z:56,cool:100})
 return {g,u,v}
}
test('Veteranía por daño efectivo y baja única sin premiar el exceso de daño',()=>{
 for(const team of [0,1,2]){
  const {g,u,v}=duel(team)
  assert.equal(rankOf(u),0)
  Object.assign(u,{xp:74})
  v.hp=2
  g.step(.1)
  assert.equal(u.xp,100)
  assert.equal(u.kills,1)
  assert.equal(rankOf(u),1)
  assert.equal(g.events.filter(e=>e.type==='promotion'&&e.fromId===u.id&&e.rank===1).length,1)
  const restored=createGame()
  assert.ok(restored.load(JSON.parse(JSON.stringify(g.save()))))
  restored.step(2)
  assert.equal(restored.byId(u.id).xp,100)
  assert.equal(restored.byId(u.id).kills,1)
  assert.equal(restored.events.filter(e=>e.type==='promotion').length,0)
 }
})
test('Los ascensos se combinan con armamento y la protección reduce el daño recibido',()=>{
 for(const [index,rank] of ranks.entries()){
  const {g,u,v}=duel()
  g.teams[0].tech.push('weapons')
  u.xp=v.xp=rank.xp
  assert.equal(rankOf(u),index)
  const power=defs.tank.hit*1.2*(1+rank.damage/100)
  close(attackPower(u.type,g.teams[0],u),power)
  const hp=v.hp
  g.step(.1)
  const lost=power*(1-rank.armor/100)
  close(hp-v.hp,lost)
  close(u.xp,Math.min(rank.xp+lost/2,500))
 }
})
test('Un ascenso durante una ráfaga no altera sus tiros restantes al guardar',()=>{
 const {g,u,v}=duel(0,'heli')
 const hp=v.hp
 u.xp=99
 g.step(.05)
 assert.equal(rankOf(u),1)
 assert.ok(u.burst)
 const restored=createGame()
 assert.ok(restored.load(g.save()))
 for(const sim of [g,restored]){
  sim.step(.5)
  close(hp-sim.byId(v.id).hp,defs.heli.hit)
  close(sim.byId(u.id).xp,99+defs.heli.hit/2)
 }
})
test('El mortero gana experiencia al impactar y solo una baja por blanco',()=>{
 const {g,u,v}=duel(0,'gunner')
 v.hp=5
 g.step(1.8)
 assert.equal(g.shells.length,1)
 assert.equal(u.xp,0)
 g.step(1.7)
 assert.equal(u.kills,1)
 close(u.xp,27.5)
})
test('Atacar civiles no da experiencia y destruir instalaciones no cuenta como baja militar',()=>{
 for(const type of ['worker','factory']){
  const {g,u,v}=duel(0,'tank',type)
  v.hp=10
  g.step(.1)
  assert.ok(v.hp<=0)
  assert.equal(rankOf(v),-1)
  assert.equal(u.xp,type==='worker'?0:1)
  assert.equal(u.kills,0)
 }
})
test('Las partidas sin experiencia previa se recuperan con reclutas',()=>{
 const {g,u,v}=duel()
 delete u.xp
 delete u.kills
 v.xp='500'
 v.kills=-1
 const recovered=createGame()
 assert.ok(recovered.load(g.save()))
 for(const id of [u.id,v.id]){
  assert.equal(recovered.byId(id).xp,0)
  assert.equal(recovered.byId(id).kills,0)
 }
})
