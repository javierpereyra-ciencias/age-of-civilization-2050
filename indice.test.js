import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={hash:'#delta'}
const {createGame}=await import('./sim.js')
const first=(g,type)=>g.entities.find(e=>e.team===0&&e.type===type)

test('La consulta por ID sigue las altas, bajas y el reemplazo de entidades al cargar',()=>{
 const g=createGame(),lookup=g.byId
 const original=first(g,'boat'),saved=g.save()
 for(const e of g.entities)assert.equal(lookup(e.id),e)
 assert.equal(g.buyBoat(),undefined)
 const added=g.entities.find(e=>e.type==='boat'&&e!==original)
 assert.equal(lookup(added.id),added)
 original.hp=0
 g.step(.05)
 assert.equal(lookup(original.id),undefined)
 assert.ok(g.load(saved))
 assert.equal(lookup(added.id),undefined)
 assert.notEqual(lookup(original.id),original)
 for(const e of g.entities)assert.equal(lookup(e.id),e)
})

test('El pasajero sale del índice al embarcar y vuelve al desembarcar tras reanudar',()=>{
 const g=createGame(),boat=first(g,'boat'),soldier=first(g,'soldier')
 assert.equal(g.order([soldier.id],boat.x,boat.z,boat.id),undefined)
 for(let i=0;i<200&&!boat.cargo.length;i++)g.step(.1)
 assert.equal(boat.cargo[0],soldier)
 assert.equal(g.byId(soldier.id),undefined)
 assert.ok(g.load(g.save()))
 const restored=g.byId(boat.id).cargo[0]
 assert.equal(g.byId(soldier.id),undefined)
 assert.equal(g.unload(boat.id),undefined)
 assert.equal(g.byId(soldier.id),restored)
})
