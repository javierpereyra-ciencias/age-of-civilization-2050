import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs,smokeRules} from './sim.js'
await mkdir('output/humo',{recursive:true})

// Dos blindados propios frente a tres rivales quietos y sin munición, al alcance de la vista.
const g=createGame(1)
for(const t of g.teams)Object.assign(t,{wave:1e9,nextDrop:1e9})
const data=g.save(),base=data.entities.find(e=>e.type==='tank')
const add=(type,team,x,z)=>{
 const id=data.inner.counter++,{hp}=defs[type]
 data.entities.push({...base,id,type,team,x,z,yaw:Math.PI/2*(team?-1:1),hp,maxHp:hp,progress:1,task:'idle',hold:true,target:null,path:[],queue:[],cool:1e9})
 return id
}
const a=add('tank',0,44,40),b=add('tank',0,44,43),foes=[add('tank',1,51.5,40),add('tank',1,51.5,42.6),add('soldier',1,53,41)]
const save=JSON.stringify({game:data,camera:{x:48,z:41,a:.35,d:20},groups:{1:[a,b]}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const [name,viewport] of [['escritorio',{width:1366,height:768}],['celular',{width:844,height:390}]]){
  const page=await browser.newPage({viewport,offline:true}),errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window)
   window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },save)
  await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
  const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
  const shot=k=>page.screenshot({path:'output/humo/'+name+'-'+k+'.jpg',quality:92})
  await page.click('#resume')
  let s=await step(100)
  const screen=Object.fromEntries(s.entities.map(e=>[e.id,e.screen]))
  assert.equal(await page.locator('[data-act=smoke]').count(),0,'Sin un blindado elegido no aparece')
  assert.deepEqual(s.concealed,[])
  // Un clic sobre un rival a la vista lo elige.
  await page.mouse.click(screen[foes[0]].x,screen[foes[0]].y)
  assert.deepEqual((await step(50)).selected,[foes[0]])
  await page.keyboard.press('1')
  await step(50)
  const button=page.locator('[data-act=smoke]')
  assert.match(await button.innerText(),/Humo ×2/)
  const box=await button.boundingBox()
  assert.ok(box.x>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height,'El botón entra en pantalla')
  await shot('antes')
  if(name==='celular')await button.click();else await page.keyboard.press('c')
  s=await step(1500)
  assert.equal(s.clouds.length,1,'Una sola cortina para dos blindados juntos')
  assert.match(await button.innerText(),/Humo ×1/,'El otro guarda su carga')
  assert.deepEqual(s.concealed.sort(),foes.slice().sort(),'Los tres rivales dejan de verse')
  await shot('cortina')
  await page.keyboard.press('Escape')
  await page.mouse.click(screen[foes[0]].x,screen[foes[0]].y)
  s=await step(50)
  assert.ok(!s.selected.includes(foes[0]),'No se puede elegir a quien no se ve')
  s=await step(smokeRules.time*1000)
  assert.deepEqual([s.clouds.length,s.concealed.length],[0,0])
  await shot('despues')
  await page.keyboard.press('1')
  await step(50)
  await page.keyboard.press('c')
  await step(50)
  assert.match(await button.innerText(),/Humo \d+ s/)
  await page.keyboard.press('c')
  assert.match(await page.locator('#toast').innerText(),/Humo recargando/i)
  assert.deepEqual(errors,[])
  console.log(name,'verificado')
  await page.close()
 }
}finally{await browser.close()}
