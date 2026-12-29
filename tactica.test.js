import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'

const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function until(g,condition){
  for(let i=0;i<300&&!condition();i++)g.step(.1)
  assert.ok(condition())
}

test('Las cinco formaciones se orientan hacia la marcha y se centran en el destino',()=>{
  const g=createGame(),save=g.save(),heli=first(g,'heli')
  // El aire permite medir la geometría sin ajustes por obstáculos ni redondeos.
  for(let i=1;i<=4;i++)save.entities.push({...heli,id:1000+i,x:heli.x+(i%2?i:-i+1)})
  assert.ok(g.load(save))
  const squad=g.entities.filter(e=>e.type==='heli'&&!e.team)
  const ids=squad.map(e=>e.id)
  for(const shape of ['line','column','wedge','circle','spread']){
    assert.equal(g.order(ids,60,53,null,null,shape),undefined)
    const p=squad.map(e=>e.dest)
    assert.ok(squad.every(e=>e.formation===shape&&e.task==='move'))
    assert.ok(Math.abs(p.reduce((a,b)=>a+b.x,0)-300)<1e-6)
    assert.ok(Math.abs(p.reduce((a,b)=>a+b.z,0)-265)<1e-6)
    if(shape==='line')assert.ok(p.every(v=>v.x===60))
    if(shape==='column')assert.ok(p.every(v=>v.z===53))
    if(shape==='wedge')assert.ok(p[0].x>p[1].x&&p[1].x>p[3].x&&p[1].x===p[2].x)
    if(shape==='circle')assert.ok(p.every(v=>Math.abs(distance(v,{x:60,z:53})-3)<1e-6))
    if(shape==='spread')assert.ok(p.every((v,i)=>p.slice(i+1).every(w=>distance(v,w)>=4.99)))
  }
  const posts=squad.map(e=>e.dest)
  until(g,()=>squad.every(e=>e.task==='idle'))
  // La separación física puede desplazar al primero en llegar una fracción de casilla.
  assert.ok(squad.every((e,i)=>distance(e,posts[i])<1))
})

test('Patrulla regresa, sobrevive al guardado y se cancela con Detener',()=>{
  const g=createGame(),u=first(g,'tank')
  Object.assign(u,{x:45,z:54})
  assert.equal(g.tactic([u.id],'patrol',52,54),undefined)
  const start=u.patrol.other,end=u.dest
  until(g,()=>u.dest===start)
  const copy=createGame()
  assert.ok(copy.load(JSON.parse(JSON.stringify(g.save()))))
  const restored=first(copy,'tank')
  until(copy,()=>distance(restored.dest,end)<.1)
  assert.ok(distance(restored,start)<1.1)
  assert.equal(copy.order([u.id],null,null),undefined)
  assert.equal(restored.task,'idle')
  assert.equal(restored.patrol,undefined)
})

test('Mantener la posición permite disparar sin perseguir ni ceder el puesto',()=>{
  const g=createGame(),u=first(g,'tank'),enemy=first(g,'tank',1)
  Object.assign(u,{x:45,z:54})
  Object.assign(enemy,{x:51,z:54})
  assert.equal(g.tactic([u.id],'hold'),undefined)
  g.step(.2)
  assert.ok(enemy.hp<enemy.maxHp)
  Object.assign(enemy,{x:60,z:54})
  g.step(2)
  assert.equal(u.x,45)
  assert.equal(u.z,54)
  assert.equal(u.task,'hold')
})

for(const kind of ['advance','patrol'])test(kind+' combate al contacto y retoma el trayecto',()=>{
  const g=createGame(),u=first(g,'heli'),enemy=first(g,'tank',1)
  Object.assign(u,{x:45,z:54})
  Object.assign(enemy,{x:60,z:54,hp:30})
  assert.equal(g.tactic([u.id],kind,67,54),undefined)
  until(g,()=>enemy.hp<=0)
  assert.ok(u.x>45&&u.x<55)
  until(g,()=>u.x>=66)
})

test('La escolta sigue a una unidad propia, no la ataca y se detiene cuando cae',()=>{
  const g=createGame(),u=first(g,'heli'),leader=first(g,'tank')
  const ids=[leader.id,u.id]
  assert.ok(g.tactic(ids,'escort',null,null,first(g,'tank',1).id))
  assert.ok(g.tactic(ids,'escort',null,null,first(g,'hq').id))
  assert.equal(g.order([leader.id],45,54),undefined)
  assert.equal(g.tactic(ids,'escort',null,null,leader.id),undefined)
  assert.equal(leader.task,'move')
  until(g,()=>leader.task==='idle'&&distance(u,leader)<5)
  assert.equal(u.task,'escort')
  assert.equal(leader.hp,leader.maxHp)
  leader.hp=0
  g.step(.1)
  assert.equal(u.task,'idle')
  assert.equal(u.offset,undefined)
})

test('El avance puede reforzar un edificio sin atascarse ni desviar civiles',()=>{
  const g=createGame(),u=first(g,'tank'),worker=first(g,'worker'),hq=first(g,'hq')
  assert.ok(g.tactic([worker.id],'hold'))
  assert.ok(g.tactic([first(g,'tank',1).id],'hold'))
  assert.equal(g.tactic([u.id,worker.id],'advance',hq.x,hq.z),undefined)
  assert.notEqual(worker.task,'advance')
  until(g,()=>u.task==='idle')
  assert.ok(distance(u,hq)<6)
})

test('Una orden dañada en el guardado se cancela sin perder las demás',()=>{
  const g=createGame(),guide=first(g,'worker'),escort=first(g,'heli')
  const [patrol,advance]=g.entities.filter(u=>u.team===0&&u.type==='tank')
  g.tactic([escort.id],'escort',null,null,guide.id)
  g.tactic([patrol.id],'patrol',45,54)
  g.tactic([advance.id],'advance',35,44,null,null,'column')
  const save=g.save(),copy=createGame()
  assert.ok(copy.load(save))
  assert.deepEqual(first(copy,'heli').offset,escort.offset)
  delete first(save,'heli').offset.from
  delete first(save,'tank').patrol.other
  assert.ok(copy.load(save))
  assert.equal(first(copy,'heli').task,'idle')
  assert.equal(first(copy,'tank').task,'idle')
  assert.equal(copy.entities.find(e=>e.id===advance.id).formation,'column')
  copy.step(.2)
})
