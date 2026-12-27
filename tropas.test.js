import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,techs,attackPower,isSource,sourceDamage,powerDelay,skies,calmTime,hammerHeal,infantry} from './sim.js'
import {targets} from './targets.js'
import {blocked,river} from './world.js'

const units=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team)=>units(g,type,team)[0]
function until(g,condition,seconds=40){
  for(let step=0;step<seconds*20&&!condition();step++)g.step(.05)
  assert.ok(condition(),'No se cumplió la condición en '+seconds+' segundos simulados')
}
test('Un minero nuevo elige solo el yacimiento y suma recursos',()=>{
  const g=createGame(),hq=first(g,'hq'),known=new Set(units(g,'worker').map(e=>e.id))
  assert.ok(!defs.truck&&!defs.factory.options.includes('truck'))
  Object.assign(g.teams[0],{metal:1000,crystal:0})
  assert.equal(g.recruit('worker',3).made,3)
  until(g,()=>units(g,'worker').length===6,30)
  g.step(1)
  const fresh=units(g,'worker').filter(e=>!known.has(e.id))
  assert.ok(fresh.every(e=>e.task==='gather'))
  // Parten dos en metal y uno en cristal: el tercero nuevo va al cristal.
  assert.deepEqual(fresh.map(e=>e.resource),['metal','metal','crystal'])
  const before=fresh.map(e=>g.entities.find(v=>v.id===e.target).amount)
  until(g,()=>fresh.every((e,i)=>g.entities.find(v=>v.id===e.target).amount<before[i]),30)
})

test('El minero respeta las órdenes y cambia de recurso si se agota',()=>{
  const g=createGame(),[miner]=units(g,'worker')
  g.order([miner.id],null,null)
  g.step(3)
  assert.equal(miner.task,'idle','Detenido se queda quieto')
  g.order([miner.id],30,62)
  until(g,()=>miner.task==='idle',30)
  g.step(3)
  assert.equal(miner.task,'idle','Trasladado se queda en su lugar')
  const crystal=first(g,'crystal',-1)
  g.order([miner.id],crystal.x,crystal.z,crystal.id)
  g.step(.05)
  for(const e of units(g,'crystal',-1))e.hp=0
  until(g,()=>miner.task==='gather'&&miner.resource==='metal',5)
})

test('Laboratorio exige las etapas en orden y la potencia mejora también en combate',()=>{
  const g=createGame(),t=g.teams[0],hq=first(g,'hq')
  assert.equal(g.train(hq.id,'soldier'),undefined)
  assert.equal(g.build(first(g,'architect').id,'lab',28,48),undefined)
  until(g,()=>first(g,'lab')?.progress===1&&first(g,'soldier'))
  const lab=first(g,'lab'),s=first(g,'soldier')
  assert.ok(g.research(lab.id,'advanced'))
  for(const [key,factor] of [['weapons',1.2],['advanced',1.4]]){
    until(g,()=>t.metal>=techs[key].metal&&t.crystal>=techs[key].crystal,70)
    assert.equal(g.research(lab.id,key),undefined)
    assert.ok(g.research(lab.id,key))
    until(g,()=>t.tech.includes(key),90)
    for(const type of ['soldier','tank','heli','drone','tower','turret']){
      assert.ok(Math.abs(attackPower(type,t)-defs[type].hit*factor)<1e-6,type)
      assert.equal(attackPower(type,{tech:[]}),defs[type].hit)
    }
    assert.equal(attackPower('hq',t),defs.hq.hit)
    assert.equal(attackPower('worker',t),0)
  }
  // Aislamos un disparo real lejos de la base, sin otros aliados en alcance.
  const target=first(g,'tank',1)
  Object.assign(s,{x:16,z:30,cool:0})
  Object.assign(target,{x:18,z:30})
  const before=target.hp
  assert.equal(g.order([s.id],target.x,target.z,target.id),undefined)
  g.step(.05)
  assert.ok(Math.abs(before-target.hp-attackPower('soldier',t)/defs.soldier.burst)<1e-6,'Primera bala')
  // La ráfaga completa suma el daño nominal y después hay una pausa sin disparos.
  for(let i=0;i<5;i++)g.step(.05)
  assert.ok(Math.abs(before-target.hp-attackPower('soldier',t))<1e-6,'Ráfaga completa')
  for(let i=0;i<8;i++)g.step(.05)
  assert.ok(Math.abs(before-target.hp-attackPower('soldier',t))<1e-6,'Pausa')
})

test('Ambas IA combinan infantería y blindados e investigan los dos niveles a paso del juego',()=>{
  const g=createGame(),capital=first(g,'hq')
  const deployed=team=>new Set(g.entities.filter(e=>e.team===team&&e.task==='attack'&&e.target===capital.id).map(e=>e.type))
  for(const team of [1,2]){
    until(g,()=>deployed(team).size>0,150)
    assert.ok(deployed(team).has('soldier'))
    assert.ok(deployed(team).has('tank'))
  }
  until(g,()=>g.teams.slice(1).every(t=>t.tech.includes('advanced')),100)
  for(const {tech} of g.teams.slice(1)){
    assert.ok(tech.includes('weapons'))
    assert.ok(tech.indexOf('weapons')<tech.indexOf('advanced'))
  }
})
test('Los rivales forman lejos de la fábrica entre oleadas',()=>{
  const g=createGame()
  while(g.time<240)g.step(.05)
  for(const team of [1,2]){
    const factory=g.entities.find(e=>e.team===team&&e.type==='factory')
    const army=g.entities.filter(e=>e.team===team&&defs[e.type].unit&&defs[e.type].hit&&e.task==='idle')
    assert.ok(army.length>=3)
    for(const u of army)assert.ok(Math.hypot(u.x-factory.x,u.z-factory.z)>8,u.type+' '+u.x+','+u.z)
    for(const a of army)for(const b of army)if(a!==b&&!defs[a.type].air&&!defs[b.type].air)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1.5)
  }
})

test('Sin fuentes el rival queda a oscuras y no se recupera; Austral puede reconstruir',()=>{
  const g=createGame(),t=g.teams[1]
  while(g.time<200)g.step(.05)
  const sources=()=>g.entities.filter(e=>e.team===1&&isSource(e.type))
  assert.equal(t.sources,sources().length)
  // Una sola fuente en pie permite que el rival siga activo.
  sources().slice(1).forEach(e=>{e.hp=0})
  g.step(.05)
  assert.equal(t.dark,false)
  assert.ok(t.rate>0)
  assert.ok(g.events.some(e=>e.type==='energy'&&e.team===1&&e.left===1))
  sources().forEach(e=>{e.hp=0})
  g.step(.05);g.step(.05)
  assert.equal(t.dark,true)
  assert.equal(t.rate,0)
  assert.equal(g.events.filter(e=>e.type==='blackout'&&e.team===1).length,1)
  const tech=t.tech.length,queue=first(g,'factory',1).queue[0]?.progress
  const buildings=g.entities.filter(e=>e.team===1&&!defs[e.type].unit).length
  Object.assign(t,{metal:5000,crystal:5000})
  for(let i=0;i<1200&&g.winner===null;i++)g.step(.05)
  assert.equal(t.dark,true)
  assert.equal(sources().length,0)
  assert.equal(t.tech.length,tech)
  assert.equal(first(g,'factory',1).queue[0]?.progress??0,queue??0)
  assert.ok(g.entities.filter(e=>e.team===1&&!defs[e.type].unit).length<=buildings)

  const h=createGame(),own=h.teams[0]
  h.entities.filter(e=>!e.team&&isSource(e.type)).forEach(e=>{e.hp=0})
  h.step(.05);h.step(.05)
  assert.equal(own.dark,true)
  assert.equal(h.build(first(h,'architect').id,'solar',28,48),undefined)
  h.step(20)
  assert.equal(own.dark,false)
  assert.ok(own.rate>0)
})

test('Una torre sin energía no dispara',()=>{
  const g=createGame()
  until(g,()=>first(g,'tower',1)?.progress===1,150)
  const tower=first(g,'tower',1),u=first(g,'heli')
  g.entities.filter(e=>e.team===1&&(isSource(e.type)||defs[e.type].unit)).forEach(e=>{e.hp=0})
  g.step(.05);g.step(.05);g.events.length=0
  Object.assign(u,{x:tower.x+6,z:tower.z+6})
  tower.cool=0
  g.step(1)
  assert.ok(!g.events.some(e=>e.type==='shot'&&e.fromId===tower.id))
})

test('Las fuentes son frágiles y el rival tarda en reponerlas',()=>{
  const g=createGame(),u=first(g,'tank'),v=first(g,'wind',1),t=g.teams[1]
  g.entities.filter(e=>e.team===1&&defs[e.type].hit&&e.type!=='hq').forEach(e=>{e.hp=0})
  Object.assign(u,{x:v.x-6,z:v.z,cool:0})
  const before=v.hp
  g.order([u.id],v.x,v.z,v.id)
  g.step(.05)
  assert.ok(Math.abs(before-v.hp-defs.tank.hit*1.4*sourceDamage)<1e-6)
  v.hp=0;g.step(.05)
  const lost=g.time
  u.hp=0
  // Con recursos y demanda de sobra, no levanta otra fuente hasta que vence el bloqueo.
  Object.assign(t,{metal:5000,crystal:5000})
  while(g.time<lost+powerDelay-.1){g.step(.05);assert.equal(t.sources,1)}
  until(g,()=>t.sources>1,90)
})

test('Cada oficio hace solo su tarea',()=>{
  const g=createGame(),miner=first(g,'worker'),a=first(g,'architect'),e=first(g,'engineer'),m=first(g,'metal',-1)
  assert.ok(g.build(miner.id,'barracks',28,48))
  assert.ok(g.build(a.id,'tower',28,48))
  assert.ok(g.build(e.id,'barracks',28,48))
  g.order([a.id,e.id],m.x,m.z,m.id)
  assert.ok(a.task!=='gather'&&e.task!=='gather')
  assert.equal(g.build(a.id,'barracks',28,48),undefined)
  assert.equal(g.build(e.id,'tower',35,62),undefined)
  until(g,()=>g.entities.filter(b=>!b.team&&!defs[b.type].unit).every(b=>b.progress===1),40)
})

test('La fábrica necesita un ingeniero y él vuelve solo al taller',()=>{
  const g=createGame(),f=first(g,'factory'),e=first(g,'engineer')
  g.order([e.id],30,75)
  assert.equal(g.train(f.id,'tank'),undefined)
  g.step(15)
  assert.equal(f.queue[0].progress,0,'Con orden de traslado se queda donde lo mandaron')
  g.order([e.id],f.x,f.z,f.id)
  until(g,()=>units(g,'tank').length===3,30)
  assert.equal(g.train(f.id,'tank'),undefined)
  until(g,()=>units(g,'tank').length===4,30)
  e.hp=0
  g.train(f.id,'tank')
  g.step(20)
  assert.equal(units(g,'tank').length,4)
})

test('El arquitecto repara a golpes, con tiempo y nunca bajo fuego',()=>{
  const g=createGame(),barracks=first(g,'barracks')
  g.step(.1);g.events.length=0
  barracks.hp-=90;barracks.hitAt=g.time
  const start=barracks.hp
  g.step(calmTime-1)
  assert.equal(barracks.hp,start)
  let last=barracks.hp,strikes=0
  until(g,()=>{
    if(barracks.hp>last){strikes++;assert.ok(barracks.hp-last<=hammerHeal+1e-6);last=barracks.hp}
    return barracks.hp===barracks.maxHp
  },40)
  assert.equal(strikes,Math.ceil(90/hammerHeal))
  assert.ok(g.events.some(e=>e.type==='hammer'))
})

test('Los rivales no reparan fuentes ni trabajan a oscuras',()=>{
  const g=createGame(),wind=first(g,'wind',1),barracks=first(g,'barracks',1)
  wind.hp-=60;g.step(40)
  assert.equal(wind.hp,wind.maxHp-60)
  g.entities.filter(e=>e.team===1&&isSource(e.type)).forEach(e=>{e.hp=0})
  g.step(.1);barracks.hp-=60
  g.step(40)
  assert.equal(barracks.hp,barracks.maxHp-60)
})

test('El clima cambia, depende de la semilla y afecta la energía',()=>{
  // Sin tropas ni edificios de más, la partida solo avanza el reloj y es rápida.
  const quiet=seed=>{
    const g=createGame(seed)
    g.entities.filter(e=>e.type!=='hq'&&(e.team>0||defs[e.type].unit)).forEach(e=>{e.hp=0})
    g.entities.filter(e=>e.team===2).forEach(e=>{e.hp=0})
    g.teams[1].metal=g.teams[1].crystal=0
    return g
  }
  const run=seed=>{
    const g=quiet(seed),seen=[]
    for(let i=0;i<900;i++){g.step(1);if(seen.at(-1)!==g.weather.kind)seen.push(g.weather.kind)}
    return seen
  }
  const a=run(0)
  assert.deepEqual(a,run(0))
  assert.notDeepEqual(a,run(1))
  assert.equal(a[0],'despejado')
  assert.ok(['lluvia','tormenta','viento','nublado'].every(k=>[...a,...run(1)].includes(k)))
  for(let i=1;i<a.length;i++)assert.ok(skies[a[i-1]].next.includes(a[i]))
  const g=quiet(0),solar=first(g,'solar'),wind=first(g,'wind')
  g.step(.05)
  assert.equal(solar.mw,34)
  while(!(g.weather.cloud>.5&&g.day>.9)&&g.time<900)g.step(.5)
  assert.ok(solar.mw<34*.75)
  assert.ok(wind.mw>0)
})

test('El artillero pega lejos, y más a los edificios',()=>{
  const g=createGame(),hq=first(g,'hq')
  assert.equal(g.train(hq.id,'gunner'),undefined)
  until(g,()=>first(g,'gunner'),40)
  const u=first(g,'gunner'),v=first(g,'barracks',1)
  assert.ok(infantry.includes('gunner')&&defs.gunner.range>defs.tank.range)
  g.entities.filter(e=>e.team===1&&(defs[e.type].unit||e.type==='hq')).forEach(e=>{e.x=5;e.z=115})
  Object.assign(u,{x:v.x+9,z:v.z,cool:0})
  const before=v.hp
  g.order([u.id],v.x,v.z,v.id)
  g.step(1)
  assert.ok(u.setup>0&&u.setup<1&&v.hp===before,'Primero despliega el mortero')
  until(g,()=>v.hp<before,4)
  assert.ok(Math.abs(before-v.hp-defs.gunner.hit*1.4)<1e-6)
})

test('Reclutar varios y saber qué falta',()=>{
  const g=createGame(),t=g.teams[0],ids=key=>g.needs(key).map(n=>n.id)
  Object.assign(t,{metal:250,crystal:125})
  assert.deepEqual(ids('tank'),[])
  let r=g.recruit('tank',5)
  assert.equal(r.made,2)
  assert.deepEqual(r.needs.map(n=>n.id),['metal'])
  assert.equal(r.needs[0].short,'−65 metal')
  assert.deepEqual(ids('heli'),['tech','metal'])
  assert.match(g.needs('heli')[0].text,/laboratorio.*Automatización.*Aeronáutica/)
  Object.assign(t,{metal:5000,crystal:5000})
  r=g.recruit('tank',5)
  assert.equal(r.made,3)
  assert.ok(r.needs.some(n=>n.id==='queue'))
  // El centro cívico y el complejo militar se reparten los pedidos: cinco cada uno.
  assert.equal(g.recruit('gunner',12).made,10)
  assert.ok(ids('soldier').includes('queue'))
  // Los pedidos en cola cuentan para el límite: 8 unidades, 5 blindados y 10 artilleros.
  t.cap=23
  assert.ok(ids('soldier').includes('room'))
  first(g,'engineer').hp=0;g.step(.05)
  assert.ok(g.needs('tank').some(n=>n.id==='engineer'&&n.soft))
  first(g,'factory').hp=0;g.step(.05)
  assert.ok(ids('tank').includes('maker'))
})

test('Una unidad sobre el borde de un edificio puede salir',()=>{
  const g=createGame(),u=first(g,'tank')
  Object.assign(u,{x:24.57,z:63.42})
  assert.equal(g.order([u.id],20,61),undefined)
  until(g,()=>Math.hypot(u.x-20,u.z-61)<1,15)
})

test('La lista de objetivos incluye la eólica y la orden no se desvía',()=>{
  const g=createGame(),squad=g.entities.filter(e=>!e.team&&e.type==='tank')
  first(g,'hq').maxHp=first(g,'hq').hp=1e9
  const list=targets(g,squad[0]),wind=list.find(o=>o.type==='wind'&&o.team===1)
  assert.ok(wind.source&&list[0].source)
  assert.deepEqual([...new Set(list.map(o=>o.team))],[1,2])
  const v=g.entities.find(e=>e.id===wind.id)
  squad.forEach((u,i)=>{u.hp=u.maxHp=1e9;Object.assign(u,{x:v.x-8,z:v.z+i*2})})
  assert.equal(g.order(squad.map(u=>u.id),v.x,v.z,v.id),undefined)
  // Hay defensores cerca, pero nadie cambia de blanco hasta destruirla.
  until(g,()=>{
    if(v.hp>0)for(const u of squad)assert.equal(u.target,v.id)
    return v.hp<=0
  },40)
})

test('Un minero corrido de lugar vuelve a extraer',()=>{
  const g=createGame(),node=g.entities.find(e=>e.type==='crystal'),u=g.entities.find(e=>!e.team&&e.type==='worker'&&e.target===node.id)
  g.step(5)
  for(const [dx,dz] of [[-3.4,-1.4],[-3.45,1.3],[1.4,3.45],[3.4,-1.45]]){
    Object.assign(u,{x:node.x+dx,z:node.z+dz})
    const before=node.amount
    g.step(18)
    assert.ok(node.amount<before,'Sigue extrayendo desde '+dx+','+dz)
  }
})

test('Los rivales empiezan y construyen con las mismas reglas',()=>{
  const g=createGame(),mine=n=>g.entities.filter(e=>e.team===n)
  const kit=n=>mine(n).map(e=>e.type).filter(t=>!(n===0&&t==='heli')).sort()
  for(const n of [1,2]){
    assert.deepEqual(kit(n),kit(0))
    for(const k of ['metal','crystal','cap','tech'])assert.deepEqual(g.teams[n][k],g.teams[0][k])
  }
  // Con los mismos mineros se junta lo mismo.
  g.step(2.9)
  for(const n of [1,2])assert.ok(Math.abs(g.teams[n].metal-g.teams[0].metal)<3)
  // Cada obra rival se paga, empieza de cero y la levanta un especialista en el lugar.
  const known=new Set(g.entities.map(e=>e.id)),works=[]
  first(g,'hq').maxHp=first(g,'hq').hp=1e9
  for(let i=0;i<2400;i++){
    const metal=g.teams.map(t=>t.metal),progress=new Map(works.map(b=>[b.id,b.progress]))
    g.step(.05)
    for(const e of g.entities)if(!known.has(e.id)){
      known.add(e.id)
      if(!(e.team>0)||defs[e.type].unit)continue
      works.push(e)
      assert.ok(e.progress<.02)
      assert.ok(metal[e.team]-g.teams[e.team].metal>defs[e.type].metal-5)
    }
    for(const b of works)if(b.progress>(progress.get(b.id)??b.progress))
      assert.ok(g.entities.some(u=>u.team===b.team&&['architect','engineer'].includes(u.type)&&Math.hypot(u.x-b.x,u.z-b.z)<defs[b.type].radius+2.3),'Sin especialista no avanza')
  }
  assert.ok(works.length>=6)
})

test('Torreta del ingeniero dispara tres veces, apunta y se apaga sin energía',()=>{
 const g=createGame(),eng=first(g,'engineer'),enemy=first(g,'tank',1)
 assert.ok(g.build(first(g,'architect').id,'turret',35,62))
 assert.equal(g.build(eng.id,'turret',35,62),undefined)
 until(g,()=>first(g,'turret')?.progress===1)
 const t=first(g,'turret')
 Object.assign(enemy,{x:t.x+7,z:t.z,task:'idle',cool:3})
 g.events.length=0
 g.step(.35)
 const rounds=g.events.filter(e=>e.type==='shot'&&e.fromId===t.id)
 assert.equal(rounds.length,3)
 assert.ok(rounds.every(e=>e.toId===enemy.id))
 assert.ok(Math.abs(t.yaw-Math.PI/2)<.1)
 for(const e of g.entities)if(e.team===0&&isSource(e.type))e.hp=0
 g.step(.15)
 g.events.length=0
 t.cool=0
 g.step(.5)
 assert.ok(g.teams[0].dark)
 assert.ok(!g.events.some(e=>e.type==='shot'&&e.fromId===t.id))
})

test('Un impacto sobre una estructura dispara la alerta aunque haya avisado de una unidad',()=>{
 const g=createGame(),enemy=first(g,'tank',1),building=first(g,'barracks'),unit=first(g,'tank')
 function hit(v){
  Object.assign(enemy,{x:v.x+4,z:v.z,cool:3,burst:{target:v.id,left:1,wait:0}})
  g.step(.05)
 }
 hit(unit)
 hit(building)
 hit(building)
 const alerts=g.events.filter(e=>e.type==='alert')
 assert.deepEqual(alerts.map(e=>e.voice),['warning','defiendan'])
 assert.equal(alerts[1].fromId,building.id)
 assert.ok(building.hp>0&&building.hp<building.maxHp)
})

// Fijamos el blanco antes del disparo. Solo el ensayo de ráfaga usa un arma de tres tiros.
function impact(g,attacker,target){
 const {x,z}=attacker
 const before=target.hp
 Object.assign(attacker,{x:target.x+4,z:target.z,cool:30,burst:{target:target.id,left:defs[attacker.type].burst||1,wait:0}})
 g.step(.05)
 if(defs[attacker.type].burst)g.step(.35)
 Object.assign(attacker,{x,z})
 assert.ok(target.hp<before,'El ensayo debe causar un impacto en '+target.type)
}
const alerts=g=>g.events.filter(e=>e.type==='alert')

test('Cada estructura propia terminada avisa a la defensa una sola vez por ráfaga',()=>{
 const types=['hq',...defs.architect.options,...defs.engineer.options.filter(k=>k!=='mine')]
 for(const type of types){
  const g=createGame(),enemy=first(g,'hq',1)
  if(!first(g,type)){
   g.teams[0].tech.push('grid')
   const builder=first(g,defs.engineer.options.includes(type)?'engineer':'architect')
   const site=type==='hydro'?[river(50)-9,50]:[28,48]
   if(type==='silo'){
    Object.assign(g.teams[0],{metal:2000,crystal:2000})
    g.teams[0].tech.push('ballistic')
    assert.equal(g.build(builder.id,'nuclear',17,45),undefined)
    first(g,'nuclear').progress=1
   }
   assert.equal(g.build(builder.id,type,...site),undefined,type)
   until(g,()=>first(g,type).progress===1,60)
  }
  const target=first(g,type)
  g.events.length=0
  impact(g,enemy,target)
  assert.equal(g.events.filter(e=>e.type==='shot'&&e.fromId===enemy.id&&e.toId===target.id).length,3,type)
  assert.deepEqual(alerts(g).map(e=>[e.voice,e.fromId,e.building,e.attacker]),
   [['defiendan',target.id,type,enemy.id]],type)
 }
})

test('Dos residencias, una en obra, tienen avisos independientes y cada una espera 15 s',()=>{
 const g=createGame(),enemy=first(g,'tank',1),barracks=first(g,'barracks')
 assert.equal(g.build(first(g,'architect').id,'barracks',28,48),undefined)
 const site=units(g,'barracks').find(e=>e.progress<1)
 assert.ok(site)
 impact(g,enemy,barracks)
 g.step(2)
 impact(g,enemy,site)
 assert.ok(site.progress<1)
 const ids=()=>alerts(g).filter(e=>e.voice==='defiendan').map(e=>e.fromId)
 assert.deepEqual(ids(),[barracks.id,site.id])
 g.step(12.7)
 impact(g,enemy,barracks)
 assert.deepEqual(ids(),[barracks.id,site.id])
 g.step(.4)
 impact(g,enemy,barracks)
 impact(g,enemy,site)
 assert.deepEqual(ids(),[barracks.id,site.id,barracks.id])
 g.step(2)
 impact(g,enemy,site)
 assert.deepEqual(ids(),[barracks.id,site.id,barracks.id,site.id])
})

test('Dañar estructuras rivales no dispara una alerta propia',()=>{
 const g=createGame(),tank=first(g,'tank')
 for(const team of [1,2]){
  // Evitamos un contraataque legítimo durante la prueba.
  for(const e of g.entities)if(e.team===team)e.cool=5
  impact(g,tank,first(g,'factory',team))
 }
 assert.deepEqual(alerts(g),[])
})

test('El geólogo excava, conserva el avance guardado y deja reservas que los mineros pueden explotar',()=>{
 const g=createGame()
 const finds=()=>g.entities.filter(e=>e.foundBy===0)
 const geo=()=>first(g,'geologist')
 assert.equal(g.train(first(g,'hq').id,'geologist'),undefined)
 until(g,()=>geo()?.dug>4)
 assert.equal(finds().length,0)
 const copy=g.save(),progress=geo().dug
 assert.ok(g.load(copy))
 assert.equal(geo().dug,progress)
 until(g,()=>finds().length===1,10)
 const ore=finds()[0],w=first(g,'worker')
 assert.equal(ore.type,'metal')
 assert.equal(ore.amount,600)
 assert.equal(ore.team,-1)
 g.order([w.id],ore.x,ore.z,ore.id)
 until(g,()=>ore.amount<600)
 assert.equal(w.task,'gather')
 // Sale enseguida a buscar la siguiente.
 until(g,()=>finds().length===2,40)
 assert.equal(finds()[1].type,'crystal')
 assert.equal(finds()[1].amount,350)
})

test('Detener cancela la excavación y una orden de movimiento reanuda la búsqueda en destino',()=>{
 const g=createGame()
 g.train(first(g,'hq').id,'geologist')
 until(g,()=>first(g,'geologist')?.dug>1)
 const u=first(g,'geologist')
 g.order([u.id],null,null)
 for(let i=0;i<300;i++)g.step(.05)
 assert.equal(u.dug,0)
 assert.equal(g.entities.some(v=>v.foundBy===0),false)
 g.order([u.id],35,65)
 until(g,()=>u.dug>0)
 assert.ok(Math.hypot(u.camp.x-35,u.camp.z-65)<2)
 u.hp=0
 for(let i=0;i<300;i++)g.step(.05)
 assert.equal(g.entities.some(v=>v.foundBy===0),false)
})

test('Seis vetas activas frenan la búsqueda y agotar una habilita otra',()=>{
 const g=createGame(),hq=first(g,'hq')
 const finds=()=>g.entities.filter(v=>v.foundBy===0)
 assert.equal(g.train(hq.id,'geologist'),undefined)
 const geo=()=>first(g,'geologist')
 for(let n=1;n<=6;n++){
  until(g,()=>finds().length===n)
  geo().nextSurvey=g.time
 }
 for(let i=0;i<350;i++)g.step(.05)
 assert.equal(finds().length,6)
 assert.equal(geo().task,'study','Con el tope completo ayuda a los mineros')
 const ore=finds()[0]
 ore.amount=.1
 g.order([first(g,'worker').id],ore.x,ore.z,ore.id)
 until(g,()=>!g.entities.includes(ore))
 until(g,()=>finds().length===6)
 assert.equal(finds().at(-1).type,'metal')
})
