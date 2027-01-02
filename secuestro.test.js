import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,levels} from './sim.js'
import {hijackRules as rule} from './espionaje.js'

const first=(g,type,team)=>g.entities.find(e=>e.type===type&&e.team===team)
const run=(g,seconds)=>{for(let i=0;i<seconds*20;i++)g.step(.05)}
// La ciudad by tiene laboratorio y Automatización. Un vehículo de la otra está cerca de su tropa.
function scene(by=0,type='tank'){
 const g=createGame(),from=by?0:1,hq=first(g,'hq',from)
 const near=first(g,'tank',by),u=g.entities.find(e=>e.team===from&&e.type==='tank')
 Object.assign(u,{type,hp:defs[type].hp,maxHp:defs[type].hp})
 for(const e of g.entities)if(defs[e.type].unit&&e!==u&&e!==near)e.hp=0
 Object.assign(u,{x:hq.x+(from?-9:9),z:hq.z+6,cool:900,task:'quieto'})
 Object.assign(near,{x:u.x+(from?-11:11),z:u.z,cool:900,task:'quieto'})
 first(g,'barracks',by).type='lab'
 g.step(.05)
 Object.assign(g.teams[by],{metal:400,crystal:400})
 g.teams[by].tech.push('auto')
 for(const t of g.teams.slice(1))t.wave=1e9
 return {g,u,near,t:g.teams[by],hq}
}

test('Un blindado o helicóptero hackeado cambia de bando y ataca a su antigua ciudad',()=>{
 for(const type of rule.types){
  const {g,u,t}=scene(0,type),metal=t.metal
  assert.equal(g.hijack(u.id),undefined)
  assert.ok(t.metal<=metal-rule.metal+1)
  run(g,rule.link-.5)
  assert.equal(u.team,1,'Todavía dura el enlace')
  run(g,1)
  assert.equal(u.team,0)
  assert.equal(u.task,'attack')
  const victim=g.byId(u.target),before=victim.hp
  assert.equal(victim.team,1)
  u.cool=0
  run(g,6)
  assert.ok(!g.byId(victim.id)||victim.hp<before,type+' debe dañar a los suyos')
  assert.match(g.hijack(u.id),/Elegí/)
 }
})

test('Exige laboratorio, Automatización, cercanía, recursos y recarga',()=>{
 const {g,u,near,t}=scene()
 const denied=pattern=>{const m=t.metal;assert.match(g.hijack(u.id),pattern);assert.equal(t.metal,m)}
 t.tech=[];denied(/Automatización/);t.tech=['auto']
 t.metal=rule.metal-1;denied(/recursos/);t.metal=400
 near.x=u.x-rule.range-3;denied(/Acercá/);near.x=u.x-11
 g.teams[1].truceUntil=g.time+50;denied(/tregua/);g.teams[1].truceUntil=0
 assert.match(g.hijack(first(g,'hq',1).id),/Elegí/)
 assert.equal(g.hijack(u.id),undefined)
 denied(/en curso/)
 run(g,rule.link+.2)
 const other=first(g,'factory',1);other.type='tank'
 assert.match(g.hijack(other.id),/recarga/)
 t.hijack.ready=0
 assert.match(g.hijack(other.id),/Protegida/)
 g.teams[1].firewall=0
 Object.assign(near,{x:other.x-9,z:other.z})
 assert.equal(g.hijack(other.id),undefined)
})

test('Alejar el vehículo corta el enlace y no devuelve lo gastado',()=>{
 const {g,u,near,t}=scene()
 g.hijack(u.id)
 run(g,1)
 near.x=u.x-rule.range-rule.slack-4
 run(g,rule.link+1)
 assert.equal(u.team,1)
 assert.equal(t.hijack.link,null)
 assert.ok(t.hijack.ready>g.time)
 assert.ok(g.events.some(e=>e.type==='hijack'&&e.phase==='cut'))
})

test('Los rivales pagan lo mismo, avisan y vuelven el vehículo contra Austral',()=>{
 for(const type of rule.types){
  const {g,u,t}=scene(1,type)
  for(let i=0;i<60;i++){t.metal=t.crystal=400;g.step(.05)}
  assert.equal(t.hijack,undefined,'Espera el tiempo de la dificultad')
  g.time=levels.normal.hijack
  for(let i=0;i<200&&!t.hijack?.link;i++){t.metal=t.crystal=400;g.step(.05)}
  assert.equal(t.hijack?.link?.id,u.id)
  assert.ok(t.metal<=400-rule.metal+1&&t.crystal<=400-rule.crystal+1)
  assert.ok(g.events.some(e=>e.type==='hijack'&&e.phase==='warning'))
  run(g,rule.link+.2)
  assert.equal(u.team,1)
  assert.equal(g.byId(u.target)?.team,0)
 }
})

test('Sin Automatización el rival no hackea',()=>{
 const {g,t,u}=scene(1)
 g.time=levels.normal.hijack
 t.tech=[]
 for(let i=0;i<200;i++){t.metal=t.crystal=400;t.tech=[];g.step(.05)}
 assert.equal(t.hijack,undefined)
 assert.equal(u.team,0)
})

test('El enlace se guarda y termina igual; un guardado roto se descarta',()=>{
 const {g,u}=scene()
 g.hijack(u.id)
 run(g,1)
 const data=JSON.parse(JSON.stringify(g.save())),copy=createGame()
 assert.equal(copy.load(data),true)
 run(copy,rule.link);run(g,rule.link)
 assert.equal(copy.byId(u.id).team,0)
 assert.equal(copy.byId(u.id).x,u.x)
 data.teams[0].hijack={ready:'x',link:7}
 const broken=createGame()
 assert.equal(broken.load(data),true)
 assert.equal(broken.teams[0].hijack,undefined)
})
