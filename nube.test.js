import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,fallout,skies} from './sim.js'

const list=(g,type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
const first=(g,type,team=0)=>list(g,type,team)[0]
const run=(g,s)=>{for(let i=0;i<s*20&&g.winner===null;i++)g.step(.05)}
function scene(seed=1,time=120){
 const g=createGame(seed)
 for(const t of g.teams)t.wave=1e9
 g.zones.push({x:50,z:36,r:11,start:0,until:time,warned:false})
 return {g,zone:g.zones[0]}
}

test('La nube avanza hacia donde sopla el viento y más rápido si es fuerte',()=>{
 const {g,zone}=scene()
 g.step(.05)
 const a={x:zone.x,z:zone.z},{wind,heading}=g.weather
 g.step(.05)
 const dx=zone.x-a.x,dz=zone.z-a.z
 assert.ok(Math.abs(Math.hypot(dx,dz)-fallout.drift*wind*.05)<1e-6)
 assert.ok(Math.abs(Math.cos(heading)*dx+Math.sin(heading)*dz-Math.hypot(dx,dz))<1e-6)
 const calm=Math.hypot(g.blow(120).x,g.blow(120).z)
 g.weather.wind=skies.viento.wind
 const strong=Math.hypot(g.blow(120).x,g.blow(120).z)
 assert.ok(calm>7&&calm<8&&strong>21&&strong<22,calm+' y '+strong)
})

test('Entre partidas cambia el rumbo; dentro de una gira de a poco y sin saltos',()=>{
 const starts=new Set(Array.from({length:12},(_,i)=>Math.floor(createGame(i).weather.heading/(Math.PI/2))))
 assert.ok(starts.size>=3)
 const g=createGame(3)
 for(const t of g.teams)t.wave=1e9
 let last=g.weather.heading,low=last,high=last
 for(let i=0;i<20*300;i++){
  g.step(.05)
  const h=g.weather.heading
  assert.ok(Math.abs(h-last)<.001)
  last=h;low=Math.min(low,h);high=Math.max(high,h)
 }
 assert.ok(high-low<=1.21)
})

test('El pronóstico coincide con el recorrido mientras el viento se mantiene',()=>{
 const {g,zone}=scene()
 g.step(.05)
 const from={x:zone.x,z:zone.z},way=g.blow(15)
 run(g,15)
 assert.ok(Math.hypot(zone.x-from.x-way.x,zone.z-from.z-way.z)<.2)
})

test('Lo que queda atrás se libera y lo que alcanza se contamina, con un aviso nuevo',()=>{
 const {g,zone}=scene(),[a,b]=list(g,'tank')
 g.step(.05)
 const h=g.weather.heading,at=(u,d)=>Object.assign(u,{x:zone.x+d*Math.cos(h),z:zone.z+d*Math.sin(h),task:'idle',path:[],hold:true})
 at(a,-10.7);at(b,13.2)
 g.step(.05)
 assert.ok(g.hot(a)&&!g.hot(b))
 const alerts=()=>g.events.filter(e=>/Radiación/.test(e.text)).length
 assert.equal(alerts(),1)
 g.events.length=0
 run(g,40)
 assert.ok(!g.hot(a)&&g.hot(b))
 assert.ok(a.hp>b.hp-b.maxHp&&a.hp<a.maxHp&&b.hp<b.maxHp)
 assert.equal(alerts(),1,'avisa por la tropa alcanzada')
})

test('El ingeniero acompaña a la nube y la termina de limpiar',()=>{
 for(let seed=0;seed<6;seed++){
  const {g,zone}=scene(seed),e=first(g,'engineer')
  Object.assign(e,{x:zone.x-13,z:zone.z,task:'idle',path:[]})
  assert.equal(g.order([e.id],zone.x,zone.z),undefined)
  const start=g.time
  while(g.zones.length&&g.time-start<120)g.step(.05)
  assert.ok(g.time-start<50,'semilla '+seed+' tarda '+(g.time-start))
  assert.ok(e.hp/e.maxHp>.3)
 }
})

test('Guardar conserva el rumbo y las partidas anteriores se cargan sin él',()=>{
 const {g}=scene()
 run(g,8)
 const text=JSON.stringify(g.save()),copy=createGame(9)
 assert.equal(copy.load(JSON.parse(text)),true)
 run(g,20);run(copy,20)
 assert.equal(JSON.stringify(copy.save()),JSON.stringify(g.save()))
 const old=JSON.parse(text)
 delete old.weather.turn
 delete old.weather.heading
 const other=createGame(4)
 assert.equal(other.load(old),true)
 run(other,2)
 assert.ok(Number.isFinite(other.weather.heading)&&Number.isFinite(other.zones[0].x))
})
