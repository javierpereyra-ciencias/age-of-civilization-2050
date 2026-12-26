import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'

const own=(g,team,type)=>g.entities.filter(e=>e.team===team&&(!type||e.type===type))
const seen=(g,type)=>g.events.filter(e=>e.type===type)
// Avanza guardando todos los avisos: la partida solo conserva los últimos 256.
function until(g,check,seconds){
 const log=[]
 for(let i=0;i<seconds*20&&g.winner===null&&!check(log);i++){g.events.length=0;g.step(.05);log.push(...g.events.map(e=>({...e,time:g.time})))}
 assert.ok(check(log),'No ocurrió en '+seconds+' s')
 return log
}
// La primera oleada de Carmín en camino, sin tocar nada más.
function raid(level='normal'){
 const g=createGame()
 g.setLevel(level)
 until(g,()=>g.teams[1].raid,220)
 const wave=g.entities.filter(e=>g.teams[1].raid.ids.includes(e.id))
 assert.ok(wave.length>=2&&wave.every(e=>e.task==='attack'))
 return {g,wave}
}

test('Una oleada golpeada ante una defensa fuerte se repliega y vuelve a su base',()=>{
 const {g,wave}=raid()
 const tank=own(g,0,'tank')[0]
 for(const u of wave){u.x=tank.x+6;u.z=tank.z;u.hp=u.maxHp*.4}
 const log=until(g,log=>log.some(e=>e.type==='retreat'),5)
 assert.equal(log.find(e=>e.type==='retreat').team,1)
 const alive=wave.filter(u=>u.hp>0)
 assert.ok(alive.length&&alive.every(u=>u.task==='move'))
 for(const u of own(g,0))if(defs[u.type].hit&&defs[u.type].unit)u.hp=0
 until(g,()=>alive.filter(u=>u.hp>0).every(u=>u.x>80),60)
})

test('Una oleada sana sigue atacando, igual que una golpeada sin defensores',()=>{
 for(const [hp,defended] of [[1,true],[.4,false]]){
  const {g,wave}=raid()
  if(!defended)for(const u of own(g,0))if(defs[u.type].hit&&defs[u.type].unit)u.hp=0
  for(const u of wave)u.hp=u.maxHp*hp
  g.events.length=0
  for(let i=0;i<60;i++)g.step(.05)
  assert.equal(seen(g,'retreat').length,0)
  assert.ok(wave.every(u=>u.task==='attack'))
 }
})

test('Tras ser rechazado, el rival busca el edificio menos defendido y después insiste con la capital',()=>{
 const {g,wave}=raid(),t=g.teams[1]
 for(const u of wave)u.hp=0
 until(g,()=>t.repelled,5)
 until(g,()=>t.raid,200)
 const target=g.entities.find(e=>e.id===g.entities.find(u=>t.raid.ids.includes(u.id)).target)
 assert.equal(target.team,0)
 assert.ok(!defs[target.type].unit&&target.type!=='hq')
 assert.equal(t.repelled,false)
})

test('Si Austral pierde su ejército, Normal contraataca y Tranquila mantiene su ritmo',()=>{
 for(const [level,expected] of [['normal',true],['tranquila',false]]){
  const g=createGame()
  g.setLevel(level)
  // Cuatro blindados y el helicóptero: un ejército que vale la pena aprovechar.
  for(let i=0;i<2;i++)assert.equal(g.train(own(g,0,'factory')[0].id,'tank'),undefined)
  g.step(40)
  assert.equal(own(g,0,'tank').length,4)
  const before=g.teams[2].wave
  for(const u of own(g,0))if(defs[u.type].hit&&defs[u.type].unit)u.hp=0
  g.events.length=0
  g.step(4)
  assert.equal(seen(g,'counter').length>0,expected)
  assert.equal(g.teams[2].wave<before,expected)
  if(expected)assert.ok(g.teams[2].wave>g.time+9,'Deja tiempo para reaccionar')
 }
})
