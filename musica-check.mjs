import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const source=(await readFile('music/intro_menu.mp3')).toString('base64')
for(const auto of [false,true]){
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
  const button=page.locator('#introMusic')
  assert.equal(await page.evaluate(b64=>track.src.split(',')[1]===b64,source),true)
  assert.equal(await page.evaluate(()=>track.paused),!auto)
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  if(!auto)await page.keyboard.press('ArrowRight')
  await page.waitForFunction(()=>track.currentTime>.12&&!track.paused)
  assert.equal(await button.getAttribute('aria-label'),'Silenciar música')
  await button.click()
  await page.waitForFunction(()=>track.paused)
  await page.click('[data-map=delta]')
  await page.waitForSelector('[data-map=delta][aria-pressed=true]')
  await page.waitForFunction(()=>window.track?.readyState>=2)
  assert.equal(await page.evaluate(()=>track.paused&&!track.autoplay),true)
  await page.click('#intro .eyebrow')
  assert.ok(await page.evaluate(()=>track.paused))
  await button.click()
  await page.evaluate(()=>{track.currentTime=track.duration-.18})
  await page.waitForFunction(()=>track.currentTime<2&&!track.paused)
  console.log(policy,await page.evaluate(()=>({duration:track.duration,loop:track.loop,volume:track.volume})))
  await page.click('#start')
  await page.waitForFunction(()=>track.paused&&track.volume===0)
  assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).mode),'play')
  if(!auto){
   await page.reload()
   await page.waitForFunction(()=>window.track?.readyState>=2)
   assert.ok(await page.evaluate(()=>track.paused))
   await page.click('#start')
   await page.waitForFunction(()=>track.currentTime>.1&&!track.paused)
   await page.click('[data-act=sound]')
   await page.waitForFunction(()=>track.paused)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
