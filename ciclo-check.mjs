// Captura la misma vista a distintas horas y las reúne en output/ciclo/ciclo.jpg.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('output/ciclo',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:960,height:540}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  localStorage.setItem('austral-clima','0')
  localStorage.setItem('austral-dificultad','tranquila')
  const raf=requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(()=>cb(0))
 })
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#start')
 const shots=[]
 let last=0
 for(const hour of [9,12,15,17.5,18.5,19.5,21,24,29,30.5,31.5,33]){
  const time=(hour-9)*10
  const s=await page.evaluate(ms=>{window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},(time-last)*1000)
  last=time
  assert.ok(Math.abs(s.hour-hour%24)<.05||Math.abs(s.hour-hour%24)>23.9)
  shots.push([await page.locator('#time').innerText(),(await page.screenshot({type:'jpeg',quality:80})).toString('base64')])
 }
 const sheet=await browser.newPage({viewport:{width:1440,height:1160}})
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,480px);font:14px sans-serif;background:#111;color:#fff">'+
  shots.map(([t,b])=>'<div><img width=480 height=270 src="data:image/jpeg;base64,'+b+'"><br>'+t.replace('\n',' ')+'</div>').join(''))
 await sheet.waitForTimeout(300)
 await sheet.screenshot({path:'output/ciclo/ciclo.jpg'})
 assert.deepEqual(errors,[])
 console.log(shots.map(([t])=>t.replace('\n',' ')).join(' | '))
}finally{await browser.close()}
