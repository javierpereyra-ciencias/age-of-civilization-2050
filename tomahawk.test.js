import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,cruiseRules,mineRules} from './sim.js'

const own=(g,team,type)=>g.entities.filter(e=>e.team===team&&(!type||e.type===type))
const first=(g,type,team=0)=>own(g,team,type)[0]
const until=(g,check,seconds)=>{for(let i=0;i<seconds*20;i++){if(check())return true;g.step(.05)}return check()}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.6,a+' y '+b)
// Un lanzador de Austral y blancos quietos en el claro frente a su capital.
function duel(...targets){
 const g=createGame(),hq=first(g,'hq'),units=g.entities.filter(e=>defs[e.type].unit)
 const become=(e,type,x,z)=>Object.assign(e,{type,hp:defs[type].hp,maxHp:defs[type].hp,x,z,task:'quieto',target:null,path:[],cool:900,setup:0,xp:0})
 const u=become(units.find(e=>!e.team&&e.type==='tank'),'tomahawk',hq.x+9,hq.z-6)
 Object.assign(u,{task:'idle',cool:0})
 const rivals=units.filter(e=>e.team===1),vs=targets.map(([type,d],i)=>become(rivals[i],type,u.x+d,u.z))
 for(const e of units)if(e!==u&&!vs.includes(e))e.hp=0
 for(const t of g.teams.slice(1))t.wave=900
 return {g,u,vs,v:vs[0]}
}

test('Es la unidad más cara y pide fábrica, ingeniero y Armamento II',()=>{
 const cost=k=>defs[k].metal+defs[k].crystal
 for(const k in defs)if(defs[k].unit&&k!=='tomahawk')assert.ok(cost('tomahawk')>2*cost(k),k)
 const g=createGame(),t=g.teams[0],shop=first(g,'factory')
 Object.assign(t,{metal:5000,crystal:5000})
 assert.equal(g.train(shop.id,'tomahawk'),'Requiere Armamento II')
 t.tech.push('weapons','advanced')
 assert.equal(g.train(shop.id,'tomahawk'),undefined)
 assert.ok(until(g,()=>first(g,'tomahawk'),90))
})

test('El misil daña en zona al caer, no al salir',()=>{
 const {g,u,vs:[a,b]}=duel(['tank',14],['tank',15.6]),hp=a.hp
 g.order([u.id],a.x,a.z,a.id)
 assert.ok(until(g,()=>g.shells.length,6))
 assert.equal(a.hp,hp)
 assert.ok(until(g,()=>a.hp<hp,3))
 near(hp-a.hp,defs.tomahawk.hit)
 assert.ok(b.hp<hp&&b.hp>a.hp)
})

test('Un solo misil no destruye un blindado ni un edificio sanos',()=>{
 const power=defs.tomahawk.hit*1.4
 assert.ok(power<.7*defs.tank.hp)
 for(const k of ['barracks','factory','lab','tower','turret'])assert.ok(power*cruiseRules.siege<.7*defs[k].hp,k)
})

test('Derriba aeronaves con ventaja sin dañar lo que está debajo',()=>{
 const {g,u,vs:[heli,tank]}=duel(['heli',14],['tank',14.5]),hp=tank.hp
 assert.ok(defs.tomahawk.hit*cruiseRules.air>defs.heli.hp)
 assert.equal(g.order([u.id],heli.x,heli.z,heli.id),undefined)
 assert.ok(until(g,()=>heli.hp<=0,8))
 assert.equal(tank.hp,hp)
})

test('El misil sigue a un blanco que se mueve',()=>{
 const {g,u,v}=duel(['tank',13]),hp=v.hp
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.shells.length,6))
 v.z+=7
 assert.ok(until(g,()=>!g.shells.length,4))
 near(hp-v.hp,defs.tomahawk.hit)
})

test('No dispara a quien tiene pegado',()=>{
 const {g,u,v}=duel(['tank',3])
 g.order([u.id],v.x,v.z,v.id)
 until(g,()=>false,5)
 assert.equal(g.shells.length,0)
 assert.equal(v.hp,v.maxHp)
})

test('Un misil en vuelo se guarda y termina igual',()=>{
 const {g,u,v}=duel(['tank',15])
 g.order([u.id],v.x,v.z,v.id)
 assert.ok(until(g,()=>g.shells.length,6))
 const copy=createGame()
 assert.equal(copy.load(JSON.parse(JSON.stringify(g.save()))),true)
 for(let i=0;i<80;i++){g.step(.05);copy.step(.05)}
 assert.equal(copy.byId(v.id).hp,v.hp)
 assert.ok(v.hp<v.maxHp)
})

test('Activa las minas rivales como cualquier blindado',()=>{
 const {g,u}=duel(['tank',40]),m=first(g,'siren',1)
 Object.assign(m,{type:'mine',hp:defs.mine.hp,maxHp:defs.mine.hp,x:u.x,z:u.z,progress:1})
 const hp=u.hp
 g.step(.05)
 near(hp-u.hp,mineRules.damage)
})

test('Los rivales con personalidad lo fabrican según la dificultad',()=>{
 for(const [level,max] of [['tranquila',0],['normal',1],['dificil',2]]){
  const g=createGame(3)
  g.setLevel(level)
  assert.equal(g.setPersonalities('militarista','defensiva'),true)
  const t=g.teams[1]
  t.tech.push('weapons','advanced')
  for(const r of g.teams.slice(1))r.wave=1e9
  // Recursos de sobra y sin oleadas: solo importa la producción.
  let most=0
  for(let i=0;i<3000;i++){
   t.metal=t.crystal=3000
   g.step(.1)
   most=Math.max(most,own(g,1,'tomahawk').length)
  }
  assert.equal(most,max,level)
 }
})
