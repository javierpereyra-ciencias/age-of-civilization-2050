import test from 'node:test'
import assert from 'node:assert/strict'
import {blasts,createGame,defs,levels,airborne,aloft,attackPower} from './sim.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
const run=(g,s)=>{for(let i=0;i<s*20&&g.winner===null;i++)g.step(.05)}
const until=(g,check,limit=60)=>{for(let i=0;i<limit*20&&!check();i++)g.step(.05);assert.ok(check(),check+'')}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Un solo rival listo para saltar, sin oleadas ni tropas propias que intervengan.
function ready(level='normal'){
 const g=createGame(1)
 g.setLevel(level)
 for(const t of g.teams)t.wave=1e9
 for(const e of g.entities)if(!e.team&&defs[e.type].hit&&defs[e.type].unit)Object.assign(e,{x:4,z:4})
 Object.assign(g.teams[1],{metal:2000,crystal:2000,nextDrop:0})
 g.teams[1].tech.push('flight')
 g.teams[2].nextDrop=1e9
 return g
}
// Entidad agregada con el mismo formato que usa el juego.
function add(g,type,team,x,z,extra={}){
 const save=g.save(),base=save.entities.find(e=>e.type==='tank'),d=defs[type]
 const id=save.inner.counter++
 save.entities.push({...base,id,type,team,x,z,hp:d.hp,maxHp:d.hp,progress:1,task:'idle',target:null,path:[],queue:[],cool:0,...extra})
 assert.ok(g.load(save))
 return g.entities.find(e=>e.id===id)
}

test('El avión sale de la ciudad rival, reparte los saltos y se va sin explotar',()=>{
 const g=ready(),t=g.teams[1]
 until(g,()=>first(g,'plane',1),5)
 assert.ok(dist(first(g,'plane',1),first(g,'hq',1))<5)
 assert.ok(g.events.some(e=>e.type==='airdrop'&&e.count===levels.normal.drops[2]))
 const [,every,squad]=levels.normal.drops
 assert.ok(t.nextDrop>=every)
 const seen=new Map()
 until(g,()=>{for(const p of list(g,'para',1))seen.has(p.id)||seen.set(p.id,{x:p.x,z:p.z});return seen.size===squad},60)
 const spots=[...seen.values()]
 for(const a of spots)for(const b of spots)if(a!==b)assert.ok(dist(a,b)>=4,'Puntos distintos')
 until(g,()=>!first(g,'plane',1),40)
 assert.ok(!g.events.some(e=>e.type==='destroy'&&e.kind==='plane'))
})

test('Eligen puntos que ninguna defensa alcanza y desde ahí atacan edificios',()=>{
 const g=ready()
 until(g,()=>list(g,'para',1).length===3,60)
 const guards=g.entities.filter(e=>!e.team&&!defs[e.type].unit&&defs[e.type].hit)
 for(const p of list(g,'para',1))for(const w of guards)assert.ok(dist(p,w)>defs[w.type].range+defs.para.radius,'A cubierto de '+w.type)
 until(g,()=>list(g,'para',1).every(p=>!p.fall),15)
 for(const p of list(g,'para',1)){
  const v=g.entities.find(e=>e.id===p.target)
  assert.equal(v.team,0)
  assert.ok(!defs[v.type].unit)
 }
 g.events.length=0
 run(g,4)
 const shots=g.events.filter(e=>e.type==='shot'&&e.weapon==='para')
 assert.ok(shots.length>=3)
 for(const s of shots)assert.ok(!defs[g.entities.find(e=>e.id===s.toId)?.type]?.unit)
 assert.ok(list(g,'para',1).every(p=>p.hp===p.maxHp),'Nadie los ve')
})

test('Una torre no ve ni daña a los que caen lejos y sí a los que caen cerca',()=>{
 for(const [gap,hurt] of [[defs.tower.range+3,false],[8,true]]){
  const g=ready()
  g.teams[1].nextDrop=1e9
  const tower=add(g,'tower',0,50,36)
  const p=add(g,'para',1,50+gap,36,{fall:airborne.fall})
  run(g,5)
  const shot=g.events.some(e=>e.type==='shot'&&e.fromId===tower.id)
  assert.equal(shot,hurt)
  assert.equal(p.hp<p.maxHp,hurt)
 }
})

test('La antiaérea ignora blindados y soldados, y tira a helicópteros, drones y paracaidistas a su alcance',()=>{
 for(const [type,gap,hits] of [['tank',6,false],['soldier',6,false],['gunner',6,false],['heli',6,true],['drone',6,true],['para',6,true],['heli',defs.tower.range+4,false],['para',defs.tower.range+4,false]]){
  const g=ready()
  g.teams[1].nextDrop=1e9
  const tower=add(g,'tower',0,50,36)
  // Inmóvil y sin tirar: un blanco quieto a esa distancia.
  const u=add(g,type,1,50+gap,36,{cool:1e9,rockets:8})
  for(let i=0;i<60;i++){Object.assign(u,{x:50+gap,z:36,path:[]});g.step(.05)}
  const shots=g.events.filter(e=>e.type==='shot'&&e.fromId===tower.id)
  assert.equal(shots.length>0,hits,type+' a '+gap)
  assert.ok(shots.every(s=>s.toId===u.id))
 }
})

test('La antiaérea prefiere lo que vuela y le hace más daño',()=>{
 const g=ready()
 g.teams[1].nextDrop=1e9
 const tower=add(g,'tower',0,50,36)
 const tank=add(g,'tank',1,54,36,{cool:99}),p=add(g,'para',1,59,36,{fall:airborne.fall})
 const before=g.entities.find(e=>e.id===p.id).hp
 g.events.length=0
 g.step(.05)
 const now=id=>g.entities.find(e=>e.id===id)
 assert.equal(now(tank.id).hp,tank.maxHp)
 const bullet=attackPower('tower',g.teams[0])/defs.tower.burst
 assert.ok(Math.abs(before-now(p.id).hp-bullet*airborne.flak)<1e-6)
 assert.ok(aloft(now(p.id))&&!aloft(now(tank.id)))
})

test('Derribar el avión evita los saltos que faltaban',()=>{
 const g=ready()
 until(g,()=>first(g,'para',1),60)
 first(g,'plane',1).hp=0
 g.step(.05)
 assert.ok(g.events.some(e=>e.type==='destroy'&&e.kind==='plane'))
 run(g,20)
 assert.equal(g.events.filter(e=>e.type==='jump').length,1)
})

test('Sin Aeronáutica, sin energía o sin recursos no hay salto',()=>{
 for(const change of [t=>{t.tech=[]},t=>{t.metal=0;t.crystal=0}]){
  const g=ready()
  change(g.teams[1])
  for(const e of g.entities)if(e.team===1&&e.type==='worker')e.hp=0
  run(g,8)
  assert.equal(first(g,'plane',1),undefined)
 }
 const g=ready()
 for(const e of g.entities)if(e.team===1&&defs[e.type].power>0&&e.type!=='hq')e.hp=0
 run(g,8)
 assert.ok(g.teams[1].dark)
 assert.equal(first(g,'plane',1),undefined)
})

test('El RPG pesa en edificios, poco en tropas, y no arrasa las fuentes de energía',()=>{
 for(const [type,factor] of [['barracks',airborne.siege],['wind',airborne.siege],['tank',airborne.soft]]){
  const g=ready()
  g.teams[1].nextDrop=1e9
  const v=add(g,type,0,50,36)
  const p=add(g,'para',1,50,42)
  Object.assign(g.entities.find(e=>e.id===p.id),{task:'attack',target:v.id})
  const before=v.hp
  const live=g.entities.find(e=>e.id===v.id)
  g.step(.05)
  assert.ok(Math.abs(before-live.hp-defs.para.hit*factor)<1e-6,type)
 }
})

test('Sin cohetes se repliegan y dejan de atacar',()=>{
 const g=ready()
 until(g,()=>list(g,'para',1).length===3,60)
 let shots=0
 for(let i=0;i<2400;i++){g.step(.05);shots+=g.events.filter(e=>e.type==='shot'&&e.weapon==='para').length;g.events.length=0}
 assert.equal(shots,3*airborne.rockets)
 for(const p of list(g,'para',1))assert.ok(p.task==='move'&&!p.rockets)
 until(g,()=>!list(g,'para',1).length,90)
 assert.ok(!g.events.some(e=>e.type==='destroy'&&e.kind==='para'))
})

test('No ocupan plazas rivales y la partida se guarda en pleno salto',()=>{
 const g=ready(),pop=g.teams[1].pop
 until(g,()=>first(g,'para',1)?.fall<4,60)
 const copy=createGame()
 assert.ok(copy.load(JSON.parse(JSON.stringify(g.save()))))
 run(g,60);run(copy,60)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 assert.ok(g.teams[1].pop<=64&&pop>=0)
 const units=g.entities.filter(e=>e.team===1&&defs[e.type].unit&&!defs[e.type].raid).length
 assert.equal(g.teams[1].pop,units)
})

test('Solo las explosiones llevan fuerza para hacer volar a los caídos',()=>{
 const cause=(killer,victim,extra={})=>{
  const g=ready()
  g.teams[1].nextDrop=1e9
  add(g,killer,0,50,36,extra)
  const u=add(g,victim,1,56,36,{hp:1,cool:1e9})
  for(let i=0;i<400;i++){
   g.step(.05)
   const e=g.events.find(e=>e.type==='destroy'&&e.fromId===u.id)
   if(e)return e.from
  }
 }
 assert.equal(cause('tank','tank').blast,undefined)
 assert.equal(cause('gunner','soldier').blast,blasts.mortar)
 assert.ok(blasts.missile>blasts.mine&&blasts.mine>blasts.mortar)
})
