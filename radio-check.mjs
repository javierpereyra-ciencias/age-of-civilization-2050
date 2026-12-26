// node radio-check.mjs — comprueba las voces incluidas en la versión autónoma.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 page.on('websocket',socket=>errors.push(socket.url()))
 const key=k=>page.keyboard.press(k)
 const audio=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).audio)
 const waitRadio=(expected,timeout=4000)=>page.waitForFunction(fields=>{
  const radio=JSON.parse(window.render_game_to_text()).audio?.radio
  return radio&&Object.entries(fields).every(([field,value])=>radio[field]===value)
 },expected,{timeout})
 const sound=page.locator('[data-act=sound]')
 await page.goto(new URL('./Jugar.html',import.meta.url).href)
 await page.click('#start')
 await waitRadio({ready:true},15000)
 const start=performance.now()
 await key('b')
 await waitRadio({last:'worker',playing:true})
 await key('b')
 await key('b')
 assert.ok(performance.now()-start<4000,'Las tres selecciones deben ocurrir en menos de 4 s')
 await waitRadio({last:'che',playing:true})
 await key('p')
 const paused=await audio()
 assert.equal(paused.paused,true)
 assert.equal(paused.radio.playing,false,'La pausa debe cortar la voz')
 await key('p')
 assert.equal((await audio()).paused,false)
 await key('m')
 await waitRadio({playing:true})
 await sound.click()
 const muted=await audio()
 assert.equal(muted.muted,true)
 assert.equal(muted.radio.playing,false,'Silenciar debe cortar la voz')
 await sound.click()
 assert.equal((await audio()).muted,false)
 await key('m')
 const map=await page.locator('#mini').boundingBox()
 await page.mouse.click(map.x+map.width*72/120,map.y+map.height/2,{button:'right'})
 await waitRadio({last:'move',playing:true})
 await waitRadio({playing:false},10000)
 await page.mouse.click(map.x+map.width*45/120,map.y+map.height/2,{button:'right'})
 await waitRadio({last:'fly',playing:true})
 // Esperar la alerta de daño estructural, independiente de las bajas de unidades.
 await key('m')
 await page.mouse.click(map.x+map.width*30/120,map.y+map.height*66/120,{button:'right'})
 let shout=false
 await page.evaluate(()=>window.advanceTime(110000))
 for(let i=0;i<450&&!shout;i++){
  const s=await page.evaluate(()=>{window.advanceTime(1800);const t=document.querySelector('#toast');return {text:t.hidden?'':t.textContent,winner:JSON.parse(window.render_game_to_text()).winner,last:JSON.parse(window.render_game_to_text()).audio.radio.last}})
  if(s.winner!==null)break
  shout=/¡Defiendan, boludos! · .+ bajo ataque/.test(s.text)
  if(shout)assert.equal(s.last,'defiendan','El aviso también se escucha')
 }
 assert.ok(shout,'La central debe avisar al recibir daño una estructura')
 await page.evaluate(()=>window.advanceTime(900000))
 if(await page.locator('[data-act=rebuild]').isVisible()){
  await page.click('[data-act=close]')
  await page.evaluate(()=>window.advanceTime(900000))
 }
 await waitRadio({last:'loss'})
 assert.deepEqual(errors,[],'Se detectaron errores o intentos de conexión')
 console.log('Radio sin conexión verificada. Obrero, repetición, pausa, silencio y movimiento.')
}finally{
 await browser.close()
}
