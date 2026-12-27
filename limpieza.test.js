import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,fallout,cleanup} from './sim.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
const run=(g,s)=>{for(let i=0;i<s*20&&g.winner===null;i++)g.step(.05)}
// Zona en campo abierto, con los ingenieros junto al borde.
const spot={x:48,z:36}
function scene(crew=1,{time=fallout.strike.time,r=fallout.strike.radius}={}){
 const g=createGame(1),e=first(g,'engineer')
 for(const t of g.teams)t.wave=1e9
 for(let i=1;i<crew;i++)g.entities.push({...e,id:5000+i,path:[],queue:[]})
 // Las copias entran al índice de unidades al recargar la partida.
 g.load(JSON.parse(JSON.stringify(g.save())))
 const team=list(g,'engineer')
 team.forEach((u,i)=>Object.assign(u,{x:spot.x-r-2,z:spot.z+2*i-crew+1,task:'idle',path:[],target:null}))
 g.zones.push({...spot,r,start:g.time,until:g.time+time,warned:false})
 return {g,team,ids:team.map(u=>u.id)}
}
const until=(g,limit=130)=>{const start=g.time;while(g.zones.length&&g.time-start<limit)g.step(.05);return g.time-start}

test('Un ingeniero sano limpia solo una zona de misil y sobrevive',()=>{
 const {g,team:[e],ids}=scene()
 assert.equal(g.order(ids,spot.x,spot.z),undefined)
 assert.equal(e.task,'clean')
 const time=until(g)
 assert.ok(time>38&&time<46,'tarda '+time)
 assert.ok(e.hp/e.maxHp>.3&&e.hp/e.maxHp<.5,'le queda '+e.hp/e.maxHp)
 assert.ok(g.events.some(v=>v.text==='Zona descontaminada'))
 g.step(.05)
 assert.equal(e.task,'idle')
 assert.ok(!e.hold,'vuelve a sus tareas')
})

test('Más ingenieros terminan antes y cada uno pierde menos vida',()=>{
 const one=scene(1),two=scene(2)
 one.g.order(one.ids,spot.x,spot.z);two.g.order(two.ids,spot.x,spot.z)
 const a=until(one.g),b=until(two.g)
 assert.ok(b<a*.75,a+' y '+b)
 for(const u of two.team)assert.ok(u.hp>one.team[0].hp)
 assert.ok(Math.hypot(two.team[0].x-two.team[1].x,two.team[0].z-two.team[1].z)>1,'no se superponen')
})

test('Un ingeniero herido avisa y puede morir limpiando',()=>{
 const {g,team:[e],ids}=scene()
 e.hp=.4*e.maxHp
 g.order(ids,spot.x,spot.z)
 until(g,60)
 assert.ok(g.events.some(v=>v.type==='exhausted'&&v.fromId===e.id))
 assert.ok(!g.entities.includes(e))
 assert.equal(g.zones.length,1)
})

test('Se lo puede retirar a mitad de camino y la limpieza hecha se conserva',()=>{
 const {g,team:[e],ids}=scene()
 g.order(ids,spot.x,spot.z)
 run(g,15)
 assert.equal(g.order(ids,spot.x-20,spot.z),undefined)
 assert.equal(e.task,'move')
 run(g,8)
 assert.ok(!g.hot(e))
 const left=g.zones[0].until-g.time,hp=e.hp
 assert.ok(left<fallout.strike.time-23-20)
 run(g,5)
 assert.ok(Math.abs(g.zones[0].until-g.time-(left-5))<1e-6)
 assert.equal(e.hp,hp)
})

test('Solo limpia quien recibe la orden: nadie entra por su cuenta y otras unidades solo se mueven',()=>{
 const {g,team:[e]}=scene(1,{time:60}),w=first(g,'architect')
 run(g,10)
 assert.notEqual(e.task,'clean')
 assert.ok(!g.zones[0].cleaned)
 Object.assign(w,{x:30,z:36})
 assert.equal(g.order([w.id],spot.x,spot.z),undefined)
 assert.equal(w.task,'move')
})

test('Sobre un edificio propio contaminado primero limpia y después repara',()=>{
 const {g,team:[e]}=scene(1,{time:1}),w=first(g,'architect'),barracks=first(g,'barracks')
 run(g,2)
 barracks.hp-=50
 g.zones.push({x:barracks.x,z:barracks.z,r:9,start:g.time,until:g.time+90,warned:false})
 Object.assign(e,{x:barracks.x-11,z:barracks.z,task:'idle',path:[]})
 assert.match(g.order([w.id],barracks.x,barracks.z,barracks.id),/Limpiala con un ingeniero/)
 assert.equal(g.order([e.id],barracks.x,barracks.z,barracks.id),undefined)
 assert.equal(e.task,'clean')
 const time=until(g)
 assert.ok(time<45,'tarda '+time)
 run(g,20)
 assert.ok(barracks.hp>barracks.maxHp-50,'el arquitecto retoma la reparación')
})

test('Con zonas superpuestas termina una y sigue con la otra',()=>{
 const {g,team:[e],ids}=scene(1,{time:20})
 e.maxHp=e.hp=9999
 g.zones.push({x:spot.x+6,z:spot.z,r:9,start:g.time,until:g.time+60,warned:false})
 g.order(ids,spot.x+2,spot.z)
 assert.ok(until(g)<40)
})

test('Guardar conserva una limpieza en curso',()=>{
 const {g,ids}=scene()
 g.order(ids,spot.x,spot.z)
 run(g,12)
 const copy=createGame(7)
 assert.equal(copy.load(JSON.parse(JSON.stringify(g.save()))),true)
 run(g,30);run(copy,30)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 assert.equal(defs.engineer.hp,g.entities.find(e=>e.id===ids[0]).maxHp)
 assert.ok(cleanup.suit<1)
})
