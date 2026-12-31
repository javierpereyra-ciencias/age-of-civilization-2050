import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'

function setup(){
  const g=createGame(),p=g.teams[0]
  const find=(team,type)=>g.entities.find(e=>e.team===team&&e.type===type)
  const drone=find(0,'heli'),lab=find(0,'barracks'),tower=find(1,'barracks')
  drone.type='drone'
  lab.type='lab'
  tower.type='tower'
  p.tech.push('auto','flight')
  return {g,p,drone,tower,lab,find}
}

test('No gasta en operaciones inválidas, sin requisitos, en apagón ni en tregua',()=>{
  const {g,p,lab,drone}=setup()
  for(const i of [0,3,'1',null])assert.ok(g.spy(i,'drone'))
  assert.ok(g.spy(1,'constructor'))
  assert.ok(g.spy(1,'jam'))
  lab.progress=.5
  assert.ok(g.spy(1,'satellite'))
  lab.progress=1
  p.tech=[]
  assert.ok(g.spy(1,'satellite'))
  drone.task='move'
  assert.ok(g.spy(1,'drone'))
  drone.task='idle'
  p.dark=true
  assert.ok(g.spy(1,'drone'))
  p.dark=false
  g.teams[1].truceUntil=5
  assert.ok(g.spy(1,'drone'))
  assert.deepEqual([p.metal,p.crystal],[365,125])
  p.crystal=4
  assert.ok(g.spy(2,'drone'))
  assert.equal(p.metal,365)
  assert.equal(p.spy?.active??null,null)
})

test('El dron se desplaza, reanuda el vuelo al cargar, observa y regresa',()=>{
  const {g,p,drone}=setup(),home=[drone.x,drone.z],old=g.save()
  assert.equal(g.spy(1,'drone'),undefined)
  assert.deepEqual([p.metal,p.crystal],[355,120])
  g.step(2)
  assert.ok(drone.x>home[0])
  assert.ok(g.spy(2,'satellite'))
  assert.ok(g.load(g.save()))
  g.step(17)
  const u=g.byId(drone.id),r=p.spy.reports[1]
  assert.equal(r.buildings.hq,1)
  assert.equal(r.buildings.tower,1)
  assert.ok(r.units.tank&&r.strength>0)
  assert.deepEqual([u.x,u.z],home)
  assert.ok(g.spy(2,'drone'))
  assert.ok(g.load(old))
  assert.equal(p.spy?.reports[1],undefined)
})

test('Se cancela si el dron cae, recibe otra orden o entra en vigor una tregua',()=>{
  for(const cause of ['destroy','order','truce']){
    const {g,p,drone}=setup()
    g.spy(1,'drone')
    g.step(1)
    if(cause==='destroy')drone.hp=0
    if(cause==='order')g.order([drone.id],12,44)
    if(cause==='truce')g.teams[1].truceUntil=30
    g.step(.2)
    assert.equal(p.spy.active,null)
    assert.equal(p.spy.reports[1],undefined)
    if(cause==='order')assert.equal(drone.dest.x,12)
  }
})

test('El satélite respeta humo y minas, guarda una instantánea que caduca',()=>{
  const {g,p,find}=setup()
  assert.equal(g.spy(1,'satellite'),undefined)
  g.step(7)
  assert.equal(p.spy.reports[1],undefined)
  const factory=find(1,'factory'),wind=find(1,'wind')
  wind.type='mine'
  g.clouds.push({x:factory.x,z:factory.z,r:4,start:5,until:13})
  g.step(1.1)
  const r=p.spy.reports[1]
  assert.equal(r.buildings.factory,undefined)
  assert.equal(r.buildings.mine,undefined)
  assert.equal(r.buildings.hq,1)
  const tank=find(1,'tank'),c=r.contacts.find(c=>c.id===tank.id)
  tank.x+=5
  assert.notEqual(tank.x,c.x)
  assert.ok(g.load(g.save()))
  assert.deepEqual(p.spy.reports[1],r)
  g.step(61)
  assert.equal(p.spy.reports[1],undefined)
  assert.ok(g.spy(1,'jam'))
})

test('La interferencia inhibe disparos de la torre detectada y luego se recupera',()=>{
  const {g,p,tower,drone}=setup()
  g.spy(1,'satellite')
  g.step(8.1)
  assert.ok(g.spy(2,'jam'))
  const metal=p.metal
  assert.equal(g.spy(1,'jam'),undefined)
  assert.equal(p.metal,metal-50)
  assert.ok(g.load(g.save()))
  g.step(19)
  const u=g.byId(drone.id)
  Object.assign(u,{x:tower.x+4,z:tower.z,hp:10000})
  const fired=()=>g.events.some(e=>e.type==='shot'&&e.fromId===tower.id)
  g.step(.8)
  assert.equal(fired(),false)
  g.step(1)
  assert.equal(fired(),true)
})
