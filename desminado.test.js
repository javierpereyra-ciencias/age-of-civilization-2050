import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,hidden,mineRules,airborne} from './sim.js'
import {model} from './models.js'

// Terreno libre, lejos de las torretas. La carga recompone el índice de entidades.
function scene(type,extra={}){
  const g=createGame(1),save=g.save()
  for(const t of save.teams)t.wave=t.nextDrop=1e9
  const id=save.inner.counter++,hp=defs[type].hp
  save.entities.push({...save.entities.find(u=>u.type==='tank'),type,id,hp,maxHp:hp,
    team:1,x:50,z:36,task:'idle',path:[],target:null,...extra})
  assert.ok(g.load(save))
  const own=key=>g.entities.find(u=>!u.team&&u.type===key)
  return {g,v:g.entities.find(u=>u.id===id),engineer:own('engineer'),tank:own('tank')}
}

test('Una mina oculta no cambia la vista previa. El constructor recupera el costo al descubrirla',()=>{
  const {g,v,engineer}=scene('mine'),t=g.teams[0]
  g.order(g.entities.filter(e=>!e.team&&e.type==='worker').map(e=>e.id),null,null)
  assert.ok(hidden(v))
  const {metal,crystal}=t
  assert.equal(g.canBuild(engineer.id,'mine',v.x,v.z),undefined)
  assert.equal(g.build(engineer.id,'mine',v.x,v.z),undefined)
  assert.ok(hidden(v))
  assert.equal(t.metal,metal-defs.mine.metal)
  Object.assign(engineer,{x:48,z:36})
  g.step(.05)
  assert.ok(!hidden(v))
  assert.equal(t.metal,metal)
  assert.equal(t.crystal,crystal)
  assert.ok(!g.entities.some(u=>!u.team&&u.type==='mine'))
  assert.match(g.canBuild(engineer.id,'mine',v.x,v.z),/ocupado/)
})

test('El desminado es interrumpible, se guarda y termina sin detonar ni mover a la escolta',()=>{
  const {g,v,engineer,tank}=scene('mine')
  const order=()=>g.order([engineer.id,tank.id],v.x,v.z,v.id)
  assert.match(order(),/visible/)
  Object.assign(engineer,{x:48,z:36})
  g.step(.05)
  assert.equal(order(),undefined)
  assert.equal(engineer.task,'disarm')
  assert.equal(tank.task,'idle')
  g.step(1)
  assert.ok(engineer.disarmProgress>0)
  g.order([engineer.id],null,null)
  assert.equal(engineer.disarmProgress,undefined)
  order()
  g.step(mineRules.disarm-.1)
  assert.ok(g.entities.includes(v))
  const copy=createGame(1)
  assert.ok(copy.load(JSON.parse(JSON.stringify(g.save()))))
  for(const game of [g,copy]){
    game.step(.1)
    assert.ok(!game.entities.some(u=>u.id===v.id))
    assert.equal(game.events.filter(e=>e.type==='disarmed').length,1)
    assert.ok(!game.events.some(e=>e.type==='mine'||e.type==='destroy'&&e.fromId===v.id))
  }
})

test('La deriva sigue el viento y al aterrizar evita radiación recién llegada',()=>{
  const {g,v}=scene('para',{fall:airborne.fall,rockets:8})
  g.step(.05)
  const {heading,wind}=g.weather,d=.05*wind*airborne.drift
  assert.ok(Math.abs(v.x-50-d*Math.cos(heading))<1e-9)
  assert.ok(Math.abs(v.z-36-d*Math.sin(heading))<1e-9)
  g.zones.push({x:v.x,z:v.z,r:2.5,start:g.time,until:100})
  v.fall=.04
  g.step(.05)
  assert.equal(v.landedAt,g.time)
  assert.ok(!g.hot(v))
})

test('El avión no suelta soldados en una zona que se volvió radiactiva',()=>{
  const {g,v}=scene('plane',{way:[{x:50,z:36}]})
  g.zones.push({x:50,z:36,r:2.5,start:0,until:100})
  g.step(.05)
  assert.ok(v.way.length&&!g.hot(v.way[0]))
  assert.ok(!g.events.some(e=>e.type==='jump'))
  g.step(1)
  assert.ok(g.events.some(e=>e.type==='jump'&&!g.hot(e)))
})

test('Dos campanas comparten geometría pero se deforman por separado y se pliegan al aterrizar',()=>{
  const a=model('para',1),b=model('para',1)
  const canopy=u=>u.getObjectByName('paracaidas')
  const silk=u=>canopy(u).children[0]
  a.userData.chute(.42,0,.8,1)
  b.userData.chute(.42,0,.8,2)
  assert.equal(silk(a).geometry,silk(b).geometry)
  assert.notEqual(silk(a).morphTargetInfluences[0],silk(b).morphTargetInfluences[0])
  a.userData.chute(1,.25)
  assert.ok(a.position.y<0&&canopy(a).visible)
  a.userData.chute(1,1)
  assert.ok(!canopy(a).visible&&canopy(b).visible)
})
