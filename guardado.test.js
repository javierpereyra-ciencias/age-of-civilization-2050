import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Cada escenario se elige al cargar los módulos: este archivo se ejecuta una vez por mapa.
const map=process.env.AUSTRAL_MAPA
if(!map){
 for(const id of ['valle','cordillera','delta'])test('Guardado en '+id,()=>{
  const env={...process.env,AUSTRAL_MAPA:id}
  delete env.NODE_TEST_CONTEXT
  const run=spawnSync(process.execPath,['--test','--test-reporter=tap',fileURLToPath(import.meta.url)],{env,encoding:'utf8'})
  assert.equal(run.status,0,run.stdout+run.stderr)
  assert.match(run.stdout,/# pass [1-9]/)
 })
}else{
 globalThis.location={hash:'#'+map}
 const {createGame,infantry}=await import('./sim.js')
 const {crossings}=await import('./world.js')
 const text=g=>JSON.stringify(g.save())
 const run=(g,seconds)=>{for(let i=0;i<seconds*20&&g.winner===null;i++)g.step(.05)}
 // Pasa por texto, como en localStorage, y sobre una partida con otra semilla.
 const recover=saved=>{
  const g=createGame(99)
  assert.equal(g.load(JSON.parse(saved)),true)
  return g
 }
 function play(){
  const g=createGame(3),own=type=>g.entities.find(e=>!e.team&&e.type===type)
  g.train(own('hq').id,'soldier')
  g.train(own('hq').id,'gunner')
  g.train(own('factory').id,'tank')
  g.build(own('engineer').id,'turret',35,62)
  return g
 }

 test('Una partida recuperada evoluciona igual que la original',()=>{
  const g=play()
  // Cortes en momentos distintos: producción, oleadas en camino y ráfagas a medias.
  for(const pause of [4.35,30,95,60,50]){
   run(g,pause)
   assert.equal(g.winner,null)
   const saved=text(g),copy=recover(saved)
   assert.equal(text(copy),saved)
   const twin=recover(saved)
   run(copy,40);run(twin,40)
   assert.equal(text(copy),text(twin))
   const original=recover(saved)
   assert.notEqual(original.entities[0],g.entities[0])
  }
  const saved=text(g),copy=recover(saved)
  run(g,120);run(copy,120)
  assert.equal(copy.winner,g.winner)
  assert.equal(text(copy),text(g))
 })

 test('La copia no cambia al seguir jugando',()=>{
  const g=play(),saved=g.save(),before=JSON.stringify(saved)
  run(g,10)
  assert.equal(JSON.stringify(saved),before)
  const copy=createGame()
  assert.ok(copy.load(saved))
  run(copy,10)
  assert.equal(JSON.stringify(saved),before)
 })

 if(map==='delta')test('Los pasajeros se conservan y pueden bajar',()=>{
  const g=play()
  run(g,40)
  const carrier=g.entities.find(e=>e.cargo),troops=g.entities.filter(e=>!e.team&&infantry.includes(e.type))
  assert.ok(carrier&&troops.length)
  g.order(troops.map(e=>e.id),carrier.x,carrier.z,carrier.id)
  run(g,30)
  assert.ok(carrier.cargo.length)
  const copy=recover(text(g)),twin=copy.entities.find(e=>e.id===carrier.id),count=twin.cargo.length
  assert.equal(count,carrier.cargo.length)
  assert.equal(copy.unload(twin.id),undefined)
  assert.equal(twin.cargo.length,0)
 })

 test('Una partida vieja con camiones los convierte en mineros sin perder la tropa',()=>{
  const g=createGame(3),old=g.save(),of=type=>old.entities.find(e=>!e.team&&e.type===type)
  const tank=of('tank'),aboard={...tank,id:9001,type:'soldier',hp:50,maxHp:90},waiting={...tank,id:9002,type:'soldier',hp:90,maxHp:90,task:'board',target:tank.id}
  Object.assign(tank,{type:'truck',hp:110,maxHp:220,cargo:[aboard]})
  old.entities.push(waiting)
  of('factory').queue.push({key:'truck',progress:.5,tech:false})
  const metal=old.teams[0].metal,copy=createGame()
  assert.equal(copy.load(old),true)
  assert.equal(copy.teams[0].metal,metal+90)
  assert.ok(!copy.entities.some(e=>e.type==='truck'||e.queue.length))
  const find=id=>copy.entities.find(e=>e.id===id)
  assert.equal(find(tank.id).type,'worker')
  assert.equal(find(tank.id).hp,38)
  assert.equal(find(9001).hp,50)
  assert.equal(find(9002).task,'idle')
  run(copy,5)
  assert.equal(find(tank.id).task,'gather')
 })

 test('Rechaza copias dañadas, viejas o de otro mapa sin alterar la partida',()=>{
  const g=createGame(1),before=text(g),good=()=>JSON.parse(before)
  const bad=[null,undefined,{},7,'x',{...good(),version:0},{...good(),map:'otro'},{...good(),entities:[]},{...good(),teams:[]}]
  const odd=good();odd.entities[2].type='castillo';bad.push(odd)
  const nan=good();nan.entities[2].x=null;bad.push(nan)
  const inner=good();delete inner.inner;bad.push(inner)
  for(const data of bad)assert.equal(g.load(data),false)
  assert.equal(text(g),before)
 })

 if(map==='delta')test('Un puente destruido sigue cortado al recuperar',()=>{
  const g=createGame(),span=g.entities.find(e=>e.type==='bridge'&&e.z===crossings[1])
  span.hp=0
  run(g,1)
  const copy=recover(text(g))
  assert.deepEqual(copy.entities.filter(e=>e.type==='bridge').map(e=>e.z),[crossings[0],crossings[2]])
  const crossed=g=>{
   const tank=g.entities.find(e=>!e.team&&e.type==='tank')
   g.order([tank.id],120,80)
   let through=false
   for(let i=0;i<2400;i++){
    g.step(.05)
    if(Math.abs(tank.z-crossings[1])<=3&&Math.abs(tank.x-80)<8)through=true
   }
   return through
  }
  assert.equal(crossed(copy),false)
 })
}
