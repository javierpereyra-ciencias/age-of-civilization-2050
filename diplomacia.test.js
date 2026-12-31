import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'
import {pactRules as rules} from './diplomacia.js'

const unit=(g,team,type='tank')=>g.entities.find(e=>e.team===team&&e.type===type)
const resources=g=>g.teams.map(t=>[t.metal,t.crystal])
const put=(e,x=50,z=36)=>Object.assign(e,{x,z,task:'idle',target:null,path:[],cool:0})

test('El intercambio transfiere existencias reales y no suma extracción de campaña',()=>{
  const g=createGame(),[player,red]=g.teams
  red.crystal=rules.receive-1
  const before=resources(g)
  assert.match(g.diplomacy(1,'trade'),/cristal/)
  assert.deepEqual(resources(g),before)
  red.crystal++
  assert.equal(g.diplomacy(1,'trade'),undefined)
  assert.deepEqual(resources(g),[[365-rules.give,125+rules.receive],[365+rules.give,0],before[2]])
  assert.equal(g.stats.totals[0].crystal,0)
  assert.equal(g.stats.totals[1].metal,0)
  red.crystal=rules.receive
  assert.match(g.diplomacy(1,'trade'),/Esperá/)
  assert.equal(g.diplomacy(2,'trade'),undefined)
  g.time=rules.tradeDelay
  assert.equal(g.diplomacy(1,'trade'),undefined)
  assert.equal(player.metal,365-rules.give*3)
})

test('Rechaza acuerdos inválidos sin cobrar ni registrar plazos',()=>{
  const g=createGame(),[player,red,blue]=g.teams
  red.dark=true
  blue.alive=false
  const before=resources(g)
  for(const i of [0,1,2,3,-1,'1',NaN])for(const a of ['truce','trade'])assert.ok(g.diplomacy(i,a))
  assert.deepEqual(resources(g),before)
  red.dark=false
  assert.ok(g.diplomacy(1,'otra'))
  player.crystal=rules.crystal-1
  assert.ok(g.diplomacy(1,'truce'))
  assert.equal(player.metal,before[0][0])
  player.metal=0
  assert.ok(g.diplomacy(1,'trade'))
  assert.equal(red.nextTrade,undefined)
  assert.equal(red.truceUntil,undefined)
  g.winner=0
  assert.match(g.diplomacy(1,'truce'),/terminada/)
})

test('La tregua paga al rival y cancela ataques, ráfagas y fuego automático en ambas direcciones',()=>{
  const g=createGame(),own=put(unit(g,0)),red=put(unit(g,1),53)
  assert.equal(g.order([own.id],red.x,red.z,red.id),undefined)
  Object.assign(red,{task:'attack',target:own.id})
  for(const u of [own,red])u.burst={target:u.target,wait:0,left:1}
  g.teams[1].raid={ids:[red.id]}
  assert.equal(g.diplomacy(1,'truce'),undefined)
  assert.deepEqual(resources(g),[[365-rules.cost,125-rules.crystal],[365+rules.cost,125+rules.crystal],[365,125]])
  assert.equal(g.teams[1].raid,null)
  for(const u of [own,red]){
    assert.equal(u.task,'idle')
    assert.equal(u.burst,null)
  }
  assert.match(g.order([own.id],red.x,red.z,red.id),/Tregua/)
  g.step(.5)
  for(const u of [own,red])assert.equal(u.hp,u.maxHp)
  const blue=put(unit(g,2),50,39)
  assert.equal(g.order([own.id],blue.x,blue.z,blue.id),undefined)
  g.step(.1)
  assert.ok(blue.hp<blue.maxHp)
  assert.ok(g.events.some(e=>e.type==='shot'&&e.team===1&&e.toId===blue.id))
})

test('La tregua frena oleadas y aterrizajes, vence y la IA retoma el ataque',()=>{
  const g=createGame(),red=g.teams[1]
  g.setPersonalities('militarista','defensiva')
  red.wave=1
  const plane=Object.assign(unit(g,1,'heli')||unit(g,1),{type:'plane',way:[{x:50,z:36}]})
  assert.equal(g.diplomacy(1,'truce'),undefined)
  assert.deepEqual(plane.way,[])
  assert.ok(g.diplomacy(1,'truce'))
  g.step(rules.duration-.1)
  assert.ok(red.truceUntil>g.time)
  assert.ok(!red.raid)
  assert.ok(!g.entities.some(e=>e.team===1&&e.task==='attack'&&g.byId(e.target)?.team===0))
  g.step(5)
  assert.ok(!red.truceUntil)
  assert.ok(red.raid)
  assert.match(g.diplomacy(1,'truce'),/Esperá/)
  g.time=rules.cooldown
  assert.equal(g.diplomacy(1,'truce'),undefined)
})

test('Un proyectil anterior a la firma y una mina respetan el pacto sin proteger a terceros',()=>{
  const g=createGame(),own=put(unit(g,0)),blue=put(unit(g,2),51)
  const mine=Object.assign(put(unit(g,1)),{type:'mine',seen:true})
  own.cool=blue.cool=99
  const engineer=unit(g,0,'engineer')
  g.order([engineer.id],mine.x,mine.z,mine.id)
  assert.equal(engineer.task,'disarm')
  g.shells.push({team:1,from:-100,tx:50,tz:36,power:10,at:.05})
  g.diplomacy(1,'truce')
  assert.equal(engineer.task,'idle')
  assert.match(g.order([engineer.id],mine.x,mine.z,mine.id),/Tregua/)
  g.step(.1)
  assert.equal(own.hp,own.maxHp)
  assert.ok(blue.hp<blue.maxHp)
  assert.ok(g.events.some(e=>e.type==='mine'&&e.victim===2))
  assert.equal(g.shells.length,0)
})

test('Misil en vuelo impide la firma y el pacto impide consumir un misil listo',()=>{
  const g=createGame(),silo=Object.assign(unit(g,0,'factory'),{type:'silo',armed:true})
  g.missiles.push({team:0})
  assert.match(g.diplomacy(1,'truce'),/misil/)
  g.missiles.pop()
  g.diplomacy(1,'truce')
  assert.match(g.launch(silo.id,50,36),/tregua/)
  assert.ok(silo.armed)
  assert.equal(g.missiles.length,0)
})

test('La partida conserva los plazos y una partida anterior limpia acuerdos ajenos',()=>{
  const g=createGame(),old=g.save()
  g.step(1)
  g.diplomacy(1,'trade')
  g.diplomacy(1,'truce')
  const saved=g.save()
  g.load(saved)
  assert.equal(g.teams[1].truceUntil,1+rules.duration)
  assert.equal(g.teams[1].nextTruce,1+rules.cooldown)
  assert.equal(g.teams[1].nextTrade,1+rules.tradeDelay)
  g.load(old)
  assert.equal(g.teams[1].truceUntil,undefined)
  assert.equal(g.diplomacy(1,'truce'),undefined)
  assert.equal(g.diplomacy(1,'trade'),undefined)
})
