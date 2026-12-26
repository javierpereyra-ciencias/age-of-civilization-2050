import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'

const own=(g,team,type)=>g.entities.filter(e=>e.team===team&&(!type||e.type===type))
const first=(g,type,team=0)=>own(g,team,type)[0]
const until=(g,check,seconds)=>{for(let i=0;i<seconds*20;i++){if(check())return true;g.step(.05)}return check()}
// Un artillero de Austral y un blanco rival, solos en un claro frente a la capital.
function duel(type,distance){
 const g=createGame(),hq=first(g,'hq')
 g.train(hq.id,'gunner')
 until(g,()=>first(g,'gunner'),40)
 const u=first(g,'gunner'),v=g.entities.find(e=>e.team===1&&defs[e.type].unit)
 for(const e of g.entities)if(e!==u&&e!==v&&defs[e.type].unit)e.hp=0
 g.step(.05)
 v.type=type;v.hp=v.maxHp=defs[type].hp
 for(const t of g.teams.slice(1))t.wave=g.time+900
 Object.assign(u,{x:hq.x+9,z:hq.z-6,task:'idle',target:null,path:[],cool:0,setup:0})
 Object.assign(v,{x:u.x+distance,z:u.z,task:'quieto',target:null,path:[],cool:900})
 return {g,u,v}
}

test('El artillero apoya el mortero, el proyectil vuela y recién al caer daña',()=>{
 const {g,u,v}=duel('tank',10),hp=v.hp,t=g.time
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.shells.length,6))
 assert.ok(g.time-t>=defs.gunner.setup-.06)
 assert.equal(v.hp,hp)
 const flight=g.shells[0].at-g.time
 assert.ok(flight>1&&flight<2)
 assert.ok(until(g,()=>v.hp<hp,flight+.2))
 assert.ok(g.events.some(e=>e.type==='blast'))
})

test('Caminar pliega el mortero',()=>{
 const {g,u,v}=duel('tank',10)
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>u.setup===1,6)
 assert.equal(u.setup,1)
 g.order([u.id],u.x-8,u.z)
 g.step(.2)
 assert.ok(!u.setup)
})

test('Le acierta a quien sigue su camino',()=>{
 const {g,u,v}=duel('tank',10),hp=v.hp
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>u.setup>.9,6)
 Object.assign(v,{task:'move',dest:{x:v.x,z:v.z+9},path:[{x:v.x,z:v.z+9}],repath:9})
 until(g,()=>g.shells.length,3)
 assert.ok(g.shells[0].tz>v.z+1)
 until(g,()=>v.hp<hp,3)
 assert.ok(v.hp<hp)
})

test('Quien se aparta esquiva el proyectil',()=>{
 const {g,u,v}=duel('tank',10)
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>g.shells.length,6)
 const hp=v.hp,at=g.shells[0].at
 v.z+=6
 until(g,()=>g.time>at+.1,3)
 assert.equal(v.hp,hp)
})

test('No alcanza aeronaves ni daña a su propio equipo',()=>{
 const {g,u,v}=duel('drone',8)
 assert.match(String(g.order([u.id],v.x,v.z,v.id)),/no alcanza aeronaves/)
 for(let i=0;i<120;i++)g.step(.05)
 assert.equal(g.shells.length,0)
 const other=duel('tank',10),mate=first(other.g,'hq'),hp=mate.hp
 mate.x=other.v.x;mate.z=other.v.z+4
 other.g.order([other.u.id],other.v.x,other.v.z,other.v.id)
 assert.ok(until(other.g,()=>other.g.events.some(e=>e.type==='blast'),9))
 assert.equal(mate.hp,hp)
})

test('Una partida guardada con el proyectil en el aire sigue igual',()=>{
 const {g,u,v}=duel('tank',10)
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>g.shells.length,6)
 const copy=createGame(),hp=e=>e.entities.find(o=>o.id===v.id)?.hp
 copy.load(JSON.parse(JSON.stringify(g.save())))
 assert.equal(copy.shells.length,1)
 for(let i=0;i<60;i++){g.step(.05);copy.step(.05)}
 assert.equal(hp(copy),hp(g))
 assert.ok(!(hp(g)>=defs.tank.hp))
 assert.equal(copy.shells.length,g.shells.length)
})

test('Los rivales suman morteros con el tiempo, acompañados y sin pasarse del límite',()=>{
 for(const [level,since,limit] of [['normal',330,2],['dificil',230,3]]){
  const g=createGame(),hq=first(g,'hq')
  g.setLevel(level)
  let fired=0,seen=0
  // La capital resiste para observar varias oleadas.
  while(g.time<700){
   hq.hp=hq.maxHp
   g.events.length=0
   g.step(.1)
   for(const team of [1,2]){
    const n=own(g,team,'gunner').length
    assert.ok(n<=limit)
    if(n){seen++;assert.ok(g.time>since)}
   }
   fired+=g.events.filter(e=>e.type==='blast'&&e.team>0).length
   for(const t of g.teams.slice(1))if(t.raid)assert.ok(t.raid.ids.length>=2)
  }
  assert.ok(seen&&fired>=3,level+': '+fired+' impactos')
 }
})
