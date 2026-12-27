import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'

const units=(g,type)=>g.entities.filter(e=>!e.team&&e.type===type)
const first=(g,type)=>units(g,type)[0]
const finds=g=>g.entities.filter(v=>v.foundBy===0)
// Sin oleadas: solo se mide el trabajo de los mineros.
function calm(){
 const g=createGame(1)
 for(const t of g.teams)t.wave=t.nextDrop=1e9
 return g
}
function until(g,condition,seconds=90){
 for(let i=0;i<seconds*20&&!condition();i++)g.step(.05)
 assert.ok(condition(),'No se cumplió '+condition+' en '+seconds+' s')
}
const wait=(g,seconds)=>{for(let i=0;i<seconds*20;i++)g.step(.05)}

test('El minero enviado a terreno libre excava, descubre un yacimiento y lo explota',()=>{
 const g=calm(),w=first(g,'worker')
 assert.equal(g.order([w.id],44,65),undefined)
 assert.equal(w.task,'dig')
 until(g,()=>w.dug>4)
 assert.equal(finds(g).length,0)
 const copy=createGame(1)
 assert.ok(copy.load(JSON.parse(JSON.stringify(g.save()))))
 for(const game of [g,copy]){
  const u=game.entities.find(e=>e.id===w.id)
  until(game,()=>finds(game).length===1,10)
  const [ore]=finds(game)
  assert.deepEqual([ore.type,ore.x,ore.z],['metal',44,65])
  assert.equal(u.task,'gather')
  assert.equal(u.target,ore.id)
  until(game,()=>ore.amount<600,10)
 }
 // Con el yacimiento agotado vuelve a otro que tenga lugar.
 const [ore]=finds(g)
 ore.amount=.1
 until(g,()=>!g.entities.includes(ore))
 until(g,()=>w.task==='gather'||w.task==='dig',5)
})

test('Detener corta la excavación',()=>{
 const g=calm(),w=first(g,'worker')
 g.order([w.id],44,65)
 until(g,()=>w.dug>1)
 g.order([w.id],null,null)
 wait(g,20)
 assert.equal(w.task,'idle')
 assert.equal(w.dug,0)
 assert.equal(finds(g).length,0)
})

test('Los mineros respetan el tope de seis vetas y solo acompañan si van con tropas',()=>{
 const g=calm(),[a,b,c]=units(g,'worker'),tank=first(g,'tank')
 g.order([a.id,tank.id],44,65)
 assert.equal(a.task,'move')
 until(g,()=>a.task==='idle')
 wait(g,3)
 assert.equal(a.task,'idle')
 g.order([tank.id],20,75)
 wait(g,8)
 for(const [u,z] of [[a,65],[b,58],[c,72]])g.order([u.id],44,z)
 until(g,()=>finds(g).length===3)
 // Tres vetas más, como si las hubiera hallado un geólogo.
 const other=g.entities.filter(v=>v.team<0&&v.foundBy==null).slice(-3)
 for(const v of other)v.foundBy=0
 g.order([a.id],38,80)
 assert.equal(a.task,'move')
 until(g,()=>a.task==='idle'&&a.hold)
 assert.match(a.surveyStatus,/6 vetas/)
 wait(g,15)
 assert.equal(finds(g).length,6)
})

test('Con el yacimiento lleno, el minero que sobra abre otro al lado',()=>{
 const g=calm(),m=g.entities.find(e=>e.type==='metal')
 g.teams[0].metal=2000
 g.recruit('worker',1)
 until(g,()=>units(g,'worker').length===4)
 for(const v of g.entities)if(v.team<0&&v!==m)v.hp=0
 g.order(units(g,'worker').map(u=>u.id),m.x,m.z,m.id)
 g.recruit('worker',1)
 until(g,()=>finds(g).length===1)
 const [ore]=finds(g)
 assert.ok(Math.hypot(ore.x-m.x,ore.z-m.z)<16)
 assert.equal(units(g,'worker').filter(u=>u.target===m.id).length,4)
 assert.equal(units(g,'worker').filter(u=>u.target===ore.id).length,1)
})

test('El requisito de cada unidad nombra el próximo paso',()=>{
 const g=calm(),t=g.teams[0],step=k=>g.needs(k).find(n=>n.id==='tech')?.short
 Object.assign(t,{metal:5000,crystal:5000})
 for(const k of ['drone','heli','nuclear','silo'])assert.equal(step(k),'Falta laboratorio')
 assert.equal(g.build(first(g,'architect').id,'lab',28,48),undefined)
 g.step(1)
 assert.equal(step('drone'),'Laboratorio en obra')
 until(g,()=>first(g,'lab').progress===1)
 assert.equal(step('drone'),'Investigá Automatización')
 assert.equal(step('heli'),'Investigá Automatización')
 assert.equal(step('nuclear'),'Investigá Red inteligente')
 assert.equal(step('silo'),'Investigá Armamento I')
 g.research(first(g,'lab').id,'auto')
 assert.equal(step('heli'),'Investigando Automatización')
 until(g,()=>t.tech.includes('auto'))
 assert.equal(step('drone'),undefined)
 assert.equal(step('heli'),'Investigá Aeronáutica')
})

test('El geólogo busca minas sin parar y con el tope completo acelera a los mineros un 25 %',()=>{
 const g=calm()
 g.train(first(g,'hq').id,'geologist')
 until(g,()=>first(g,'geologist'))
 const geo=first(g,'geologist')
 let still=0
 for(let i=0;i<20*200&&finds(g).length<6;i++){g.step(.05);if(geo.task==='idle')still+=.05}
 assert.equal(finds(g).length,6,'Seis minas nuevas en menos de 200 s')
 assert.ok(still<15,'Solo descansa 2 s entre minas. Quieto '+still+' s')
 until(g,()=>geo.task==='study'&&geo.swing>0,30)
 const ore=g.entities.find(e=>e.id===geo.target)
 assert.ok(units(g,'worker').some(u=>u.target===ore.id),'Va donde hay mineros')
 wait(g,5)
 const rate=()=>{const a=ore.amount;wait(g,1);return a-ore.amount}
 const fast=rate()
 g.order([geo.id],null,null)
 assert.ok(Math.abs(fast/rate()-1.25)<.01)
 // Detenido se queda quieto. Con una zona marcada vuelve a trabajar.
 wait(g,30)
 assert.equal(geo.task,'idle')
 finds(g)[0].hp=0
 g.order([geo.id],44,65)
 until(g,()=>geo.task==='dig',30)
})

test('Al agotarse las minas conocidas, los mineros pasan solos a las que halló el geólogo',()=>{
 const g=calm()
 g.train(first(g,'hq').id,'geologist')
 until(g,()=>finds(g).length>=2)
 const found=finds(g).map(v=>v.id)
 for(const v of g.entities)if(v.team<0&&v.foundBy==null)v.hp=0
 wait(g,10)
 assert.ok(units(g,'worker').every(u=>finds(g).some(v=>v.id===u.target)))
 assert.ok(units(g,'worker').some(u=>found.includes(u.target)))
})
