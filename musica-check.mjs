import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const source=(await readFile('music/intro_menu.mp3')).toString('base64')
// Las dos políticas a la vez: con inicio automático y con la música bloqueada hasta un gesto.
await Promise.all([false,true].map(async auto=>{
 const policy=auto?'no-user-gesture-required':'document-user-activation-required'
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy='+policy]})
 try{
  const page=await browser.newPage({offline:true,viewport:auto?{width:1280,height:720}:{width:390,height:844}})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{
   const Native=window.Audio
   window.Audio=class extends Native{
    constructor(src){super(src);window.track=this}
   }
  })
  await page.goto(new URL('./Jugar.html',import.meta.url).href)
  await page.waitForFunction(()=>window.track?.readyState>=2)
  assert.equal(await page.evaluate(b64=>track.src.split(',')[1]===b64,source),true)
  // La portada muestra el inicio directamente, sin pantalla previa.
  assert.ok(await page.locator('#start').isVisible())
  assert.ok(await page.locator('#level').isVisible())
  const button=page.locator('#introMusic')
  assert.ok(await button.isVisible())
  assert.equal(await page.evaluate(()=>track.paused),!auto)
  await page.screenshot({path:'output/entrada-'+(auto?'escritorio':'celular')+'.jpg',type:'jpeg'})
  // Bloqueada por el navegador, el primer toque cualquiera la enciende.
  if(!auto){
   assert.equal(await button.innerText(),'Escuchar intro')
   await button.click()
  }
  await page.waitForFunction(()=>track.currentTime>.12&&!track.paused)
  await page.waitForFunction(()=>document.querySelector('#introMusic').getAttribute('aria-pressed')==='true')
  await button.click()
  await page.click('#level')
  assert.ok(await page.evaluate(()=>track.paused))
  await button.click()
  await page.waitForFunction(()=>!track.paused)
  await page.click('#intro .eyebrow')
  const peak=await page.evaluate(async()=>{
   const ctx=new AudioContext(),analyser=ctx.createAnalyser()
   ctx.createMediaElementSource(track).connect(analyser).connect(ctx.destination)
   await ctx.resume()
   const data=new Float32Array(analyser.fftSize)
   let peak=0
   for(let i=0;i<15;i++){
    await new Promise(r=>setTimeout(r,60))
    analyser.getFloatTimeDomainData(data)
    peak=Math.max(peak,...data.map(Math.abs))
   }
   return peak
  })
  console.log(policy,'pico de la señal',peak)
  assert.ok(peak>.005)
  await page.click('[data-act=help]')
  await page.click('[data-act=close]')
  assert.ok(await page.evaluate(()=>!track.paused),'Nada la apaga en la portada')
  await page.click('[data-map=delta]')
  await page.waitForSelector('[data-map=delta][aria-pressed=true]')
  await page.waitForFunction(()=>window.track?.readyState>=2)
  await page.click('#intro .eyebrow')
  await page.waitForFunction(()=>!track.paused)
  await page.evaluate(()=>{track.currentTime=track.duration-.18})
  await page.waitForFunction(()=>track.currentTime<2&&!track.paused)
  console.log(policy,await page.evaluate(()=>({duration:track.duration,loop:track.loop,volume:track.volume})))
  await page.click('#start')
  // Solo acompaña la portada: al empezar se apaga y nada la vuelve a encender.
  assert.ok(await page.evaluate(()=>track.paused&&track.volume===0))
  await page.click('[data-act=sound]')
  await page.click('[data-act=sound]')
  await page.click('[data-act=pause]')
  await page.click('[data-act=close]')
  await page.keyboard.press('m')
  await page.waitForTimeout(500)
  assert.ok(await page.evaluate(()=>track.paused),'Sin música durante la partida')
  assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).mode),'play')
  if(auto){
   await page.evaluate(()=>window.advanceTime(35000))
   await page.reload()
   await page.waitForFunction(()=>window.track?.currentTime>.1&&!track.paused)
   await page.click('#resume')
   assert.ok(await page.evaluate(()=>track.paused&&track.volume===0&&JSON.parse(render_game_to_text()).mode==='play'))
  }else{
   await page.reload()
   await page.waitForFunction(()=>window.track?.readyState>=2)
   assert.ok(await page.evaluate(()=>track.paused))
   await page.click('#start')
   assert.ok(await page.evaluate(()=>track.paused&&track.volume===0))
   await page.reload()
   await page.waitForFunction(()=>window.track?.readyState>=2)
   // Una tecla también la enciende, sin iniciar la partida.
   await page.keyboard.press('Tab')
   await page.waitForFunction(()=>track.currentTime>.1&&!track.paused)
   assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).mode),'intro')
   await page.click('#start')
   await page.waitForFunction(()=>track.paused&&track.volume===0,null,{timeout:4000})
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}))
