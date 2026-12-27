import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,smokeRules,cover} from './sim.js'

const first=(g,type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
// Campo despejado en el centro: solo quedan las capitales con su energía y lo que agrega cada prueba.
function field(units){
 const g=createGame(1),data=g.save(),base=data.entities.find(e=>e.type==='tank'),ids=[]
 data.entities=data.entities.filter(e=>['hq','wind','solar'].includes(e.type))
 for(const t of data.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
 for(const [type,team,x,z,extra] of units){
  const id=data.inner.counter++,{hp}=defs[type]
  ids.push(id)
  data.entities.push({...base,id,type,team,x,z,yaw:0,hp,maxHp:hp,progress:1,task:'idle',target:null,path:[],queue:[],cool:0,...extra})
 }
 assert.ok(g.load(data))
 return [g,...ids.map(id=>g.entities.find(e=>e.id===id))]
}
const run=(g,s,each)=>{for(let i=0;i<Math.round(s*20);i++){g.step(.05);each?.()}}
const shots=(g,by)=>g.events.filter(e=>e.type==='shot'&&e.fromId===by.id).length
const wall=(g,x,z,time=12)=>g.clouds.push({x,z,r:smokeRules.radius,start:g.time-2,until:g.time+time,team:0})

test('El humo corta la puntería de los dos bandos y al disiparse vuelven a tirar',()=>{
 const [g,turret,tank]=field([['turret',0,44,40],['tank',1,51,40,{hold:true}]])
 wall(g,47.5,40,3)
 run(g,1.2)
 assert.equal(shots(g,turret)+shots(g,tank),0)
 run(g,5)
 assert.ok(shots(g,turret)>0&&shots(g,tank)>0)
})

test('Sin humo de por medio tiran enseguida, y muy de cerca el humo no alcanza',()=>{
 const [g,turret]=field([['turret',0,44,40],['tank',1,51,40,{hold:true}]])
 wall(g,47.5,50)
 run(g,1)
 assert.ok(shots(g,turret)>0)
 const [h,a,b]=field([['soldier',0,44,40,{hold:true}],['soldier',1,46.5,40,{hold:true}]])
 wall(h,45,40)
 run(h,1)
 assert.ok(shots(h,a)>0&&shots(h,b)>0)
})

test('Austral no ve a quien está adentro o detrás, y sí a quien tiene al lado',()=>{
 const [g,mine,inside,behind,clear]=field([['soldier',0,40,40],['tank',1,47,40],['tank',1,53,40],['tank',1,47,50]])
 assert.ok(![inside,behind,clear].some(g.concealed))
 wall(g,47,40)
 assert.deepEqual([inside,behind,clear].map(g.concealed),[true,true,false])
 assert.equal(g.concealed(mine),false)
 mine.x=45
 assert.equal(g.concealed(inside),false)
 // Desde otro ángulo, alguien puede ver detrás de la cortina.
 const [h,,scout,hid]=field([['soldier',0,40,40],['soldier',0,53,48],['tank',1,53,40]])
 wall(h,47,40)
 assert.equal(h.concealed(hid),false)
 scout.x=5
 assert.equal(h.concealed(hid),true)
})

test('El blindado gasta la carga, la recupera, y los ya cubiertos la guardan',()=>{
 const [g,a,b,s]=field([['tank',0,50,40],['tank',0,51.8,40],['soldier',0,40,40]])
 assert.equal(g.smoke([s.id]),'Seleccioná un blindado')
 assert.equal(g.smoke([first(g,'hq',1).id]),'Seleccioná un blindado')
 assert.equal(g.smoke([a.id,b.id]),undefined)
 assert.equal(g.clouds.length,1)
 assert.equal(b.smokeAt,undefined)
 assert.match(g.smoke([a.id]),/^Humo recargando · 45 s/)
 assert.equal(g.smoke([b.id]),'Ya hay una cortina en ese lugar')
 const x=g.clouds[0].x,z=g.clouds[0].z
 run(g,6)
 assert.equal(cover(g.clouds[0],g.time),smokeRules.radius)
 assert.ok(Math.hypot(g.clouds[0].x-x,g.clouds[0].z-z)>.2,'El viento la corre')
 run(g,smokeRules.time-5.9)
 assert.equal(g.clouds.length,0)
 run(g,smokeRules.charge-smokeRules.time)
 assert.equal(g.smoke([a.id]),undefined)
})

test('Quien ataca a través del humo se acerca hasta ver el blanco',()=>{
 const [g,tank,barracks]=field([['tank',0,44,44],['barracks',1,52,44]])
 g.order([tank.id],barracks.x,barracks.z,barracks.id)
 wall(g,48,44,40)
 run(g,.5)
 assert.equal(barracks.hp,barracks.maxHp)
 run(g,8)
 assert.ok(barracks.hp<barracks.maxHp)
 assert.ok(Math.hypot(tank.x-barracks.x,tank.z-barracks.z)-defs.barracks.radius<=smokeRules.near+.1)
})

test('Un blindado quemado estorba la puntería pero no oculta a nadie',()=>{
 const [g,wreck,foe]=field([['tank',1,47,40,{hp:0}],['tank',1,51,40,{hold:true}],['soldier',0,43,40]])
 g.step(.05)
 assert.ok(!g.entities.includes(wreck))
 assert.ok(g.clouds.length===1&&g.clouds[0].ember)
 run(g,2)
 assert.equal(g.concealed(foe),false)
 run(g,8)
 assert.equal(g.clouds.length,0)
})

test('La cortina se guarda con la partida y una copia anterior sigue sirviendo',()=>{
 const [g,a]=field([['tank',0,50,40]])
 g.smoke([a.id])
 run(g,2)
 const copy=g.save(),h=createGame(1)
 assert.ok(h.load(structuredClone(copy)))
 assert.deepEqual(h.clouds,g.clouds)
 run(g,5);run(h,5)
 assert.deepEqual(h.save(),g.save())
 delete copy.clouds
 assert.ok(createGame(1).load(copy))
})

test('Los rivales cubren su retirada con humo',()=>{
 const g=createGame(0),seen=[]
 for(let i=0,k=0;i<9000&&g.winner===null&&!seen.includes('smoke');i++){
  if(i%200===0){
   const w=first(g,'engineer'),a=i/200*2.4,r=8+k%5
   g.teams[0].metal+=60
   if(w&&w.task!=='build'&&!g.build(w.id,'turret',28+r*Math.cos(a),60+r*Math.sin(a)))k++
  }
  g.step(.05)
  for(const e of g.events.splice(0))if(e.team>0&&['retreat','smoke'].includes(e.type))seen.push(e.type)
 }
 assert.ok(seen.includes('smoke'))
 // El aviso de humo llega en el mismo paso que el del repliegue.
 g.step(.05)
 assert.ok(g.clouds.some(c=>c.team>0))
})
