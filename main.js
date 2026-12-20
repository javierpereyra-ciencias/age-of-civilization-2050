import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {createGame,defs,techs} from './sim.js'
import {createView,colors,clamp} from './view.js'
const g=createGame(),v=createView(g),f=v.focus


import {createElement,ArrowRight,CircleQuestionMark,Pause,Gem,Pickaxe,Zap,Users,Sun,Moon,Volume2,VolumeX,House,Factory,FlaskConical,Wind,Waves,Atom,Truck,Helicopter,Bot,Shield,Cpu,Network,Plane,Building2,Square,HardHat,Focus,Swords,Target,RadioTower,PanelsTopLeft} from 'lucide'
const $=s=>document.querySelector(s)
const svgCache=new Map()
function icon(i){
 if(!svgCache.has(i))svgCache.set(i,createElement(i).outerHTML)
 return svgCache.get(i)
}
const icons={worker:HardHat,house:House,lab:FlaskConical,wind:Wind,solar:PanelsTopLeft,hydro:Waves,nuclear:Atom,tower:RadioTower,factory:Factory,tank:Truck,heli:Helicopter,drone:Bot,grid:Network,auto:Cpu,shield:Shield,flight:Plane,hq:Building2}
const names={solar:'Solar',wind:'Eólica',hydro:'Hídrica',nuclear:'Nuclear',house:'Vivienda',lab:'Laboratorio',tower:'Torre',grid:'Red',auto:'Automatizar',shield:'Materiales',flight:'Aeronáutica'}
const factions=['Austral','Carmín','Índigo']
const canvas=$('#world'),mini=$('#mini'),team=g.teams[0],keys=new Set(),groups={},mouse={x:0,y:0}
let mode='intro',modal='',selected=[1],build=null,drag=null,sound=true,ctx,elapsed=0,acc=0,lastUI='',timer,workerIndex=0
const byId=id=>g.entities.find(e=>e.id===id)
const own=type=>g.entities.filter(e=>e.team===0&&(!type||e.type===type))
const active=()=>mode==='play'&&!modal
const content=key=>defs[key]||techs[key]
const tasks={idle:'Disponible',move:'En camino',gather:'Recolectando',attack:'En combate',build:'Construyendo',repair:'Reparando'}
const pct=n=>Math.floor(100*n)+' %'
const track=p=>'<div class="track"><div style="width:'+100*p+'%"></div></div>'
function tone(hz,d=.11,gain=.045,end=hz){
 if(!ctx||!sound||ctx.state!=='running')return
 const o=ctx.createOscillator(),amp=ctx.createGain(),t=ctx.currentTime
 o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
 amp.gain.setValueAtTime(gain,t);amp.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(amp).connect(ctx.destination);o.start();o.stop(t+d)
}
function notify(s){
 clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=s
 timer=setTimeout(()=>$('#toast').hidden=true,2900)
}
function select(ids){
 selected=ids;build=null;$('#tip').hidden=true
 if(ids.length)tone(540,.1,.03,850)
 hud()
}
function center(e){if(e){f.x=e.x;f.z=e.z}}
function popup(kind){
 if(kind&&mode==='play'){photo=false;document.getElementById("hud").hidden=false}
 modal=kind;keys.clear();drag=null;$('#box').hidden=true;$('#tip').hidden=true
 $('#overlay').hidden=!kind
 if(!kind)return
 const help=kind==='help',pause=kind==='pause'
 const title=help?'Cómo jugar':pause?'Partida en pausa':g.winner===0?'Victoria de Austral':'Cayó tu capital'
 $('article').innerHTML='<small>Age of Civilization · 2050</small><h2>'+title+'</h2>'+
 (help?`<p><b>Protegé tu centro cívico y destruí los dos rivales.</b> Los tres puentes conectan el valle. Tu ciudad es la turquesa.</p>
 <p><b>Clic izquierdo</b> para seleccionar. Arrastrá un marco para formar un grupo. <b>Clic derecho</b> para mover, atacar, extraer o reparar. Con Esc cancelás.</p>
 <p><b>Obrero (B)</b> abre construcción. Elegí un edificio y hacé clic en suelo libre. Probá con un laboratorio. Mandá al obrero de vuelta al metal o al cristal cuando termine.</p>
 <p><b>Fábrica</b> produce vehículos. <b>Laboratorio</b> investiga tecnologías. Si la demanda supera la generación, baja el ritmo de producción. La noche apaga las centrales solares.</p>
 <p><b>WASD</b> desplaza · <b>Q/E</b> gira · <b>Rueda</b> acerca · <b>Espacio</b> capital · <b>M</b> ejército · <b>Ctrl + 1–9</b> guarda grupos · <b>1–9</b> selecciona · <b>P</b> pausa · <b>F</b> pantalla completa · <b>V</b> ocultar mandos.</p>`:
 '<p>'+Math.floor(g.time/60)+' min · '+team.tech.length+(team.tech.length===1?' tecnología':' tecnologías')+' · '+team.pop+(team.pop===1?' unidad':' unidades')+'</p>')+
 (help||pause?'<button class="primary" data-act="close">'+(mode==='intro'?'Volver':'Continuar')+'</button>':'')+
 (pause?'<button data-act="quality">Gráficos · '+v.profile+'</button>':'')+
 (!help?'<button data-act="restart">Nueva partida</button>':'')
}
function action(a){
 if(a==='quality'){v.quality();draw();return popup('pause')}
 if(a==='restart')return location.reload()
 if(a==='close')return popup('')
 if(modal)return
 if(a==='help'||a==='pause')return popup(a)
 if(!active())return
 if(a==='sound'){sound=!sound;$('.sound').innerHTML=icon(sound?Volume2:VolumeX)}
 if(a==='home'){const e=own('hq')[0];center(e);select([e.id])}
 if(a==='army')select(own().filter(e=>defs[e.type].unit&&defs[e.type].hit).map(e=>e.id))
 if(a==='builder'){
  const ws=own('worker')
  if(!ws.length)return notify('Producí un obrero en el centro cívico')
  const w=ws[workerIndex++%ws.length];select([w.id]);center(w)
 }
 if(a==='stop')g.order(selected,null,null)
 if(a==='cancel')build=null
}
function option(key){
 const e=byId(selected[0]),d=content(key)
 if(!active()||!e||e.team!==0)return
 let err
 if(e.type==='worker'){
  if(d.requires&&!team.tech.includes(d.requires))err='Requiere '+techs[d.requires].name
  else if(team.metal<d.metal||team.crystal<d.crystal)err='Recursos insuficientes'
  else{build=key;notify('Colocá '+d.name+' · Clic derecho para cancelar')}
 }else err=techs[key]?g.research(e.id,key):g.train(e.id,key)
 if(err)notify(err)
 tone(err?125:680);$('#tip').hidden=true;hud()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button')
 if(b?.dataset.act)action(b.dataset.act)
 if(b?.dataset.key)option(b.dataset.key)
})
document.querySelectorAll('[data-lucide]').forEach(i=>i.outerHTML=icon({'circle-help':CircleQuestionMark,pause:Pause,'arrow-right':ArrowRight}[i.dataset.lucide]))
const soundButton=$('[data-act=sound]')
soundButton.className='sound';soundButton.innerHTML=icon(Volume2)
$('#quick').innerHTML=[['builder',HardHat,'Seleccionar obrero (B)'],['army',Swords,'Seleccionar ejército (M)'],['home',Focus,'Ir al centro cívico (Espacio)']].map(([a,i,t])=>'<button data-act="'+a+'" title="'+t+'">'+icon(i)+'</button>').join('')
$('#start').onclick=()=>{
 ctx=new AudioContext();ctx.resume();tone(294,.65);tone(440,.8)
 mode='play';$('#intro').hidden=true;$('#hud').hidden=false
 select([1])
}
$('#commands').onpointerover=ev=>{
 const k=ev.target.closest('[data-key]')?.dataset.key
 if(!k)return
 const d=content(k)
 $('#tip').innerHTML='<b>'+d.name+'</b><p>'+d.desc+'</p>'+icon(Pickaxe)+' '+d.metal+' &nbsp; '+icon(Gem)+' '+d.crystal+' &nbsp; · '+d.time+' s'+(d.power<0?' · '+d.power+' MW':'')+(d.requires?'<p>Requiere '+techs[d.requires].name+'</p>':'')
 $('#tip').hidden=false
}
$('#commands').onpointerout=()=>$('#tip').hidden=true
function hud(){
 if(mode!=='play')return
 selected=selected.filter(byId)
 const e=byId(selected[0]),q=e?.queue[0]
 if(!e)build=null
 const signature=[selected.join(),build,team.tech.join(),e?.progress===1,q?.key].join('/')
 if(signature!==lastUI){
  lastUI=signature
  const opts=e?.team===0&&e.progress===1?(e.type==='lab'?['grid','shield','auto','flight']:defs[e.type].options||[]):[]
  $('#commands').classList.toggle('tree',e?.type==='lab'&&opts.length>0)
  $('#commands').innerHTML='<div class="info"></div><div class="actions">'+(build?'<button data-act="cancel">'+icon(Square)+'Cancelar</button>':opts.map(k=>{
   const d=content(k),done=team.tech.includes(k),lock=d.requires&&!team.tech.includes(d.requires)
   const name=techs[k]?d.name:names[k]||d.name
   return (techs[k]&&d.requires?icon(ArrowRight):'')+'<button data-key="'+k+'" class="'+(done||lock?'locked':'')+'">'+icon(icons[k])+(done?'✓ ':q?.key===k?'… ':'')+name+'</button>'
  }).join('')+(e?.team===0&&defs[e.type].unit?'<button data-act="stop">'+icon(Square)+'Detener</button>':''))+'</div>'
 }
 let title=e?defs[e.type].name:'Sin selección',sub='Clic para seleccionar',bar='',label=e?factions[e.team]||'Yacimiento':'Mando'
 if(e){
  if(selected.length>1){title=selected.length+' unidades';sub='Clic derecho para ordenar'}
  else if(e.team<0)sub=Math.ceil(e.amount)+' disponibles'
  else{
   const d=defs[e.type]
   bar=track(e.hp/e.maxHp)
   sub=Math.ceil(e.hp)+' / '+e.maxHp+' PV'+(d.unit?' · '+tasks[e.task]:d.power?' · '+(e.mw>0?'+':'')+Math.round(e.mw??d.power)+' MW':'')
   if(e.progress<1){bar=track(e.progress);sub='Obra · '+pct(e.progress)}
   if(q){bar=track(q.progress);sub=content(q.key).name+' · '+pct(q.progress)+' ('+e.queue.length+')'}
  }
 }
 if(build){label='Construcción';title=defs[build].name;sub='Clic para colocar';bar=''}
 $('.info').innerHTML='<small style="color:'+(colors[e?.team]||'white')+'">'+label+'</small><strong>'+title+'</strong>'+bar+'<div class="sub">'+sub+'</div>'
 $('#stats').innerHTML=[[Pickaxe,Math.floor(team.metal),'Metal','#ffbb78'],[Gem,Math.floor(team.crystal),'Cristal','#70dfff'],[Zap,team.demand+' / '+team.power,'Consumo / generación en MW · Producción al '+pct(team.rate),team.rate<1?'#ff6051':'#ffdc62'],[Users,team.pop+' / '+team.cap,'Población / plazas','#79fbd6']].map(([i,n,t,c])=>'<span title="'+t+'"><i style="color:'+c+'">'+icon(i)+'</i>'+n+'</span>').join('')
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 $('#time').innerHTML=icon(g.day>.1?Sun:Moon)+pad(g.hour)+':'+pad(g.hour%1*60)
 $('#goal').innerHTML=icon(Target)+' Destruí las capitales rivales &nbsp; '+g.teams.slice(1).filter(t=>!t.alive).length+' / 2'+(team.rate<1?' · Déficit eléctrico · Producción al '+pct(team.rate):'')
}
function command(p,target){
 const err=g.order(selected,p.x,p.z,target?.id)
 if(err)notify(err)
 else{tone(410,.15,.06,210);v.effect({type:'move',x:p.x,z:p.z,team:target?.team||0})}
}
document.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(!active())return
 const x=e.clientX,y=e.clientY,p=v.ground(x,y)
 if(e.button===2){
  if(build){build=null;hud();return}
  return command(p,v.pick(x,y))
 }
 if(build){
  const err=g.build(selected[0],build,p.x,p.z)
  if(err)return notify(err)
  build=null;notify('Obra iniciada');tone(330);hud();return
 }
 drag={x,y,a:f.a,button:e.button}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 const x=mouse.x=e.clientX,y=mouse.y=e.clientY
 if(!drag)return
 if(drag.button===1){f.a=drag.a+(drag.x-x)*.006;return}
 const b=$('#box')
 b.hidden=false
 b.style.cssText='left:'+Math.min(x,drag.x)+'px;top:'+Math.min(y,drag.y)+'px;width:'+Math.abs(drag.x-x)+'px;height:'+Math.abs(drag.y-y)+'px'
}
canvas.onpointerup=e=>{
 if(!drag)return
 const {x,y,button}=drag;drag=null;$('#box').hidden=true
 if(button||!active())return
 const X=e.clientX,Y=e.clientY
 let ids=[]
 if(Math.hypot(x-X,y-Y)<6){
  const hit=v.pick(X,Y)
  if(hit)ids=[hit.id]
 }else ids=own().filter(o=>{
  const p=v.project(o,.55)
  return defs[o.type].unit&&(x-p.x)*(X-p.x)<=0&&(y-p.y)*(Y-p.y)<=0
 }).map(e=>e.id)
 if(e.shiftKey)ids=[...new Set([...selected,...ids])].filter(id=>{const u=byId(id);return u?.team===0&&defs[u.type].unit})
 select(ids)
}
canvas.onwheel=e=>{if(active())f.d=clamp(f.d*Math.exp(e.deltaY*.001),15,71)}
function onMap(e){
 if(!active())return
 const b=mini.getBoundingClientRect(),p={x:(e.clientX-b.left)*120/b.width,z:(e.clientY-b.top)*120/b.height}
 if(e.button===2)command(p,g.entities.find(u=>u.team!==0&&Math.hypot(u.x-p.x,u.z-p.z)<defs[u.type].radius+1))
 else center(p)
}
mini.onpointerdown=onMap
mini.onpointermove=e=>{if(e.buttons===1)onMap(e)}
window.onkeydown=e=>{
 if(e.repeat)return
 const k=e.key.toLowerCase()
 if(k==='f')return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})
 if(modal){if(modal!=='end'&&['escape','p','h'].includes(k))popup('');return}
 if(k==='h')return popup('help')
 if(!active())return
 if(k==='v'){photo=!photo;document.getElementById("hud").hidden=photo;return}
 keys.add(k)
 if(k==='escape'){if(build)build=null;else if(selected.length)select([]);else popup('pause')}
 if(/^[1-9]$/.test(k)){
  e.preventDefault()
  if(e.ctrlKey)groups[k]=selected.slice()
  else if(groups[k])select(groups[k].filter(byId))
 }
 const a={p:'pause',' ':'home',b:'builder',m:'army'}[k]
 if(a){e.preventDefault();action(a)}
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onblur=()=>{keys.clear();drag=null;$('#box').hidden=true}
document.onvisibilitychange=()=>{if(document.hidden&&active())popup('pause')}
let uiAt=0
function tick(dt){
 if(modal)return
 elapsed+=dt
 if(active()){
  const axis=(p,n)=>Number(keys.has(p))-Number(keys.has(n))
  f.a+=axis('e','q')*dt*1.6
  const dx=axis('d','a')+axis('arrowright','arrowleft'),dz=axis('s','w')+axis('arrowdown','arrowup')
  const c=Math.cos(f.a),s=Math.sin(f.a)
  f.x=clamp(f.x+(dx*c+dz*s)*dt*f.d*.68,5,115)
  f.z=clamp(f.z+(-dx*s+dz*c)*dt*f.d*.68,5,115)
  acc+=dt
  while(acc>=.05){g.step(.05);acc-=.05}
  for(const e of g.events.splice(0)){
   const near=Math.hypot(f.x-e.x,f.z-e.z)<f.d*.72
   if(e.type==='alert'||(e.type==='complete'&&!e.team)){
    notify(e.text);tone(e.type==='alert'?210:920,.4)
   }
   if(near&&e.type!=='alert'){
    v.effect(e)
    if(e.type==='shot')tone(180,.13,.035,40)
    if(e.type==='destroy')tone(115,.5,.12,25)
   }
  }
  if(g.winner!==null){hud();popup('end');tone(g.winner===0?740:145,1)}
  if(elapsed>=uiAt){hud();uiAt=elapsed+.13}
 }
}
let photo=false
const draw=()=>v.draw(elapsed,mode==='intro',photo?[]:selected,build,mouse)
let last=performance.now()
function frame(now){
 const dt=clamp((now-last)/1000,0,.2);last=now
 if(!modal){tick(dt);draw()}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
window.advanceTime=ms=>{
 for(let i=0;i<ms;i+=50)tick(Math.min(50,ms-i)/1000)
 hud();draw();last=performance.now()
}
window.render_game_to_text=()=>JSON.stringify({
 mode:modal||mode,profile:v.profile,seconds:g.time,hour:g.hour,winner:g.winner,selected,build,camera:f,teams:g.teams,
 coordinates:'x este, z sur, 0..120. Río por x≈60, puentes en z 25,60,95. screen en píxeles.',
 entities:g.entities.map(({id,type,team,x,z,hp,task,target,queue,progress,amount})=>({id,type,team,x,z,hp,task,target,queue,progress,amount,screen:v.project({id,x,z},.6)}))
},(_,v)=>typeof v==='number'?Math.round(v*100)/100:v)
