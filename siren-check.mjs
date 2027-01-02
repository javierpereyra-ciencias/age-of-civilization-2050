import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createGame} from './sim.js'
import {mkdir} from 'node:fs/promises'
await mkdir('output/alarma',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 for(const scenario of ['capital','critical','approach']){
  const critical=scenario==='critical'
  const g=createGame()
  const find=(type,team=0)=>g.entities.find(e=>e.team===team&&e.type===type)
  const tower=find('siren'),hq=find('hq')
  hq.enemyHitAt=0
  if(scenario==='approach'){
   delete hq.enemyHitAt
   Object.assign(find('tank',1),{x:hq.x+10,z:hq.z,cool:30,burst:{target:hq.id,left:1,wait:1}})
  }else if(critical)hq.hp=300
  else{
   tower.hp=1
   Object.assign(find('tank',1),{x:tower.x+5,z:tower.z,cool:30,burst:{target:tower.id,left:1,wait:.7}})
  }
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(game=>{
   localStorage.setItem('austral-partida-'+game.map,JSON.stringify({game,camera:{x:27,z:51,a:1.3,d:24}}))
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },g.save())
  await page.goto(new URL('./Jugar.html',import.meta.url).href)
  await page.click('#resume',{timeout:7000})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio.radio.ready,null,{timeout:6000})
  const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);const s=JSON.parse(window.render_game_to_text());return [s.danger,s.audio.siren,s.audio.radio.last,s.entities.find(e=>!e.team&&e.type==='siren')?.sounding]},ms)
  if(scenario==='approach'){
   assert.deepEqual(await step(250),['approach',false,'approach0',false])
   await page.screenshot({path:'output/alarma/approach.jpg'})
   assert.deepEqual(await step(900),['capital',true,'capital0',true])
   await page.click('#emergency')
   const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
   assert.equal((await state()).camera.z,hq.z)
   await page.click('[data-alarm=send]')
   const after=await state()
   assert.ok(after.entities.some(e=>e.team===0&&e.task==='advance'))
   assert.ok([after.audio.radio.last,after.audio.radio.queued].some(k=>/^reinforce|^fly/.test(k)))
   for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await step(0)
    await page.screenshot({path:'output/alarma/mobile-'+width+'.jpg'})
    const rect=await page.locator('#emergency').boundingBox()
    assert.ok(rect&&rect.y>=0&&rect.x>=0&&rect.x+rect.width<=width)
   }
   assert.deepEqual(errors,[])
   await page.close()
   continue
  }
  const level=scenario
  assert.deepEqual(await step(250),[level,true,level+'0',true])
  await page.screenshot({path:'output/alarma/'+level+'.jpg'})
  await page.click('[data-act=sound]')
  assert.equal((await step(0))[1],false)
  await page.click('[data-act=sound]')
  assert.equal((await step(100))[1],true)
  if(!critical){
   const down=await step(700)
   console.log(down)
   assert.deepEqual(down.slice(0,2),['capital',false])
   assert.equal(down[2],'down0')
   assert.equal(down[3],undefined)
  }else assert.deepEqual((await step(6100)).slice(0,3),['',false,'relief0'])
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
