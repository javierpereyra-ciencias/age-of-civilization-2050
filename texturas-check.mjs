// Tropas y vehículos de los tres bandos, de cerca, para revisar sus acabados.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {createGame,defs} from './sim.js'
const folder='output/texturas'+(process.argv[2]?'/'+process.argv[2]:'')
await mkdir(folder,{recursive:true})
const rows={tropas:['soldier','gunner','cluster','para','architect','engineer','geologist'],vehiculos:['tank','tomahawk','worker','heli','drone']}
function prepared(name,time){
 const g=createGame(1),list=rows[name],hq=g.entities.find(e=>e.type==='hq'&&!e.team)
 const free=g.entities.filter(e=>defs[e.type].unit),gap=name==='tropas'?1.25:2.7,rowsZ=name==='tropas'?1.7:2.7
 const x0=hq.x+20,z0=hq.z+1.6;let n=0
 for(let row=0;row<2;row++)list.forEach((type,i)=>Object.assign(free[n++]??{}, {type,team:0,cool:900,x:x0+(i-(list.length-1)/2)*gap,z:z0+(row-.5)*rowsZ,yaw:row?.5:2.6,hp:defs[type].hp,maxHp:defs[type].hp,task:'idle',target:null,path:[],team:row?0:1}))
 free.slice(n).forEach(e=>e.hp=0)
 for(const r of g.teams.slice(1))r.wave=1e9
 const game=g.save();if(time)game.time=time
 return JSON.stringify({game,camera:{x:x0,z:z0+2.4,a:0,d:6},groups:{}})
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 await Promise.all(Object.keys(rows).map(async name=>{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768},deviceScaleFactor:1.6}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(save=>{
   localStorage.setItem('austral-partida-valle',save)
   const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(()=>cb(0))
  },prepared(name))
  await page.goto(new URL('./Jugar.html',import.meta.url).href,{timeout:30000})
  await page.click('#resume');await page.evaluate(()=>window.advanceTime(50))
  await page.keyboard.press('Escape');await page.evaluate(()=>window.advanceTime(50))
  await page.screenshot({path:folder+'/'+name+'.jpg',quality:93,clip:{x:150,y:120,width:1100,height:560}})
  assert.deepEqual(errors,[])
 }))
 console.log('Texturas verificadas')
}finally{await browser.close()}
