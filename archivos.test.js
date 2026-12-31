import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'
import {createArchive} from './archivos.js'

function setup(){
 const cache=new Map()
 const storage={
  getItem:k=>cache.get(k)??null,
  setItem:(k,v)=>cache.set(k,v),
  removeItem:k=>cache.delete(k)
 }
 const archive=createArchive(storage,'valle')
 const g=createGame()
 g.setPersonalities('tecnologica','defensiva')
 const save=()=>({game:g.save(),camera:{x:28,z:60,a:.3,d:39},groups:{1:[1]},date:Date.now(),thumbnail:'data:image/jpeg;base64,QUJD'})
 return {storage,cache,archive,g,save}
}

test('Tres autoguardados y tres manuales independientes por escenario',()=>{
 const {archive:a,storage,cache,g,save}=setup()
 const times=()=>a.list().map(({data})=>data?.game.time)
 for(let i=1;i<=3;i++){
  g.step(1)
  a.write('manual'+i,save())
  a.auto(save())
 }
 g.step(1)
 a.auto(save())
 assert.deepEqual(times().map(Math.round),[4,3,2,1,2,3])
 assert.equal(JSON.parse(cache.get('austral-partida-valle')).game.time,g.time)
 a.remove('manual2')
 assert.equal(a.read('manual2'),null)
 assert.ok(a.read('manual1'))
 assert.ok(createArchive(storage,'delta').list().every(e=>!e.data))
 assert.throws(()=>a.write('manual4',save()))
})

test('Una cuota agotada al rotar conserva tanto la principal como sus copias',()=>{
 const {storage,cache,archive:a,g,save}=setup()
 for(let i=0;i<3;i++){g.step(2);a.auto(save())}
 const previous=new Map(cache),set=storage.setItem
 for(let index=1;index<=3;index++){
  let n=0
  storage.setItem=(k,v)=>{
   if(++n===index)throw Error('QuotaExceededError')
   set(k,v)
  }
  g.step(1)
  assert.throws(()=>a.auto(save()),/espacio/)
  assert.deepEqual(cache,previous)
 }
 const unavailable=createArchive(null,'valle')
 assert.throws(()=>unavailable.auto(save()))
 assert.throws(()=>unavailable.write('manual1',save()))
 assert.equal(unavailable.read('auto'),null)
 assert.ok(unavailable.decode(unavailable.encode(save())).game)
})

test('El JSON evoluciona igual al restaurar y admite partidas históricas sin miniatura',()=>{
 const {archive:a,g,save,cache}=setup()
 g.step(141)
 const data=save()
 const text=a.encode(data),copy=a.decode(text)
 assert.deepEqual(copy,JSON.parse(JSON.stringify(data)))
 const twin=createGame()
 assert.ok(twin.load(copy.game))
 g.step(15)
 twin.step(15)
 assert.equal(JSON.stringify(twin.save()),JSON.stringify(g.save()))
 cache.set('austral-partida-valle',JSON.stringify({game:data.game,camera:data.camera,groups:data.groups}))
 assert.equal(a.read('auto').game.time,data.game.time)
})

test('Los archivos incompatibles o alterados no reemplazan una copia válida',()=>{
 const {archive:a,save}=setup()
 const raw=a.encode(save())
 a.write('manual1',a.decode(raw))
 for(const edit of [
  d=>d.game.map='cordillera',d=>d.game.version=9,d=>d.game.time=-1,
  d=>d.game.entities[0].type='toString',d=>d.game.entities[0].queue.push({key:'inexistente',progress:0}),
  d=>d.game.entities[0].id=d.game.entities[1].id,d=>d.game.entities[1].path=[null],
  d=>d.game.teams[1].tech=['<script>'],d=>d.game.weather.kind='fantasma',
  d=>d.groups={1:'hola'},d=>d.camera.x='visitante',d=>d.thumbnail='https://host/foto',
  d=>d.game.teams[0].constructor={},d=>d.game.teams[0].title='<b>'
 ]){
  const copy=a.decode(raw)
  edit(copy)
  assert.throws(()=>a.write('manual1',copy))
  assert.equal(a.encode(a.read('manual1')),raw)
 }
 assert.throws(()=>a.decode(raw.replace('"groups":{','"groups":{"__proto__":{},')))
 assert.throws(()=>a.decode('{'))
 assert.throws(()=>a.decode(' '.repeat(4194305)))
})
