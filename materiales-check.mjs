// Entrar a partidas preparadas desde el HTML autónomo, sin exponer mandos de prueba.
import {chromium} from 'playwright'
import {createGame} from './sim.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const folder='output/fases/materiales'
await mkdir(folder,{recursive:true})
function sample(damaged,rain){
 const g=createGame(1),own=type=>g.entities.find(e=>e.type===type&&!e.team)
 for(const t of g.teams)t.wave=t.nextDrop=1e9
 const city=g.teams[0]
 city.tech.push('grid')
 Object.assign(city,{metal:5000,crystal:5000})
 assert.equal(g.build(own('architect').id,'nuclear',16,48),undefined)
 const plant=own('nuclear'),tank=own('tank')
 Object.assign(plant,{progress:1,hp:damaged?122:plant.maxHp})
 g.order([own('architect').id],null,null)
 Object.assign(tank,{x:11,z:51})
 g.order([tank.id],21,51)
 const game=g.save()
 game.time=27
 game.inner.sky=game.inner.before=rain?'lluvia':'despejado'
 game.inner.skyAt=27
 return JSON.stringify({game,camera:{x:16,z:48,d:15,a:.18},groups:{}})
}
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const [profile,name,damage,rain] of [
  ['realista','central',false,false],['realista','desgaste',true,false],
  ['realista','lluvia',true,true],['cinematografico','cine',false,false],['rendimiento','movil',false,true]
 ]){
  const errors=[],page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },sample(damage,rain))
  await page.goto(new URL('./Jugar.html?perfil='+profile,import.meta.url).href)
  await page.click('#resume')
  const state=await page.evaluate(()=>{
   for(let i=0;i<16;i++)advanceTime(125)
   return JSON.parse(render_game_to_text())
  })
  const plant=state.entities.find(e=>e.type==='nuclear')
  assert.equal(plant.hp<200,damage)
  assert.equal(state.weather.rain>0,rain)
  assert.ok(state.entities.find(e=>e.type==='tank'&&!e.team).x>12)
  assert.equal(state.sharpness,1)
  await page.screenshot({path:folder+'/'+name+'.jpg',quality:95})
  assert.deepEqual(errors,[])
  console.log(name,state.profile,state.weather.kind,plant.hp)
  await page.close()
 }
}finally{await browser.close()}
