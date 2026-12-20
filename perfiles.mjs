import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try {
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(new URL('comparativa/index.html',import.meta.url).href)
 for(const p of ['base','neutro','primerSol','urban','previa','sinSondas','rendimiento','realista','cinematografico']){
  await page.selectOption('#right',p)
  for(const b of await page.locator('button').all()){
   await b.click()
   await page.evaluate(()=>Promise.all(Array.from(document.images,x=>x.decode())))
  }
 }
 await page.selectOption('#right','realista')
 await page.click('button[value=capital]')
 await page.selectOption('#left','conceptos')
 for(const value of ['puente','capital']){
  await page.click('button[value='+value+']')
  await page.evaluate(()=>Promise.all(Array.from(document.images,x=>x.decode())))
  assert.ok((await page.locator('#before').getAttribute('src')).endsWith(value+'.png'))
  assert.ok((await page.locator('#after').getAttribute('src')).endsWith(value+'-limpia.jpg'))
 }
 await page.locator('input').press('ArrowRight')
 assert.equal(await page.locator('input').inputValue(),'46')
 await page.screenshot({path:'output/visor.jpg'})
 await page.click('a')
 await page.click('#start')
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()))
 const key=k=>page.keyboard.press(k)
 const profiles=['Realista','Cinematográfico','Rendimiento']
 for(let i=0;i<6;i++){
  const s=await state()
  assert.equal(s.profile,profiles[i%3])
  await key('p')
  await page.click('[data-act=quality]')
  assert.equal((await state()).profile,profiles[(i+1)%3])
  await key('p')
  await page.waitForTimeout(180)
  console.log(i,(await state()).profile,await page.evaluate(()=>[document.querySelector('#world').width,document.querySelector('#world').height]))
 }
 await key('v')
 assert.ok(await page.locator('#hud').isHidden())
 await page.mouse.move(740,382)
 await page.mouse.wheel(0,-1300)
 await page.waitForFunction(()=>JSON.parse(render_game_to_text()).camera.d===15)
 await page.screenshot({path:'comparativa/inspeccion.jpg',quality:91})
 await key('v')
 assert.ok(await page.locator('#hud').isVisible())
 const data=async key=>JSON.parse(await readFile('comparativa/'+key+'/datos.json','utf8'))
 const original=await data('base')
 for(const p of ['neutro','primerSol','urban','previa','sinSondas','rendimiento','realista','cinematografico']){
  assert.deepEqual((await data(p)).states,original.states)
 }
 assert.deepEqual(errors,[])
 console.log('Visor, 54 capturas y dos pares con conceptos, seis cambios, zoom, interfaz y estados OK')
}finally{await browser.close()}
