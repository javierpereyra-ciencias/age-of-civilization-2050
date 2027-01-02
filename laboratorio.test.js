import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,techs} from './sim.js'

const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
const away=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('El laboratorio se pide con una sola orden desde el arranque y se termina solo',()=>{
 const g=createGame(),t=g.teams[0],metal=t.metal,crystal=t.crystal
 assert.equal(g.buildNear('lab'),undefined)
 const lab=first(g,'lab')
 assert.equal(t.metal,metal-defs.lab.metal)
 assert.equal(t.crystal,crystal-defs.lab.crystal)
 assert.ok(away(lab,first(g,'hq'))<30)
 for(let i=0;i<1200&&lab.progress<1;i++)g.step(.05)
 assert.equal(lab.progress,1)
})

test('La obra automática avisa qué falta y no cobra',()=>{
 const g=createGame(),t=g.teams[0]
 t.metal=10
 assert.equal(g.buildNear('lab'),'Falta metal')
 assert.equal(t.metal,10)
 t.metal=900
 for(const e of g.entities)if(!e.team&&e.type==='architect')e.hp=0
 assert.match(g.buildNear('lab'),/arquitecto/)
 assert.equal(first(g,'lab'),undefined)
})

test('No le saca el arquitecto a una obra en marcha',()=>{
 const g=createGame(),t=g.teams[0]
 Object.assign(t,{metal:900,crystal:900})
 const crew=g.entities.filter(e=>!e.team&&e.type==='architect')
 for(const _ of crew)assert.equal(g.buildNear('solar'),undefined)
 assert.match(g.buildNear('lab'),/otra obra/)
})

test('Cada mejora explica qué da',()=>{
 for(const k in techs)assert.ok(techs[k].gives?.length<40,k)
})
