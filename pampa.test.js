import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.location={hash:'#pampa'}
const {createGame,defs}=await import('./sim.js')
const {planRaid}=await import('./ofensiva.js')
const {bases,blocked,crossings,size,river,halfWidth}=await import('./world.js')
const first=(g,type,i=0)=>g.entities.find(e=>e.type===type&&e.team===i)
test('Pampa libre tiene cinco cruces y un guardado separado de la campaña',()=>{
 const g=createGame()
 assert.equal(size,180)
 assert.equal(crossings.length,5)
 assert.equal(g.startMission(),false)
 assert.equal(g.save().map,'pampa')
 assert.ok(!g.load({...g.save(),map:'valle'}))
 for(const e of g.entities)if(!defs[e.type].air)assert.ok(!blocked(e.x,e.z),e.type+' '+e.x+','+e.z)
 g.step(2.9)
 for(const t of g.teams)assert.ok(t.metal>365&&t.crystal>125)
})
for(const z of crossings)test('Un blindado cruza físicamente el puente de Pampa en '+z,()=>{
 const g=createGame(),tank=first(g,'tank')
 assert.equal(g.order([tank.id],river(z)+11,z,null,z),undefined)
 assert.equal(tank.via.z,z)
 let crossed=false
 for(let n=0;n<750&&tank.x<river(z)+7;n++){
  g.step(.1)
  if(Math.abs(tank.x-river(tank.z))<.8){
   assert.ok(Math.abs(tank.z-z)<3.6)
   crossed=true
  }
 }
 assert.ok(crossed&&tank.x>=river(z)+7)
})
test('La IA alterna maniobras, evita defensas vistas y descarta pasos cerrados',()=>{
 const g=createGame(),team=g.teams[1],wave=g.entities.filter(e=>e.team===1&&e.type==='tank')
 const params={team,base:bases[1],wave,defs,bridges:crossings,target:first(g,'hq'),seed:48}
 const firstPlan=planRaid(params)
 const z=firstPlan.primary
 team.intel={contacts:[{type:'turret',x:river(z)-halfWidth(z),z}]}
 assert.notEqual(planRaid(params).primary,z)
 team.intel.contacts=[]
 team.lastPlan=firstPlan
 team.repelled=true
 const next=planRaid(params)
 assert.notEqual(next.mode,firstPlan.mode)
 assert.notEqual(next.primary,firstPlan.primary)
 assert.equal(planRaid({...params,bridges:[162]}).primary,162)
 assert.equal(planRaid({...params,bridges:[]}).primary,undefined)
})
test('Dos ofensivas en Pampa conservan sus decisiones tras cargar la partida',()=>{
 const g=createGame(11)
 g.setPersonalities('militarista','tecnologica')
 const t=g.teams[1]
 t.wave=40
 g.step(42)
 const firstPlan=t.lastPlan
 assert.ok(firstPlan)
 const copy=createGame(5)
 assert.ok(copy.load(JSON.parse(JSON.stringify(g.save()))))
 for(const game of [g,copy]){
  const red=game.teams[1]
  for(const id of red.raid.ids){
   const u=game.byId(id)
   Object.assign(u,{task:'idle',target:null,path:[],via:null})
  }
  red.wave=game.time
  game.step(4)
  assert.equal(red.lastPlan.turn,2)
  assert.notEqual(red.lastPlan.mode,firstPlan.mode)
 }
 assert.deepEqual(copy.teams[1].lastPlan,t.lastPlan)
})

test('Aunque el destino esté frente al puente central, se respeta el cruce elegido en ambos sentidos',()=>{
 for(const z of crossings)for(const side of [-1,1]){
  const g=createGame(),u=first(g,'tank')
  Object.assign(u,{x:side===1?60:121,z:90})
  assert.equal(g.order([u.id],side===1?121:60,90,null,z),undefined)
  let at
  for(let n=0;n<700&&at==null;n++){
   g.step(.1)
   if(Math.abs(u.x-river(u.z))<1)at=u.z
  }
  assert.ok(Math.abs(at-z)<3.6,'Puente '+z+' sentido '+side+' cruzó en '+at)
 }
})
