import test from 'node:test'
import assert from 'node:assert/strict'
import {Worker,isMainThread,workerData} from 'node:worker_threads'


if(isMainThread){
 const {campaignLog,restoreMission}=await import('./campana.js')
 test('La campaña guarda el mejor tiempo y desbloquea en orden',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
  const log=campaignLog(storage)
  assert.ok(log.unlocked('valle'))
  assert.ok(!log.unlocked('cordillera'))
  for(const t of [155,130,144])log.finish('valle',t)
  const copy=campaignLog(storage)
  assert.equal(copy.best.valle,130)
  assert.ok(copy.unlocked('cordillera'))
  assert.ok(!copy.unlocked('delta'))
  copy.finish('cordillera',300)
  assert.ok(campaignLog(storage).unlocked('delta'))
  assert.equal(campaignLog(null).finish('valle',20),false)
 })
 test('Se ignoran misiones de otros escenarios y tiempos inválidos',()=>{
  assert.equal(restoreMission({id:'valle'},'delta'),null)
  assert.equal(restoreMission({id:'cordillera',held:Infinity},'cordillera').held,0)
 })
 for(const map of ['valle','cordillera','delta'])test('Objetivo y guardado en '+map,()=>new Promise((resolve,reject)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:map})
  worker.on('error',reject)
  worker.on('exit',code=>code?reject(new Error(map)):resolve())
 }))
}else{
 globalThis.location={hash:'#'+workerData}
 // El módulo de campaña también depende del tamaño del mundo.
 const {createGame,defs,isSource}=await import('./sim.js')
 const {checkMission,pass,missions}=await import('./campana.js')
 const g=createGame(),map=workerData
 assert.ok(g.startMission())
 assert.deepEqual(g.teams.slice(1).map(t=>t.personality),missions[map].rivals)
 assert.ok(!g.startMission())
 g.step(.1)
 assert.equal(g.winner,null)
 if(map==='valle'){
  Object.assign(g.stats.totals[0],{metal:1400,crystal:420})
  g.teams[0].tech=['grid']
  g.step(.1)
  assert.equal(g.winner,null)
  g.teams[0].tech.push('auto')
 }else if(map==='cordillera'){
  const tanks=g.entities.filter(e=>!e.team&&e.type==='tank')
  tanks.forEach((e,i)=>Object.assign(e,{x:pass.x+i*2,z:pass.z}))
  checkMission(g,defs,30)
  assert.equal(g.mission.held,30)
  const enemy=g.entities.find(e=>e.team===1&&defs[e.type].unit&&defs[e.type].hit&&!defs[e.type].air)
  Object.assign(enemy,{x:pass.x,z:pass.z})
  checkMission(g,defs,10)
  assert.equal(g.mission.held,30)
  enemy.x+=40
  checkMission(g,defs,59.95)
 }else{
  for(const i of [1,2]){
   for(const e of g.entities)if(e.team===i&&isSource(e.type))e.hp=0
   if(i===1){g.step(.1);assert.equal(g.winner,null)}
  }
 }
 const saved=g.save(),loaded=createGame()
 assert.ok(loaded.load(saved))
 assert.deepEqual(loaded.mission,g.mission)
 loaded.step(.3)
 assert.equal(loaded.winner,0)
 delete saved.mission
 const free=createGame()
 assert.ok(free.load(saved))
 free.step(.3)
 assert.equal(free.mission,null)
 assert.equal(free.winner,null)
}
