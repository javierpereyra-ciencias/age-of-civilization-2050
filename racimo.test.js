import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,infantry,clusterRules} from './sim.js'

const own=(g,team,type)=>g.entities.filter(e=>e.team===team&&(!type||e.type===type))
const first=(g,type,team=0)=>own(g,team,type)[0]
const until=(g,check,seconds)=>{for(let i=0;i<seconds*20;i++){if(check())return true;g.step(.05)}return check()}
// Un artillero de Austral y blancos quietos en el claro frente a su capital.
function duel(type,...targets){
 const g=createGame(),hq=first(g,'hq'),units=g.entities.filter(e=>defs[e.type].unit)
 const become=(e,type,x,z)=>Object.assign(e,{type,hp:defs[type].hp,maxHp:defs[type].hp,x,z,task:'quieto',target:null,path:[],cool:900,setup:0,xp:0})
 const u=become(units.find(e=>!e.team&&e.type==='tank'),type,hq.x+9,hq.z-6)
 Object.assign(u,{task:'idle',cool:0})
 const rivals=units.filter(e=>e.team===1),vs=targets.map(([type,dx,dz=0],i)=>become(rivals[i],type,u.x+dx,u.z+dz))
 for(const e of units)if(e!==u&&!vs.includes(e))e.hp=0
 for(const t of g.teams.slice(1))t.wave=900
 return {g,u,vs,v:vs[0]}
}
// Daño total de una sola descarga.
function salvo(type,...targets){
 const {g,u,vs,v}=duel(type,...targets)
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.shells.length,6))
 u.cool=900
 assert.ok(until(g,()=>!g.shells.length,5))
 return vs.reduce((n,e)=>n+e.maxHp-e.hp,0)
}

test('Se forma como infantería y pide Armamento I',()=>{
 assert.ok(infantry.includes('cluster'))
 const g=createGame(),t=g.teams[0]
 Object.assign(t,{metal:5000,crystal:5000})
 assert.equal(g.train(first(g,'barracks').id,'cluster'),'Requiere Armamento I')
 t.tech.push('weapons')
 assert.equal(g.train(first(g,'barracks').id,'cluster'),undefined)
 assert.ok(until(g,()=>first(g,'cluster'),30))
})

test('El proyectil se abre en el aire y reparte ocho bombas',()=>{
 const {g,u,v}=duel('cluster',['tank',9])
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.events.some(e=>e.type==='split'),8))
 const bombs=g.shells.filter(s=>s.kind==='bomblet')
 assert.equal(bombs.length,clusterRules.bombs)
 assert.equal(v.hp,v.maxHp)
 for(const b of bombs)assert.ok(Math.hypot(b.tx-b.x,b.tz-b.z)<=clusterRules.spread+1e-9)
 until(g,()=>!g.shells.length,2)
 assert.equal(g.events.filter(e=>e.type==='blast'&&e.kind==='bomblet').length,clusterRules.bombs)
 assert.ok(v.hp<v.maxHp)
})

test('Supera al mortero contra un grupo y rinde menos contra un edificio',()=>{
 const group=[['soldier',9],['soldier',11,2],['soldier',7.5,-2],['soldier',11,-2],['soldier',7.5,2]]
 const perSecond=(type,...list)=>salvo(type,...list)/defs[type].delay
 assert.ok(perSecond('cluster',...group)>1.5*perSecond('gunner',...group))
 assert.ok(perSecond('cluster',['lab',10])<perSecond('gunner',['lab',10]))
})

test('No daña a los propios ni alcanza aeronaves',()=>{
 const {g,u,vs:[v,friend]}=duel('cluster',['tank',9],['soldier',10])
 friend.team=0
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>g.events.some(e=>e.kind==='bomblet'),8)
 until(g,()=>!g.shells.length,2)
 assert.equal(friend.hp,friend.maxHp)
 const sky=duel('cluster',['heli',9])
 assert.equal(sky.g.order([sky.u.id],sky.v.x,sky.v.z,sky.v.id),'El mortero no alcanza aeronaves')
})

test('Las bombas en el aire se guardan y terminan igual',()=>{
 const {g,u,v}=duel('cluster',['tank',9])
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.shells.some(s=>s.kind==='bomblet'),8))
 const copy=createGame()
 assert.equal(copy.load(JSON.parse(JSON.stringify(g.save()))),true)
 for(let i=0;i<40;i++){g.step(.05);copy.step(.05)}
 assert.equal(copy.byId(v.id).hp,v.hp)
 assert.ok(v.hp<v.maxHp)
})

test('Los rivales con personalidad lo alternan con el artillero común',()=>{
 const g=createGame(3)
 g.setLevel('dificil')
 assert.equal(g.setPersonalities('militarista','defensiva'),true)
 const t=g.teams[1]
 t.tech.push('weapons')
 for(const r of g.teams.slice(1))r.wave=1e9
 for(let i=0;i<5000&&!(first(g,'cluster',1)&&first(g,'gunner',1));i++){
  t.metal=t.crystal=3000
  g.step(.1)
 }
 assert.equal(own(g,1,'gunner').length,1)
 assert.equal(own(g,1,'cluster').length,1)
})
