import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,mineRules,hidden} from './sim.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
const run=(g,s)=>{for(let i=0;i<s*20&&g.winner===null;i++)g.step(.05)}
// Lejos de las bases, para que nadie más dispare.
const spot={x:50,z:36}
function field(team=0){
 const g=createGame(1),engineer=first(g,'engineer')
 for(const t of g.teams)t.wave=1e9
 Object.assign(g.teams[0],{metal:3000,crystal:3000})
 assert.equal(g.build(engineer.id,'mine',spot.x,spot.z),undefined)
 const mine=first(g,'mine')
 Object.assign(mine,{progress:1,hp:mine.maxHp,team})
 g.order([engineer.id],null,null)
 return {g,mine,engineer}
}
const put=(u,x,z)=>Object.assign(u,{x,z,task:'idle',target:null,path:[],cool:99})

test('Solo detona bajo un blindado enemigo',()=>{
 const {g,mine}=field()
 put(first(g,'tank'),spot.x,spot.z)
 g.step(.05)
 assert.ok(g.entities.includes(mine),'un blindado propio no la activa')
 put(first(g,'tank'),10,60)
 // El mismo rival, con el peso de otra unidad, no la activa.
 const rival=first(g,'tank',1)
 for(const type of ['soldier','gunner','worker','engineer','drone','heli']){
  rival.type=type
  put(rival,spot.x,spot.z);g.step(.05)
  assert.ok(g.entities.includes(mine),type)
 }
 rival.type='tank';rival.hp=rival.maxHp
 put(rival,spot.x,spot.z);g.step(.05)
 assert.ok(!g.entities.includes(mine))
 assert.equal(rival.hp,rival.maxHp-mineRules.damage)
 assert.ok(g.events.some(e=>e.type==='mine'&&e.victim===1))
})

test('Alcanza con la mitad del daño a otro blindado cercano y no a la infantería',()=>{
 const {g}=field(),[a,b]=list(g,'tank',1),soldier=first(g,'architect',1)
 put(a,spot.x,spot.z);put(b,spot.x+2,spot.z);put(soldier,spot.x-1,spot.z)
 g.step(.05)
 assert.equal(a.hp,a.maxHp-mineRules.damage)
 assert.equal(b.hp,b.maxHp-mineRules.damage/2)
 assert.equal(soldier.hp,soldier.maxHp)
})

test('Una mina en obra no detona, no bloquea el paso y nadie le dispara sin orden',()=>{
 const {g,mine}=field()
 mine.progress=.5
 const rival=first(g,'tank',1)
 put(rival,spot.x,spot.z);g.step(.05)
 assert.ok(g.entities.includes(mine))
 mine.progress=1
 put(rival,spot.x+5,spot.z);rival.cool=0
 run(g,2)
 assert.equal(mine.hp,mine.maxHp)
 put(rival,94,46)
 const w=first(g,'architect');w.x=spot.x-5;w.z=spot.z
 g.order([w.id],spot.x+5,spot.z)
 let closest=9
 for(let i=0;i<120;i++){g.step(.05);closest=Math.min(closest,Math.hypot(w.x-mine.x,w.z-mine.z))}
 assert.ok(closest<.5,'pasa por encima: '+closest)
})

test('Una mina rival se descubre con cualquier unidad menos un blindado y se puede atacar',()=>{
 const {g,mine}=field(1),tank=first(g,'tank'),heli=first(g,'heli')
 assert.ok(hidden(mine))
 put(tank,spot.x-4,spot.z);g.step(.05)
 assert.ok(hidden(mine))
 put(heli,spot.x-4,spot.z);g.step(.05)
 assert.ok(!hidden(mine))
 assert.ok(g.events.some(e=>e.type==='spotted'))
 tank.cool=0
 assert.equal(g.order([tank.id],mine.x,mine.z,mine.id),undefined)
 run(g,5)
 assert.ok(!g.entities.includes(mine))
 assert.equal(tank.hp,tank.maxHp)
})

test('El tope es de 12 minas por ciudad',()=>{
 const {g,engineer}=field()
 for(let i=1;i<mineRules.limit;i++)assert.equal(g.build(engineer.id,'mine',spot.x-3+(i%4)*2,spot.z-2-2*Math.floor(i/4)),undefined)
 assert.match(g.build(engineer.id,'mine',spot.x,spot.z+3),/Límite/)
 assert.ok(g.needs('mine').some(n=>n.id==='unique'))
})

test('El ingeniero termina todas las minas marcadas, aunque antes estuviera detenido',()=>{
 const {g,engineer}=field()
 assert.equal(engineer.hold,true)
 for(const x of [44,46,48])assert.equal(g.build(engineer.id,'mine',x,62),undefined)
 run(g,45)
 assert.ok(list(g,'mine').length===4&&list(g,'mine').every(m=>m.progress===1))
})

test('Los rivales minan sus accesos solo si juntás blindados, y nunca en Tranquila',()=>{
 for(const [level,tanks,expected,total] of [['tranquila',8,0,0],['normal',2,0,0],['normal',8,3,4],['dificil',8,6,8]]){
  const g=createGame(2)
  g.setLevel(level)
  const [sample]=list(g,'tank')
  for(let i=2;i<tanks;i++)g.entities.push({...sample,id:5000+i,x:10+i*2,z:70,path:[],queue:[]})
  for(const t of g.teams)Object.assign(t,{wave:1e9,metal:4000,crystal:2000})
  run(g,240)
  for(const team of [1,2])assert.equal(list(g,'mine',team).length,expected,level+' '+tanks)
  // Reponen las que se gastan solo hasta agotar la reserva de la partida.
  for(const m of g.entities)if(m.type==='mine')m.hp=0
  run(g,100)
  for(const team of [1,2])assert.equal(list(g,'mine',team).length,total-expected,level+' reposición')
 }
})

test('Guardar conserva las minas y si fueron descubiertas',()=>{
 const {g,mine}=field(1)
 mine.seen=true
 const copy=createGame(5),saved=JSON.stringify(g.save())
 assert.equal(copy.load(JSON.parse(saved)),true)
 assert.equal(hidden(copy.entities.find(e=>e.id===mine.id)),false)
 run(g,20);run(copy,20)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 assert.equal(defs.mine.power,0)
})
