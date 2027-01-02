import test from 'node:test'
import assert from 'node:assert/strict'
import {Worker,isMainThread,workerData} from 'node:worker_threads'

// Cada escenario lee location.hash al cargar world.js y necesita su propia
// caché de módulos. Verificamos el cruce físico además del destino ordenado.
if(isMainThread){
  for(const map of ['valle','cordillera','delta','pampa'])test(map+' divide una ofensiva en dos frentes transitables',()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:map})
    worker.once('error',reject)
    worker.once('exit',code=>code?reject(new Error('Falló '+map)):resolve())
  }))
}else{
  globalThis.location={hash:'#'+workerData}
  const {createGame,defs}=await import('./sim.js')
  const {river,crossings,delta}=await import('./world.js')
  function launch(cut=[]){
    const g=createGame()
    assert.ok(g.setPersonalities('militarista','oportunista'))
    // Una represalia moviliza todas las tropas disponibles en el mismo paso.
    Object.assign(g.teams[1],{wave:40,wrath:true})
    for(const span of g.entities.filter(e=>e.type==='bridge'&&cut.includes(e.z)))span.hp=0
    g.step(43)
    return g
  }
  const game=launch(),raid=game.teams[1].raid
  assert.equal(new Set(raid.crossings).size,2)
  const restored=createGame()
  assert.ok(restored.load(game.save()))
  assert.deepEqual(restored.teams[1].raid,raid)
  const land=restored.entities.filter(u=>raid.ids.includes(u.id)&&!defs[u.type].air)
  assert.ok(land.every(u=>u.task==='attack'&&u.target===raid.target))
  const expected=new Set(raid.crossings),observed=new Set()
  assert.deepEqual(new Set(land.map(u=>u.via.z)),expected)
  for(let i=0;i<800&&observed.size<2;i++){
    restored.step(.1)
    for(const u of land)if(u.hp>0&&Math.abs(u.x-river(u.z))<1)
      observed.add(crossings.find(z=>Math.abs(u.z-z)<=3))
  }
  assert.deepEqual(observed,expected)
  if(delta){
    const partial=launch([crossings[0]])
    assert.deepEqual(new Set(partial.teams[1].raid.crossings),new Set(crossings.slice(1)))
    const single=launch(crossings.slice(0,2))
    const wave=single.teams[1].raid
    assert.ok(wave&&!wave.crossings)
    assert.ok(single.entities.filter(u=>wave.ids.includes(u.id)&&!defs[u.type].air).every(u=>u.via.z===crossings[2]))
  }
}
