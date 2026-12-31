import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'

const own=(g,type)=>g.entities.find(e=>e.team===0&&e.type===type)
function destroy(g,...types){
 for(const e of g.entities)if(!e.team&&types.includes(e.type))e.hp=0
 g.step(.05)
}
function defeated(g){
 assert.equal(g.winner,-1)
 assert.equal(g.teams[0].alive,false)
 assert.match(g.lossReason,/centro cívico|capital/i)
 assert.ok(!own(g,'hq'))
}

for(const campaign of [false,true]){
 test((campaign?'Campaña':'Partida libre')+' termina al caer el centro incluso con ingeniero y fuentes en pie',()=>{
  const g=createGame()
  if(campaign)assert.ok(g.startMission())
  const eng=own(g,'engineer')
  assert.ok(eng.hp>0&&own(g,'solar').hp>0&&own(g,'wind').hp>0)
  assert.ok(g.canBuild(eng.id,'hq',28,48))
  destroy(g,'hq')
  defeated(g)
  assert.ok(eng.hp>0&&own(g,'solar').hp>0&&own(g,'wind').hp>0)
  assert.equal(g.stats.totals[0].lost,0)
  assert.ok(g.events.some(e=>e.type==='destroy'&&e.kind==='hq'&&e.team===0))
  assert.ok(g.build(eng.id,'hq',28,60))
  const before=g.save()
  g.step(300)
  assert.deepEqual(g.save(),before)
 })
}

test('Una capital en pie mantiene la partida sin ingenieros ni electricidad',()=>{
 const g=createGame()
 destroy(g,'engineer','wind','solar')
 assert.equal(g.winner,null)
 assert.ok(g.teams[0].alive)
 assert.ok(g.teams[0].dark)
 destroy(g,'hq')
 defeated(g)
})

test('La caída propia prevalece sobre la destrucción simultánea de las dos capitales rivales',()=>{
 const g=createGame()
 for(const e of g.entities)if(e.type==='hq')e.hp=0
 g.step(.05)
 defeated(g)
})

test('La caída propia prevalece sobre el objetivo de campaña en el mismo paso',()=>{
 const g=createGame()
 g.startMission()
 Object.assign(g.stats.totals[0],{metal:1400,crystal:420})
 g.teams[0].tech.push('grid','auto')
 destroy(g,'hq')
 defeated(g)
})

test('La caída de una sola capital rival no elimina al jugador ni al otro rival',()=>{
 const g=createGame()
 for(const i of [1,2]){
  g.entities.find(e=>e.type==='hq'&&e.team===i).hp=0
  g.step(.05)
  assert.equal(g.teams[i].alive,false)
  assert.equal(g.winner,i===1?null:0)
  assert.ok(!g.lossReason)
 }
})

for(const state of ['ausente','en obra','destruido']){
 test('No se reanuda una partida antigua con el centro '+state,()=>{
  const g=createGame(),data=g.save()
  const hq=own(data,'hq')
  data.teams[0].recovering=true
  if(state==='ausente')data.entities=data.entities.filter(e=>e!==hq)
  if(state==='en obra')hq.progress=.9
  if(state==='destruido')hq.hp=0
  const before=g.save()
  assert.equal(g.load(data),false)
  assert.deepEqual(g.save(),before)
 })
}

test('Una partida anterior con el centro intacto sigue siendo jugable',()=>{
 const g=createGame(),data=g.save()
 data.teams[0].recovering=false
 assert.ok(g.load(data))
 g.step(1)
 assert.equal(g.winner,null)
 destroy(g,'hq')
 defeated(g)
})

test('En un combate real del Valle proteger al ingeniero no evita la derrota',()=>{
 const g=createGame(0)
 for(const t of g.teams)t.nextDrop=1e9
 assert.equal(g.order([own(g,'engineer').id],21,46),undefined)
 while(g.winner===null&&g.time<600)g.step(.05)
 defeated(g)
})
