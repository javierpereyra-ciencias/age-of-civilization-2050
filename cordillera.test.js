import test from 'node:test'
import assert from 'node:assert/strict'

// El juego selecciona el escenario al evaluar los módulos, como en el HTML autónomo.
globalThis.location={hash:'#cordillera'}
const {createGame,defs}=await import('./sim.js')
const {size,river,bridge,blocked,crossings}=await import('./world.js')
const first=(g,type,team=0)=>g.entities.find(e=>e.type===type&&e.team===team)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const step=.05

test('El espacio transitable crece al menos 70 % incluso descontando montañas y río',async()=>{
 const count=world=>{
  let cells=0
  for(let x=1;x<world.size;x++)for(let z=1;z<world.size;z++)if(!world.blocked(x,z))cells++
  return cells
 }
 const current=globalThis.location
 try{
  globalThis.location={hash:'#valle'}
  const valley=await import('./world.js?valle')
  assert.equal(valley.size,120)
  assert.ok(count({size,blocked})>=1.7*count(valley))
 }finally{globalThis.location=current}
})

test('Cordillera abre el mapa ampliado, con ambas materias primas en cada base',()=>{
 const g=createGame()
 assert.equal(size,160)
 assert.deepEqual(crossings,[24,80,136])
 const bases=[[29,80],[128,33],[128,127]]
 const stock=g.teams.map(t=>[t.metal,t.crystal])
 for(const [team,coords] of bases.entries()){
  const hq=first(g,'hq',team)
  assert.deepEqual([hq.x,hq.z],coords)
  for(const type of ['metal','crystal']){
   const near=g.entities.find(e=>e.team===-1&&e.type===type&&distance(hq,e)<16)
   assert.ok(near?.amount>0,type+' de equipo '+team)
  }
 }
 for(const e of g.entities){
  assert.ok(e.x>=0&&e.z>=0&&e.x<=size&&e.z<=size)
  if(!defs[e.type].air)assert.ok(!blocked(e.x,e.z),e.type+' en '+e.x+','+e.z)
 }
 // Antes del primer gasto rival los tres centros deben recibir recursos.
 g.step(2.9)
 for(const [i,t] of g.teams.entries()){
  assert.ok(t.metal>stock[i][0]&&t.crystal>stock[i][1],'Extracción en equipo '+i)
 }
 assert.equal(g.train(first(g,'factory').id,'tank'),undefined)
 g.step(20)
 assert.equal(g.entities.filter(e=>e.type==='tank'&&e.team===0).length,3)
})

test('Los límites físicos y las zonas de construcción abarcan las 160 unidades',()=>{
 const g=createGame(),a=first(g,'architect')
 for(const [x,z] of [[-1,80],[161,80],[80,-1],[80,161]]){
  assert.ok(blocked(x,z))
  assert.match(g.canBuild(a.id,'barracks',x,z),/Fuera del mapa/)
 }
 for(const z of crossings){
  assert.ok(bridge(z))
  assert.ok(!blocked(river(z),z))
  assert.match(g.canBuild(a.id,'barracks',river(z),z),/puente/i)
  for(const side of [-1,1]){
   const deposits=g.entities.filter(e=>e.team===-1&&Math.abs(e.z-z)<10&&Math.abs(e.x-river(z)-side*14)<3)
   assert.deepEqual(new Set(deposits.map(e=>e.type)),new Set(['metal','crystal']))
  }
 }
 for(const z of [52,108]){
  assert.ok(!bridge(z))
  assert.ok(blocked(river(z),z))
 }
 const heli=first(g,'heli')
 assert.equal(g.order([heli.id],180,-5),undefined)
 assert.deepEqual(heli.dest,{x:159,z:1})
 assert.equal(g.order([heli.id],-5,180),undefined)
 assert.deepEqual(heli.dest,{x:1,z:159})
 g.step(19)
 assert.ok(distance(heli,{x:1,z:159})<1)
})

for(const z of crossings)test('Un blindado sale de Austral y cruza el puente de z='+z+' en ambos sentidos',()=>{
 const g=createGame(),tank=first(g,'tank'),heli=first(g,'heli')
 // El mismo destino en los tres casos fuerza al navegador a respetar el desvío.
 function move(goal,side){
  assert.equal(g.order([tank.id],goal.x,goal.z,null,z),undefined)
  assert.equal(tank.via.x,Math.round(river(z))+side*4)
  assert.equal(tank.via.z,z)
  let inside=false
  for(let i=0;i<1500&&tank.task==='move';i++){
   g.step(step)
   if(Math.abs(tank.x-river(tank.z))<3){
    assert.ok(bridge(tank.z)&&Math.abs(tank.z-z)<=3,'Cruzó fuera del puente esperado')
    inside=true
   }
  }
  assert.ok(distance(tank,goal)<2,'Llegada a '+goal.x+','+goal.z+' desde '+tank.x+','+tank.z)
  assert.ok(inside&&!tank.via)
 }
 assert.equal(g.order([heli.id],96,77,null,z),undefined)
 assert.ok(!heli.via)
 move({x:96,z:80},1)
 assert.ok(distance(heli,{x:96,z:77})<1)
 move({x:58,z:80},-1)
})

test('La hidroeléctrica necesita la orilla, y el arquitecto llega y la pone en marcha',()=>{
 const g=createGame(),a=first(g,'architect')
 assert.match(g.canBuild(a.id,'hydro',35,70),/orilla/i)
 const z=128
 assert.equal(g.build(a.id,'hydro',river(z)-9,z),undefined)
 g.step(50)
 const hydro=first(g,'hydro')
 assert.equal(hydro.progress,1)
 assert.equal(hydro.mw,defs.hydro.power)
})

for(const team of [1,2])test('La fuerza terrestre inicial llega hasta la capital del equipo '+team,()=>{
 const g=createGame(),base=first(g,'hq',team)
 const armor=g.entities.filter(e=>e.team===0&&e.type==='tank')
 const z=team===1?24:136
 assert.equal(g.order(armor.map(e=>e.id),base.x,base.z,base.id,z),undefined)
 assert.ok(armor.every(e=>e.via.z===z&&e.target===base.id))
 let crossed=false,arrived=false
 for(let i=0;i<1600&&!arrived;i++){
  g.step(step)
  crossed ||= armor.some(e=>e.x>river(e.z)+5)
  arrived ||= armor.some(e=>e.hp>0&&distance(e,base)<17)
 }
 assert.ok(crossed&&arrived,'No llegó al entorno de la capital')
})

test('Los dos rivales investigan y alcanzan Austral por los tres pasos en sucesivas oleadas',()=>{
 const g=createGame(),hq=first(g,'hq'),shots=new Map(),routes=new Set()
 // Mide las oleadas por tierra. Los saltos sobre una ciudad sin jugador se prueban aparte.
 for(const t of g.teams)t.nextDrop=1e9
 for(let i=0;i<18000&&g.winner===null;i++){
  // La capital resiste hasta que llegue la tercera oleada; después puede caer.
  if(routes.size<3)hq.hp=hq.maxHp
  g.step(step)
  for(const e of g.entities){
   if(e.team<=0||e.target!==hq.id||defs[e.type].air||Math.abs(e.x-river(e.z))>=1)continue
   // Medio paso de margen: la separación entre unidades se redondea a la casilla del tablero.
   const crossing=crossings.find(z=>Math.abs(z-e.z)<=3.5)
   assert.ok(crossing,'Un atacante terrestre cruzó fuera de un puente')
   routes.add(crossing)
  }
  for(const e of g.events){
   if(e.type==='shot'&&e.team>0&&e.x<river(e.z)-5&&!shots.has(e.team))shots.set(e.team,g.time)
  }
  g.events.length=0
 }
 for(const team of [1,2]){
  assert.ok(g.teams[team].tech.length>0)
  assert.ok(shots.has(team),'El rival '+team+' no combatió en la orilla de Austral')
 }
 assert.deepEqual(routes,new Set(crossings))
 assert.equal(g.winner,-1)
})

test('Austral puede ganar en Cordillera mediante órdenes públicas',()=>{
 const g=createGame(),architect=first(g,'architect')
 const count=type=>g.entities.filter(e=>e.team===0&&e.type===type).length
 // Economía, tres torretas contra los blindados y ataques de a diez, que también rinden con neblina. La antiaérea no frena tropas.
 for(let i=0;i<600&&g.winner===null;i++){
  if(i===34)assert.equal(g.build(architect.id,'wind',24,68),undefined)
  if(i===54)assert.equal(g.build(architect.id,'lab',35,68),undefined)
  const hq=first(g,'hq'),engineer=first(g,'engineer'),lab=first(g,'lab'),factory=first(g,'factory')
  if(engineer&&engineer.task!=='build'&&count('turret')<Math.min(3,1+Math.floor(i/50)))
   [[36,82],[36,76],[37,87]].some(([x,z])=>!g.build(engineer.id,'turret',x,z))
  const upgrade=['weapons','advanced','auto'].find(key=>!g.teams[0].tech.includes(key))
  if(upgrade&&lab?.progress===1&&!lab.queue.length)g.research(lab.id,upgrade)
  if(hq&&!hq.queue.length&&count('worker')<7)g.train(hq.id,'worker')
  if(hq&&!hq.queue.length&&!engineer)g.train(hq.id,'engineer')
  if(i>45&&factory&&!factory.queue.length)g.train(factory.id,'tank')
  if(i>=172&&i%4===0){
   const target=first(g,'hq',1)??first(g,'hq',2)
   const army=g.entities.filter(e=>e.team===0&&defs[e.type].unit&&defs[e.type].hit)
   if(army.length>=10)assert.equal(g.order(army.map(e=>e.id),target.x,target.z,target.id),undefined)
  }
  // Los rivales hackean vehículos desde los 6 minutos: Austral usa la misma herramienta.
  if(g.hijack(null,1))g.hijack(null,2)
  for(let j=0;j<20;j++)g.step(step)
 }
 assert.ok(g.teams[0].tech.includes('advanced'))
 assert.equal(g.winner,0)
})
