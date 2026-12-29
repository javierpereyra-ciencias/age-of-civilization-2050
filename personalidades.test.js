import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,personalities,isSource} from './sim.js'

const game=(red,blue='expansionista')=>{
 const g=createGame()
 assert.ok(g.setPersonalities(red,blue))
 return g
}
const first=(g,i,type)=>g.entities.find(e=>e.team===i&&e.type===type)
test('La personalidad solo cambia antes de jugar y se combina con la dificultad sin acumular adelantos',()=>{
 const g=game('militarista','defensiva')
 assert.equal(g.setPersonalities('tecnologica','desconocida'),false)
 assert.equal(g.teams[1].personality,'militarista')
 const start=g.teams[1].wave
 g.setLevel('tranquila')
 g.setPersonalities('defensiva','tecnologica')
 g.setPersonalities('militarista','defensiva')
 assert.equal(g.teams[1].wave,start+90)
 assert.deepEqual(g.teams.map(t=>[t.metal,t.crystal]),[[365,125],[365,125],[365,125]])
 g.step(1)
 assert.equal(g.setPersonalities('defensiva','militarista'),false)
})
test('Las cinco doctrinas eligen su primera investigación, la militarista sale antes y la defensiva fortifica',()=>{
 for(const id of Object.keys(personalities)){
  const g=game(id)
  g.step(103)
  const t=g.teams[1]
  assert.equal(t.tech[0]||first(g,1,'lab')?.queue[0]?.key,personalities[id].tech[0],id)
  if(id==='militarista')assert.equal(t.raid.ids.length,3)
  else assert.ok(!t.raid)
  if(id==='defensiva'){
   g.step(110)
   assert.equal(g.entities.filter(e=>e.team===1&&e.type==='turret'&&e.progress===1).length,3)
  }
 }
})
test('La IA tecnológica elige una fuente observada y sin contactos apunta a la capital',()=>{
 for(const observe of [true,false]){
  const g=game('tecnologica')
  const t=g.teams[1],solar=first(g,0,'solar')
  t.wave=35
  if(observe)t.intel={contacts:[{id:solar.id,type:solar.type,x:solar.x,z:solar.z,at:0}]}
  g.step(38)
  const target=g.entities.find(b=>b.id===t.raid.target)
  assert.equal(isSource(target.type),observe)
  assert.equal(target.type,observe?'solar':'hq')
 }
})
test('Oportunista aprovecha un combate entre terceros y respeta el intervalo de respuesta',()=>{
 const g=game('militarista','oportunista'),t=g.teams[2]
 g.step(125)
 assert.ok(t.opening>g.time&&t.wave<150)
 const wave=t.wave
 g.step(3)
 assert.equal(t.wave,wave)
 assert.ok(t.counterAt>g.time)
})
test('La reserva defensiva responde cuando se despeja el perímetro',()=>{
 const g=game('defensiva'),base=first(g,1,'hq'),tank=first(g,0,'tank')
 Object.assign(tank,{x:base.x-17,z:base.z})
 g.step(4)
 assert.ok(g.teams[1].lastAlarm>0)
 tank.hp=0
 g.step(3)
 assert.ok(g.teams[1].wave<=g.time+12)
})
test('Ante una defensa superior, la defensiva se retira antes que la militarista',()=>{
 for(const id of ['militarista','defensiva']){
  const g=game(id),t=g.teams[1]
  t.wave=40
  g.step(42)
  const troops=g.entities.filter(u=>t.raid.ids.includes(u.id)),tank=first(g,0,'tank')
  for(const u of troops)Object.assign(u,{x:tank.x+6,z:tank.z,hp:u.maxHp*.59,cool:20})
  for(const u of g.entities)if(!u.team)u.cool=20
  g.step(2)
  assert.equal(t.repelled,id==='defensiva')
  assert.ok(troops.every(u=>u.task===(t.repelled?'move':'attack')))
 }
})
test('Guardar y continuar conserva decisiones y contactos. Una partida clásica mantiene su conducta',()=>{
 const g=game('tecnologica','militarista')
 g.step(115)
 const copy=createGame()
 assert.ok(copy.load(g.save()))
 assert.deepEqual(copy.teams,g.teams)
 for(const sim of [g,copy])sim.step(70)
 assert.deepEqual(copy.teams,g.teams)
 const old=createGame().save()
 assert.ok(copy.load(old))
 assert.equal(copy.teams[1].personality,undefined)
 assert.equal(copy.teams[1].intel,undefined)
})
