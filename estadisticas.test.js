import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,defs} from './sim.js'
import {createStats} from './estadisticas.js'

const first=(g,type,i=0)=>g.entities.find(e=>e.type===type&&e.team===i)
const row=(g,i=0)=>g.report().series.at(-1).teams[i]

test('Se registra extracción bruta, sin sumar las existencias iniciales ni restar compras',()=>{
 const g=createGame()
 assert.equal(row(g).pop,g.teams[0].pop)
 assert.ok(row(g).strength>0)
 assert.deepEqual(g.stats.totals[0],{metal:0,crystal:0,created:0,lost:0,kills:0,built:0})
 const metal=g.teams[0].metal,crystal=g.teams[0].crystal
 assert.equal(g.train(first(g,'hq').id,'soldier'),undefined)
 assert.equal(g.build(first(g,'engineer').id,'turret',35,62),undefined)
 g.step(24)
 const r=row(g)
 assert.equal(r.created,1)
 assert.equal(r.built,1)
 assert.ok(r.metal>0&&r.crystal>0)
 for(const [resource,start] of [['metal',metal],['crystal',crystal]]){
  const stock=start+r[resource]-defs.soldier[resource]-defs.turret[resource]
  assert.ok(Math.abs(stock-g.teams[0][resource])<1e-6)
 }
 assert.equal(r.power,g.teams[0].power)
 assert.equal(r.demand,g.teams[0].demand)
 assert.ok(g.stats.events.some(e=>e.team===0&&e.text.includes('Torreta')))
 assert.equal(g.stats.series.length,3)
 assert.equal(g.report().series.length,4)
})

test('Una baja se acredita al atacante una sola vez. La eliminación de una capital no regala bajas',()=>{
 const g=createGame(),a=first(g,'tank'),b=first(g,'tank',1)
 Object.assign(a,{x:50,z:60})
 Object.assign(b,{x:54,z:60,hp:1})
 g.step(.1)
 assert.equal(row(g).kills,1)
 assert.equal(row(g,1).lost,1)
 for(const i of [1,2])first(g,'hq',i).hp=0
 g.step(.1)
 assert.equal(g.winner,0)
 assert.equal(row(g).kills,1)
 assert.equal(row(g,1).pop,0)
 assert.equal(g.stats.series.at(-1).time,g.time)
 assert.match(g.stats.events.at(-1).text,/Victoria/)
})

test('Los totales y la cronología siguen sin saltos después de reanudar',()=>{
 const g=createGame(),other=createGame(12)
 g.step(37.4)
 const saved=JSON.parse(JSON.stringify(g.save()))
 assert.ok(other.load(saved))
 for(const game of [g,other])game.step(60)
 assert.deepEqual(g.report(),other.report())
 for(const stats of [undefined,{series:[]},{...saved.stats,events:[{team:1,time:0,text:'<img>'}]}]){
  const old=createGame()
  assert.ok(old.load({...saved,stats}))
  assert.equal(old.report().start,saved.time)
  assert.equal(row(old).metal,0)
  old.step(10)
  assert.equal(old.stats.series.length,2)
  assert.ok(row(old).metal>0)
 }
})

test('En partidas largas el registro acotado conserva el origen y el final',()=>{
 const g={time:0,teams:[0,1,2].map(()=>({power:10,demand:2})),entities:[],winner:null}
 const h=createStats(g,defs,()=>0)
 h.restore()
 for(let i=1;i<=3000;i++){
  g.time=i*10
  h.note(0,'Avance')
  h.update()
 }
 g.winner=-1
 g.time+=.3
 h.update()
 const {events,series}=h.report()
 assert.ok(events.length<=80&&series.length<=120)
 assert.equal(series[0].time,0)
 assert.equal(series.at(-1).time,g.time)
 assert.equal(events[0].time,0)
 assert.match(events.at(-1).text,/Derrota/)
})
