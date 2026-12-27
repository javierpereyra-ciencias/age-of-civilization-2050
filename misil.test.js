import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,strikeRules,fallout,techs} from './sim.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
const run=(g,s)=>{for(let i=0;i<s*20&&g.winner===null;i++)g.step(.05)}
// Atajo de prueba: completa la obra que se acaba de colocar.
function finish(g,type){
 const e=first(g,type)
 e.progress=1;e.hp=e.maxHp
 return e
}
function ready({armed=true}={}){
 const g=createGame(1),t=g.teams[0],w=first(g,'architect')
 Object.assign(t,{metal:9000,crystal:9000})
 t.tech.push('grid','weapons','advanced','ballistic')
 for(const r of g.teams)r.wave=1e9
 assert.equal(g.build(w.id,'nuclear',28,46),undefined)
 finish(g,'nuclear')
 assert.equal(g.build(w.id,'silo',16,60),undefined)
 const silo=finish(g,'silo')
 g.order([w.id],null,null)
 g.step(.05)
 if(armed)silo.armed=true
 return {g,t,w,silo}
}

test('El camino al misil exige central, investigación y silo',()=>{
 const g=createGame(),t=g.teams[0],w=first(g,'architect')
 Object.assign(t,{metal:9000,crystal:9000})
 assert.equal(g.build(w.id,'silo',16,60),'Requiere Programa balístico')
 assert.equal(g.build(w.id,'lab',28,48),undefined)
 const lab=finish(g,'lab')
 assert.equal(g.research(lab.id,'ballistic'),'Requiere '+techs.advanced.name)
 t.tech.push('grid','weapons','advanced')
 assert.equal(g.research(lab.id,'ballistic'),'Requiere una central nuclear terminada')
 assert.equal(g.build(w.id,'nuclear',16,60),undefined)
 finish(g,'nuclear')
 assert.equal(g.research(lab.id,'ballistic'),undefined)
 run(g,60)
 assert.ok(t.tech.includes('ballistic'))
})

test('El silo es único, arma un misil por vez y consume energía al armar',()=>{
 const {g,t,w,silo}=ready({armed:false})
 assert.equal(g.canBuild(w.id,'silo',16,70),'Ya tenés un silo')
 assert.equal(g.launch(silo.id,94,28),'Primero armá un misil')
 const demand=t.demand,reserved=t.reserved
 assert.equal(g.train(silo.id,'missile'),undefined)
 assert.equal(g.train(silo.id,'missile'),'Ya hay un misil en armado')
 g.step(.05)
 assert.equal(t.demand-demand,50)
 assert.equal(t.reserved,reserved)
 run(g,defs.missile.time-2)
 assert.ok(!silo.armed)
 run(g,3)
 assert.ok(silo.armed)
 assert.equal(g.train(silo.id,'missile'),'El misil ya está listo')
 assert.equal(g.entities.filter(e=>e.type==='missile').length,0)
})

test('Sin la central no se arma otro misil y a oscuras no se lanza',()=>{
 const {g,t,silo}=ready()
 for(const e of g.entities)if(e.team===0&&defs[e.type].power>0&&e.type!=='hq')e.hp=0
 g.step(.05)
 assert.ok(t.dark)
 assert.equal(g.launch(silo.id,94,28),'Sin energía para lanzar')
 silo.armed=false
 assert.equal(g.train(silo.id,'missile'),'Requiere una central nuclear terminada')
})

test('El impacto llega a los 12 s, arrasa la base y deja la capital a la mitad',()=>{
 const {g,silo}=ready(),hq=first(g,'hq',1)
 assert.equal(g.launch(silo.id,-5,28),'Fuera del mapa')
 assert.equal(g.launch(silo.id,hq.x,hq.z),undefined)
 assert.equal(silo.armed,false)
 run(g,strikeRules.flight-.5)
 assert.equal(hq.hp,hq.maxHp)
 run(g,1)
 assert.equal(hq.hp,hq.maxHp*(1-strikeRules.capital))
 assert.ok(!g.entities.some(e=>e.team===1&&e.type==='barracks'&&Math.hypot(e.x-hq.x,e.z-hq.z)<9))
 assert.equal(g.missiles.length,0)
 assert.equal(g.zones.length,1)
})

test('El misil nunca remata una capital, aun a oscuras y casi destruida',()=>{
 const {g,silo}=ready(),hq=first(g,'hq',1)
 hq.hp=40
 for(const e of g.entities)if(e.team===1&&defs[e.type].power>0&&e.type!=='hq')e.hp=0
 g.step(.05)
 assert.ok(g.teams[1].dark)
 g.launch(silo.id,hq.x,hq.z)
 run(g,strikeRules.flight+.5)
 assert.ok(hq.hp>=1&&hq.hp<=40)
 assert.ok(g.teams[1].alive)
})

test('También daña a las tropas propias y la radiación afecta a todos hasta disiparse',()=>{
 const {g,silo}=ready(),[near,far]=list(g,'tank'),rival=first(g,'tank',1),heli=first(g,'heli')
 g.launch(silo.id,60,60)
 // Sin represalia: un ataque a la central sumaría otra zona.
 for(const t of g.teams)t.wave=1e9
 run(g,strikeRules.flight-.1)
 Object.assign(near,{x:62,z:60})
 Object.assign(far,{x:60,z:75})
 run(g,.3)
 assert.ok(!g.entities.includes(near))
 assert.equal(far.hp,far.maxHp)
 // Se mide de a uno para que no se disparen entre sí.
 const dose=u=>{
  const from={x:u.x,z:u.z}
  Object.assign(u,{x:60,z:60,task:'idle',target:null,path:[]})
  const hp=u.hp
  g.step(.05)
  Object.assign(u,from)
  return (hp-u.hp)/u.maxHp
 }
 for(const u of [heli,far,rival])assert.ok(Math.abs(dose(u)-fallout.dose*.05)<1e-9)
 run(g,fallout.strike.time)
 assert.equal(g.zones.length,0)
 assert.equal(dose(far),0)
})

test('Dentro de la radiación no se construye, repara ni extrae',()=>{
 const {g,w}=ready({armed:false}),miner=first(g,'worker')
 const node=g.entities.find(e=>e.id===miner.target),barracks=first(g,'barracks')
 barracks.hp-=50
 g.zones.push({x:node.x,z:node.z,r:4,start:g.time,until:g.time+60},{x:barracks.x,z:barracks.z,r:4,start:g.time,until:g.time+60})
 assert.equal(g.canBuild(w.id,'solar',barracks.x+3,barracks.z),'Zona radiactiva')
 assert.match(g.order([w.id],barracks.x,barracks.z,barracks.id),/Zona radiactiva/)
 assert.match(g.order([miner.id],node.x,node.z,node.id),/Zona radiactiva/)
 const amount=node.amount,hp=barracks.hp
 run(g,20)
 assert.equal(node.amount,amount)
 assert.equal(barracks.hp,hp)
 assert.notEqual(miner.target,node.id)
})

test('Los dos rivales adelantan su ataque con todas sus tropas',()=>{
 const {g,silo}=ready()
 g.launch(silo.id,60,60)
 for(const t of g.teams.slice(1)){
  assert.ok(t.wrath)
  assert.ok(t.wave<=g.time+25)
 }
 assert.ok(g.events.some(e=>e.type==='reprisal'))
})

test('Perder la central terminada contamina; una obra a medias no',()=>{
 const {g}=ready({armed:false})
 first(g,'nuclear').hp=0
 g.step(.05)
 assert.equal(g.zones.length,1)
 assert.equal(g.zones[0].r,fallout.leak.radius)
 assert.ok(g.events.some(e=>e.type==='leak'))
 const other=ready({armed:false}).g
 Object.assign(first(other,'nuclear'),{progress:.5,hp:0})
 other.step(.05)
 assert.equal(other.zones.length,0)
})

test('Guardar conserva el misil en vuelo y la radiación, y admite partidas anteriores',()=>{
 const {g,silo}=ready()
 g.launch(silo.id,94,28)
 g.zones.push({x:50,z:50,r:9,start:g.time,until:g.time+40,warned:false})
 run(g,3)
 const text=JSON.stringify(g.save()),copy=createGame(9)
 assert.equal(copy.load(JSON.parse(text)),true)
 run(g,30);run(copy,30)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 const old=JSON.parse(text)
 delete old.missiles
 delete old.zones
 assert.equal(copy.load(old),true)
 assert.equal(copy.missiles.length+copy.zones.length,0)
})
