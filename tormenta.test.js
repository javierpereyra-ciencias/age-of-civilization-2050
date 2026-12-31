import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,maxUnits} from './sim.js'
import {groundMarks} from './groundMarks.js'

const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
const units=(g,type)=>g.entities.filter(e=>!e.team&&e.type===type)
function calm(seed=0){
 const g=createGame(seed)
 for(const t of g.teams)t.wave=t.nextDrop=1e9
 return g
}

test('El complejo militar forma infantería más rápido y se detiene al caer la capital',()=>{
 const g=calm(),b=first(g,'barracks'),hq=first(g,'hq')
 Object.assign(g.teams[0],{metal:5000,crystal:5000})
 assert.equal(g.train(b.id,'soldier'),undefined)
 assert.equal(g.train(hq.id,'soldier'),undefined)
 assert.ok(g.train(b.id,'worker'),'Solo forma tropas')
 g.step(3)
 assert.ok(Math.abs(b.queue[0].progress/hq.queue[0].progress-1.5)<.01)
 g.step(defs.soldier.time)
 assert.equal(units(g,'soldier').length,2)
 // Los pedidos se reparten entre los dos.
 assert.equal(g.recruit('gunner',4).made,4)
 assert.deepEqual([b.queue.length,hq.queue.length],[2,2])
 hq.hp=0
 g.step(.1)
 assert.equal(g.winner,-1)
 assert.equal(g.recruit('soldier',1).made,0)
 const progress=b.queue[0].progress
 g.step(40)
 assert.equal(b.queue[0].progress,progress)
 assert.equal(units(g,'soldier').length,2)
 assert.equal(units(g,'gunner').length,0)
})

test('Se pueden construir varios complejos y el límite de unidades no depende de los edificios',()=>{
 const g=calm(),t=g.teams[0]
 Object.assign(t,{metal:5000,crystal:5000})
 assert.equal(t.cap,maxUnits)
 assert.equal(g.build(first(g,'architect').id,'barracks',28,48),undefined)
 g.step(40)
 assert.equal(units(g,'barracks').filter(b=>b.progress===1).length,2)
 assert.equal(t.cap,maxUnits)
 assert.equal(g.recruit('soldier',15).made,15)
})

test('Una partida guardada con viviendas se carga con complejos militares',()=>{
 const g=calm(),data=JSON.parse(JSON.stringify(g.save()))
 for(const e of data.entities)if(e.type==='barracks')Object.assign(e,{type:'house',hp:170,maxHp:340})
 for(const t of data.teams)t.cap=18
 assert.ok(g.load(data))
 const b=first(g,'barracks')
 assert.equal(b.hp,defs.barracks.hp/2)
 assert.ok(!g.entities.some(e=>e.type==='house'))
 g.step(1)
 assert.equal(g.teams[0].cap,maxUnits)
 assert.equal(g.recruit('soldier',1).made,1)
})

test('Graniza solo durante algunas tormentas',()=>{
 let storms=0,icy=0,bolts=0
 for(const seed of [0,1,2,3]){
  const g=calm(seed)
  // Centros indestructibles, para que la partida dure lo que duran las tormentas.
  for(const e of g.entities)if(e.type==='hq')e.hp=e.maxHp=1e9
  let last='',hailed=false
  for(let i=0;i<900&&g.winner===null;i++){
   g.step(1)
   bolts+=g.events.filter(e=>e.type==='lightning').length
   g.events.length=0
   const w=g.weather
   assert.ok(w.hail>=0&&w.hail<=1)
   if(w.hail>0)assert.equal(w.kind,'tormenta')
   if(w.kind==='tormenta'&&last!=='tormenta'){storms++;hailed=false}
   if(w.hail>.9&&!hailed){icy++;hailed=true}
   last=w.kind
  }
 }
 assert.ok(storms>=8,'Tormentas: '+storms)
 assert.ok(icy>0&&icy<storms,'Con granizo: '+icy+' de '+storms)
 assert.ok(bolts>storms,'Rayos: '+bolts)
})

test('Los charcos se llenan con la lluvia fuerte, tardan en secarse y el granizo se derrite',()=>{
 const m=groundMarks()
 m.update(0,[],0)
 for(let t=1;t<=20;t++)m.update(t,[],.45)
 assert.ok(m.flood.value<.01,'Una lluvia suave no encharca')
 for(let t=21;t<=50;t++)m.update(t,[],1,'realista',1)
 assert.ok(m.flood.value>.9)
 assert.ok(m.ice.value>.9)
 for(let t=51;t<=70;t++)m.update(t,[],0,'realista',0)
 assert.ok(m.flood.value>.5,'Los charcos siguen a los 20 s')
 assert.ok(m.ice.value<.3)
 m.reset()
 assert.equal(m.flood.value+m.ice.value,0)
})
