import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,levels} from './sim.js'

const start=level=>{
 const g=createGame()
 assert.equal(g.setLevel(level),true)
 return g
}
const run=(g,seconds)=>{for(let i=0;i<seconds*20&&g.winner===null;i++)g.step(.05);return g}

test('Sin elegir nada, la partida es normal',()=>{
 const g=createGame(),normal=start('normal')
 assert.equal(g.level,'normal')
 run(g,140);run(normal,140)
 assert.equal(JSON.stringify(g.save()),JSON.stringify(normal.save()))
})

test('Sin órdenes, la base resiste más en Tranquila y menos en Difícil',()=>{
 const [easy,normal,hard]=['tranquila','normal','dificil'].map(id=>run(start(id),900))
 for(const g of [easy,normal,hard])assert.equal(g.winner,-1)
 assert.ok(easy.time>normal.time+60,easy.time+' / '+normal.time)
 assert.ok(hard.time<normal.time-30,hard.time+' / '+normal.time)
})

test('La dificultad no cambia recursos ni unidades iniciales',()=>{
 const view=g=>JSON.stringify([g.entities,g.teams.map(({wave,...t})=>t)])
 for(const id of Object.keys(levels))assert.equal(view(start(id)),view(createGame()))
})

test('Se puede cambiar de idea antes de empezar, pero no después',()=>{
 const g=start('dificil')
 for(const id of ['tranquila','normal'])assert.ok(g.setLevel(id))
 assert.deepEqual(g.teams.map(t=>t.wave),createGame().teams.map(t=>t.wave))
 for(const id of ['imposible','toString',null,undefined])assert.equal(g.setLevel(id),false)
 g.step(.05)
 assert.equal(g.setLevel('dificil'),false)
 assert.equal(g.level,'normal')
})

test('La partida guardada conserva su dificultad y las anteriores son normales',()=>{
 const g=run(start('dificil'),100),saved=JSON.parse(JSON.stringify(g.save()))
 const copy=start('tranquila')
 assert.ok(copy.load(saved))
 assert.equal(copy.level,'dificil')
 run(g,100);run(copy,100)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 delete saved.level
 const old=start('tranquila')
 assert.ok(old.load(saved))
 assert.equal(old.level,'normal')
})
