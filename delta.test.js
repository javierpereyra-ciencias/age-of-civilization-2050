import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={hash:'#delta'}
const {createGame,defs,infantry}=await import('./sim.js')
const {delta,water,river,halfWidth,blocked,crossings,waterSound}=await import('./world.js')
const units=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team)=>units(g,type,team)[0]
const squad=g=>g.entities.filter(e=>!e.team&&infantry.includes(e.type))
const bridges=g=>units(g,'bridge',-1)
const order=(g,group,p,via)=>assert.equal(g.order(group.map(e=>e.id),p.x,p.z,p.id,via),undefined)
function until(g,condition,seconds,check=()=>{}){
 for(let i=0;i<seconds*20&&!condition()&&g.winner===null;i++){
  g.step(.05)
  check()
 }
 assert.ok(condition(),'No se cumplió '+condition+' en '+seconds+' s')
}

test('El ambiente del Delta sigue los canales, las dos costas y ambas islas',()=>{
 for(const z of [52,80,108]){
  for(const sign of [-1,1]){
   const bank=river(z)+sign*halfWidth(z),x=bank-sign*.1
   assert.deepEqual(waterSound(x,z),{x,z,calm:true})
   const source=waterSound(bank+sign*2,z)
   assert.ok(source.calm&&water(source.x,source.z))
   assert.ok(Math.hypot(source.x-bank-sign*2,source.z-z)<=2.01)
  }
  if(z===80)continue
  for(const [x,v,limit] of [[80,z,9.01],[72,z,1.01],[88,z,1.01],[80,z+13,1.01],[80,z-13,1.01]]){
   const source=waterSound(x,v)
   assert.ok(source.calm&&water(source.x,source.z))
   assert.ok(Math.hypot(source.x-x,source.z-v)<=limit)
  }
 }
})

test('Delta tiene dos islas rodeadas de agua, tres puentes y lanchas de reemplazo',()=>{
 const g=createGame(),team=g.teams[0]
 assert.ok(delta)
 for(const z of [52,108]){
  assert.ok(!water(80,z)&&!blocked(80,z))
  for(const [x,y] of [[68,z],[92,z],[80,z-17],[80,z+17]])assert.ok(water(x,y)&&blocked(x,y))
 }
 assert.equal(bridges(g).length,3)
 for(const z of crossings){
  const b=bridges(g).find(e=>e.z===z)
  assert.ok(b.hp===b.maxHp&&b.hp>0)
  assert.ok(water(b.x,z)&&!blocked(b.x,z))
 }
 const {metal,crystal,pop}=team
 assert.equal(units(g,'boat').length,1)
 assert.equal(g.buyBoat(),undefined)
 assert.equal(team.metal,metal-defs.boat.metal)
 assert.equal(team.crystal,crystal-defs.boat.crystal)
 g.step(.05)
 assert.equal(team.pop,pop+1)
 const boats=units(g,'boat')
 assert.equal(boats.length,2)
 for(const b of boats)assert.ok(water(b.x,b.z))
 assert.notDeepEqual([boats[0].x,boats[0].z],[boats[1].x,boats[1].z])
})

function board(g,boat,troops){
 order(g,troops,boat)
 until(g,()=>boat.cargo.length===troops.length,20)
 assert.deepEqual(new Set(boat.cargo),new Set(troops))
 assert.ok(!troops.some(e=>g.entities.includes(e)))
}
function sail(g,boat,x,z){
 order(g,[boat],{x,z})
 until(g,()=>boat.task==='idle',40,()=>{
  assert.ok(water(boat.x,boat.z),'La lancha tocó tierra en '+boat.x+', '+boat.z)
 })
}
for(const z of [52,108])test('Embarcar, pasar por la isla de z='+z+' y desembarcar en la costa rival',()=>{
 const g=createGame(),boat=first(g,'boat'),troops=squad(g)
 const initial=g.teams[0].pop
 assert.equal(troops.length,defs.boat.capacity)
 assert.ok(g.unload(boat.id))
 board(g,boat,troops)
 sail(g,boat,80,70)
 assert.ok(g.unload(boat.id),'No se puede desembarcar en medio del río')
 assert.equal(boat.cargo.length,troops.length)
 sail(g,boat,80,z)
 assert.equal(g.unload(boat.id),undefined)
 assert.equal(boat.cargo.length,0)
 for(const e of troops){
  assert.ok(g.entities.includes(e)&&!water(e.x,e.z)&&!blocked(e.x,e.z))
  assert.ok(Math.hypot((e.x-80)/9,(e.z-z)/14)<=1)
 }
 board(g,boat,troops)
 sail(g,boat,110,z)
 assert.equal(g.unload(boat.id),undefined)
 assert.deepEqual(new Set(squad(g)),new Set(troops))
 for(const e of troops)assert.ok(e.x>=river(e.z)+halfWidth(e.z)&&!blocked(e.x,e.z))
 g.step(.05)
 assert.equal(g.teams[0].pop,initial)
 order(g,troops,{x:110,z})
 until(g,()=>troops.every(e=>e.x>=107),12)
})

test('Derribar el puente central obliga a recalcular una orden terrestre en curso',()=>{
 const g=createGame(),center=bridges(g).find(e=>e.z===80)
 const heli=first(g,'heli'),tank=first(g,'tank')
 order(g,[heli],center)
 until(g,()=>center.hp<=center.maxHp/2,20)
 order(g,[tank],{x:105,z:80},80)
 g.step(.05)
 assert.ok(tank.path.some(p=>p.x>70&&Math.abs(p.z-80)<=3))
 until(g,()=>!g.entities.includes(center),20)
 assert.equal(bridges(g).length,2)
 assert.ok(g.events.some(e=>e.type==='destroy'&&e.kind==='bridge'))
 let detour=false
 until(g,()=>tank.x>=102,75,()=>{
  if(!water(tank.x,tank.z))return
  assert.ok(bridges(g).some(b=>Math.abs(b.z-tank.z)<=3),'El blindado usó un cruce destruido')
  detour=true
 })
 assert.ok(detour)
 assert.equal(bridges(createGame()).length,3,'Reiniciar restaura los puentes')
})

test('En el derrumbe se pierde el blindado sobre el puente pero se salva la lancha que está debajo',()=>{
 const g=createGame(),boat=first(g,'boat'),tank=first(g,'tank'),heli=first(g,'heli')
 const center=bridges(g).find(e=>e.z===80)
 const p={x:center.x,z:center.z}
 order(g,[tank],p)
 sail(g,boat,p.x,p.z)
 until(g,()=>tank.task==='idle',25)
 assert.ok(water(tank.x,tank.z)&&Math.abs(tank.z-center.z)<=3)
 assert.ok(water(boat.x,boat.z)&&Math.abs(boat.z-center.z)<=3)
 order(g,[heli],center)
 until(g,()=>!g.entities.includes(center),25)
 assert.ok(!g.entities.includes(tank))
 assert.ok(g.entities.includes(boat)&&g.entities.includes(heli))
 sail(g,boat,80,70)
 assert.ok(Math.abs(boat.z-70)<1)
})

test('Con los tres puentes caídos el blindado no cruza pero la infantería sí puede desembarcar',()=>{
 const g=createGame(),heli=first(g,'heli'),tank=first(g,'tank')
 for(const b of bridges(g)){
  order(g,[heli],b)
  until(g,()=>!g.entities.includes(b),35)
 }
 assert.equal(bridges(g).length,0)
 const boat=first(g,'boat'),troops=squad(g)
 board(g,boat,troops)
 sail(g,boat,110,70)
 assert.equal(g.unload(boat.id),undefined)
 assert.ok(troops.every(e=>e.x>river(e.z)+halfWidth(e.z)-.01))
 g.order([tank.id],105,80)
 for(let i=0;i<800;i++){
  g.step(.05)
  assert.ok(tank.x<=river(tank.z)-halfWidth(tank.z))
 }
})

test('Victoria por órdenes públicas después de cortar todos los puentes',()=>{
 const g=createGame(),hq=first(g,'hq'),architect=first(g,'architect'),team=g.teams[0]
 const attackers=new Set()
 // El helicóptero inicial corta las tres rutas mientras la base prepara la aviación.
 const plan=[
  ['lab',35,68],['house',29,68],['wind',24,68],['house',19,67],
  ['wind',16,80],['wind',15,73],['wind',26,91],['house',34,93],['wind',16,92]
 ]
 for(let i=0;i<500&&g.winner===null;i++){
  const bridge=bridges(g)[0],heli=first(g,'heli')
  if(bridge&&!heli.target)order(g,[heli],bridge)
  if(i<3||i===24||i===25)g.train(hq.id,'worker')
  for(const e of units(g,'worker')){
   if(e.task!=='idle')continue
   const crystal=units(g,'worker').filter(w=>w.resource==='crystal').length
   order(g,[e],first(g,crystal<3?'crystal':'metal',-1))
  }
  if(plan.length&&architect.task==='idle'&&!g.build(architect.id,...plan[0]))plan.shift()
  const lab=first(g,'lab'),factory=first(g,'factory')
  const upgrade=['auto','grid','weapons','advanced','shield'].find(t=>!team.tech.includes(t))
  if(upgrade&&lab?.progress===1&&!lab.queue.length)g.research(lab.id,upgrade)
  if(i>=80&&factory&&!factory.queue.length)g.train(factory.id,'drone')
  if(!bridge)for(const e of g.entities){
   if(e.team>0&&e.target===hq.id&&e.x<55&&defs[e.type].air)attackers.add(e.team)
  }
  if(i>=275&&i%4===0){
   assert.equal(bridges(g).length,0)
   order(g,units(g,'drone'),first(g,'hq',1)??first(g,'hq',2))
  }
  for(let j=0;j<20;j++)g.step(.05)
 }
 assert.equal(bridges(g).length,0)
 assert.deepEqual(attackers,new Set([1,2]),'Los dos rivales deben poder atacar por aire')
 assert.equal(g.winner,0)
})
