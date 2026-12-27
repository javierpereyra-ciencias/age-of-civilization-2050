import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs,reach,fogRules} from './sim.js'

const full=250 // segundo día, a las 10 de la mañana
function field(units,time=full,seed=0){
 const g=createGame(seed),data=g.save(),base=data.entities.find(e=>e.type==='tank'),ids=[]
 data.entities=data.entities.filter(e=>['hq','wind','solar'].includes(e.type))
 for(const t of data.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
 data.time=time
 data.inner.nextAI=1e9
 for(const [type,team,x,z,extra] of units){
  const id=data.inner.counter++,{hp}=defs[type]
  ids.push(id)
  data.entities.push({...base,id,type,team,x,z,yaw:0,hp,maxHp:hp,progress:1,task:'idle',hold:true,target:null,path:[],queue:[],cool:0,...extra})
 }
 assert.ok(g.load(data))
 g.step(.05)
 return [g,...ids.map(id=>g.entities.find(e=>e.id===id))]
}
const run=(g,s)=>{for(let i=0;i<Math.round(s*20);i++)g.step(.05)}
const shots=(g,by)=>g.events.filter(e=>e.type==='shot'&&e.fromId===by.id).length

test('La neblina llega un día sí y uno no, se cierra y se levanta con un aviso',()=>{
 const spans=seed=>{
  const g=createGame(seed),data=g.save(),list=[]
  data.entities=data.entities.filter(e=>e.type==='hq')
  for(const t of data.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
  assert.ok(g.load(data))
  let peak=0
  while(g.time<1100){
   g.step(.1);peak=Math.max(peak,g.weather.fog)
   for(const e of g.events.splice(0))if(e.type==='fog')list.push([e.on,Math.round(g.time)])
  }
  assert.equal(peak,1)
  return list
 }
 const a=spans(0),b=spans(1)
 assert.deepEqual(a.map(([on])=>on),[true,false,true,false])
 assert.ok(a[0][1]>200&&a[1][1]-a[0][1]>50&&a[1][1]-a[0][1]<70)
 assert.equal(a[2][1]-a[0][1],480)
 assert.equal(b[0][1]-a[0][1],240)
})

test('Acorta el alcance de los dos bandos y menos el de la antiaérea',()=>{
 assert.equal(reach('tank',0),defs.tank.range)
 assert.ok(Math.abs(reach('turret',1)/defs.turret.range-.67)<1e-9)
 assert.ok(reach('tower',1)>11)
 assert.ok(Math.abs(reach('hq',1)/defs.hq.range-.85)<1e-9)
 for(const [time,fires] of [[100,true],[full,false]]){
  const [g,turret,tank]=field([['turret',0,44,40],['tank',1,51.5,40]],time)
  run(g,2)
  assert.deepEqual([shots(g,turret)>0,shots(g,tank)>0],[fires,fires],'a los '+time+' s')
 }
 const [g,tower]=field([['tower',0,44,40],['heli',1,54.5,40]])
 run(g,2)
 assert.ok(shots(g,tower)>0)
})

test('Las tropas rivales aparecen al acercarse; edificios, avión y paracaídas se ven siempre',()=>{
 const [g,mine,near,distant,barracks,plane,jumper]=field([['soldier',0,46,40],['tank',1,57,40],['tank',1,66,40],['barracks',1,66,46],['plane',1,68,40],['para',1,68,44,{fall:5}]])
 assert.equal(g.weather.fog,1)
 assert.deepEqual([mine,near,distant,barracks,plane,jumper].map(g.concealed),[false,false,true,false,false,false])
 mine.x=56
 assert.equal(g.concealed(distant),false)
 const [day,,far]=field([['soldier',0,46,40],['tank',1,66,40]],100)
 assert.equal(day.concealed(far),false)
})

test('Quien ataca en la neblina se acerca hasta tener alcance',()=>{
 const [g,tank,barracks]=field([['tank',0,42,44],['barracks',1,54,44]],230)
 g.order([tank.id],barracks.x,barracks.z,barracks.id)
 run(g,8)
 assert.ok(barracks.hp<barracks.maxHp)
 assert.ok(Math.hypot(tank.x-barracks.x,tank.z-barracks.z)-defs.barracks.radius<=reach('tank',1)+.01)
})

test('Los rivales ven venir el ataque más tarde, salvo que ya les peguen',()=>{
 const reacts=(time,hit)=>{
  const [g]=field([],time)
  const hq=g.entities.find(e=>e.type==='hq'&&e.team===1),x=hq.x-18,data=g.save(),base=data.entities[0]
  for(const [id,team,px,pz] of [[9001,0,x,hq.z],[9002,1,hq.x+6,hq.z+6]])data.entities.push({...base,id,type:'tank',team,x:px,z:pz,hp:260,maxHp:260,task:'idle',hold:true,target:null,path:[],queue:[],cool:1e9})
  if(hit)data.entities.find(e=>e.id===hq.id).hitAt=time+2
  data.inner.nextAI=time+1
  assert.ok(g.load(data))
  run(g,1.5)
  return g.entities.find(e=>e.id===9002).target===9001
 }
 assert.deepEqual([reacts(100),reacts(full),reacts(full,true)],[true,false,true])
})

test('Una partida guardada en la neblina sigue igual y una anterior se carga',()=>{
 const [g]=field([['tank',0,50,40]],230),h=createGame(5)
 assert.ok(h.load(structuredClone(g.save())))
 run(g,4);run(h,4)
 assert.deepEqual(h.save(),g.save())
 assert.ok(h.weather.fog>.9&&fogRules.sight>reach('heli',1))
 const old=g.save()
 for(const k of ['fog','misty','phase'])delete old.weather[k]
 const other=createGame(0)
 assert.ok(other.load(old))
 run(other,1)
 assert.equal(other.weather.fog,1)
})
