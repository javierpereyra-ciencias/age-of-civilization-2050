import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,techs,attackPower,isSource,sourceDamage,powerDelay,skies,calmTime,hammerHeal} from './sim.js'
import {blocked} from './world.js'

const units=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team)=>units(g,type,team)[0]
function until(g,condition,seconds=40){
  for(let step=0;step<seconds*20&&!condition();step++)g.step(.05)
  assert.ok(condition(),'No se cumplió la condición en '+seconds+' segundos simulados')
}
function platoon(n){
  const g=createGame(),hq=first(g,'hq'),factory=first(g,'factory')
  const initial=g.teams[0].pop
  assert.ok(g.train(factory.id,'soldier'))
  assert.ok(g.train(hq.id,'truck'))
  for(let i=0;i<n;i++)assert.equal(g.train(hq.id,'soldier'),undefined)
  assert.equal(g.train(factory.id,'truck'),undefined)
  assert.equal(g.teams[0].reserved,n+1)
  until(g,()=>units(g,'soldier').length===n&&first(g,'truck'))
  g.step(.05)
  assert.equal(g.teams[0].pop,initial+n+1)
  return {g,truck:first(g,'truck'),soldiers:units(g,'soldier'),initial}
}

test('Embarque mixto respeta plazas, población, identidad y salud al desembarcar',()=>{
  const {g,truck,soldiers,initial}=platoon(5)
  const ids=soldiers.map(s=>s.id),tank=first(g,'tank')
  for(const s of soldiers)s.hp-=9
  const health=new Map(soldiers.map(s=>[s.id,s.hp]))
  assert.ok(g.unload(tank.id))
  assert.equal(g.order([...ids,tank.id],truck.x,truck.z,truck.id),undefined)
  assert.equal(tank.task,'idle')
  until(g,()=>truck.cargo.length===defs.truck.capacity)
  assert.equal(truck.cargo.length,4)
  const [extra]=units(g,'soldier')
  assert.ok(g.order([extra.id],truck.x,truck.z,truck.id))
  const embarked=truck.cargo.map(s=>s.id)
  assert.equal(embarked.length,new Set(embarked).size)
  assert.ok(embarked.every(id=>!g.entities.some(e=>e.id===id)))
  assert.ok(g.order(embarked,40,60))
  assert.equal(g.order([truck.id],46,57),undefined)
  until(g,()=>truck.task==='idle'&&truck.x>42)
  assert.equal(g.teams[0].pop,initial+6)
  assert.equal(g.unload(truck.id),undefined)
  assert.equal(truck.cargo.length,0)
  assert.ok(g.unload(truck.id))
  const deployed=units(g,'soldier')
  assert.deepEqual(new Set(deployed.map(s=>s.id)),new Set(ids))
  for(const s of deployed){
    assert.equal(s.hp,health.get(s.id))
    if(!embarked.includes(s.id))continue
    assert.equal(s.task,'idle')
    assert.ok(Math.hypot(s.x-truck.x,s.z-truck.z)<8)
    assert.equal(blocked(s.x,s.z),false)
  }
  assert.equal(g.order(embarked,45,42),undefined)
  g.step(.1)
  assert.equal(g.teams[0].pop,initial+6)
})

test('Al caer un transporte se liberan también las plazas de los pasajeros',()=>{
  const {g,truck,soldiers,initial}=platoon(2)
  assert.equal(g.order(soldiers.map(s=>s.id),truck.x,truck.z,truck.id),undefined)
  until(g,()=>truck.cargo.length===2)
  truck.hp=0
  g.step(.15)
  assert.equal(g.teams[0].pop,initial)
  assert.equal(units(g,'soldier').length,0)
  assert.ok(g.unload(truck.id))
  assert.ok(g.order(soldiers.map(s=>s.id),20,20))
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
    for(const type of ['soldier','tank','heli','drone','tower']){
      assert.ok(Math.abs(attackPower(type,t)-defs[type].hit*factor)<1e-6,type)
      assert.equal(attackPower(type,{tech:[]}),defs[type].hit)
    }
    assert.equal(attackPower('hq',t),defs.hq.hit)
    assert.equal(attackPower('truck',t),0)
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
  const tower=first(g,'tower',1),u=first(g,'tank')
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
  assert.ok(g.build(miner.id,'house',28,48))
  assert.ok(g.build(a.id,'tower',28,48))
  assert.ok(g.build(e.id,'house',28,48))
  g.order([a.id,e.id],m.x,m.z,m.id)
  assert.ok(a.task!=='gather'&&e.task!=='gather')
  assert.equal(g.build(a.id,'house',28,48),undefined)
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
  const g=createGame(),house=first(g,'house')
  g.step(.1);g.events.length=0
  house.hp-=90;house.hitAt=g.time
  const start=house.hp
  g.step(calmTime-1)
  assert.equal(house.hp,start)
  let last=house.hp,strikes=0
  until(g,()=>{
    if(house.hp>last){strikes++;assert.ok(house.hp-last<=hammerHeal+1e-6);last=house.hp}
    return house.hp===house.maxHp
  },40)
  assert.equal(strikes,Math.ceil(90/hammerHeal))
  assert.ok(g.events.some(e=>e.type==='hammer'))
})

test('Los rivales no reparan fuentes ni trabajan a oscuras',()=>{
  const g=createGame(),wind=first(g,'wind',1),house=first(g,'house',1)
  wind.hp-=60;g.step(40)
  assert.equal(wind.hp,wind.maxHp-60)
  g.entities.filter(e=>e.team===1&&isSource(e.type)).forEach(e=>{e.hp=0})
  g.step(.1);house.hp-=60
  g.step(40)
  assert.equal(house.hp,house.maxHp-60)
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
