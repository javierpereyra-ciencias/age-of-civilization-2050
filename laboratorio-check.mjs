// Laboratorio: se construye con un toque, y cada mejora dice qué da, cuánto cuesta y qué le falta.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('output/laboratorio',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const run=async(name,options)=>{
 const page=await (await browser.newContext({offline:true,...options})).newPage(),errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  Element.prototype.requestFullscreen=async()=>{}
  const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
 const step=ms=>page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
 const shot=n=>page.screenshot({path:'output/laboratorio/'+name+'-'+n+'.jpg',quality:92})
 const need=k=>page.locator('[data-for='+k+']').innerText()
 const lab=s=>s.entities.find(e=>!e.team&&e.type==='lab')
 await page.click('#start');await step(100)
 await page.click('#quick [data-act=home]');await step(100)
 if(!await page.locator('[data-act=lab]').count()){
  const {width,height}=page.viewportSize()
  await page.mouse.click(width/2,height/2);await step(100)
 }
 await shot('centro')
 if(name==='escritorio'){
  const rows=await page.evaluate(()=>new Set([...document.querySelectorAll('#commands .actions button')].map(b=>Math.round(b.getBoundingClientRect().bottom))).size)
  assert.equal(rows,1,'El centro cívico entra en una fila')
 }
 await page.click('[data-act=lab]')
 let s=await step(200)
 assert.ok(lab(s),'El laboratorio queda en obra')
 await shot('obra')
 for(let i=0;i<60&&lab(s).progress<1;i++)s=await step(1000)
 assert.equal(lab(s).progress,1)
 await page.keyboard.press('z');await step(100)
 assert.equal(await need('flight'),'Primero: Automatización')
 await shot('panel')
 // Ningún texto se sale de su botón ni el panel de la pantalla.
 const bad=await page.evaluate(()=>{
  const out=[],c=document.querySelector('#commands').getBoundingClientRect()
  if(c.left<0||c.right>innerWidth+1||c.top<0)out.push('panel')
  for(const b of document.querySelectorAll('.tree .actions button')){
   const q=b.getBoundingClientRect()
   for(const t of b.querySelectorAll('b,small,.need')){
    const r=document.createRange();r.selectNodeContents(t)
    const p=r.getBoundingClientRect()
    if(p.right>q.right||p.bottom>q.bottom+1||p.top<q.top-1)out.push(t.textContent)
   }
  }
  return out
 })
 assert.deepEqual(bad,[])
 for(let i=0;i<40&&/Faltan/.test(await need('auto'));i++)await step(1000)
 await page.click('[data-key=auto]');await step(3000)
 assert.match(await need('auto'),/Investigando/);await shot('investigando')
 for(let i=0;i<40&&!s.teams[0].tech.includes('auto');i++)s=await step(1000)
 assert.equal(await need('auto'),'✓ Lista')
 assert.doesNotMatch(await need('flight'),/Primero/)
 await shot('lista')
 assert.deepEqual(errors,[])
}
try{
 const touch={hasTouch:true,isMobile:true}
 const done=await Promise.allSettled([run('escritorio',{viewport:{width:1366,height:768}}),
  run('movil',{viewport:{width:390,height:844},...touch}),run('apaisado',{viewport:{width:844,height:390},...touch})])
 for(const r of done)if(r.status==='rejected')console.error(r.reason)
 if(done.some(r=>r.status==='rejected'))process.exitCode=1
 else console.log('Laboratorio verificado')
}finally{await browser.close()}
