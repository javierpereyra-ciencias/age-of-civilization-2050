import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {createAudio} from './audio.js'
import {createRadio} from './radio.js'
import {river,mountain} from './world.js'
import {createGame,defs,techs,attackPower,isSource} from './sim.js'
import {ZapOff,DraftingCompass,Wrench,Cloud,CloudRain,CloudLightning,ShieldUser,Crosshair,ChevronsUp,LogOut} from 'lucide'
import {createView,colors,clamp} from './view.js'
// Cada partida nueva cambia la secuencia del clima.
let season=0
try{season=Number(localStorage.getItem('austral-clima'))||0;}catch{}
const g=createGame(season),v=createView(g),f=v.focus


import {createElement,ArrowRight,CircleQuestionMark,Pause,Gem,Pickaxe,Zap,Users,Sun,Moon,Volume2,VolumeX,House,Factory,FlaskConical,Wind,Waves,Atom,Truck,Helicopter,Bot,Shield,Cpu,Network,Plane,Building2,Square,HardHat,Focus,Swords,Target,RadioTower,PanelsTopLeft} from 'lucide'
const $=s=>document.querySelector(s)
const svgCache=new Map()
function icon(i){
 if(!svgCache.has(i))svgCache.set(i,createElement(i).outerHTML)
 return svgCache.get(i)
}
const icons={worker:Pickaxe,architect:DraftingCompass,engineer:Wrench,house:House,lab:FlaskConical,wind:Wind,solar:PanelsTopLeft,hydro:Waves,nuclear:Atom,tower:RadioTower,factory:Factory,tank:Truck,heli:Helicopter,drone:Bot,grid:Network,auto:Cpu,shield:Shield,flight:Plane,hq:Building2}
const names={worker:'Minero',architect:'Arquitecto',engineer:'Ingeniero',solar:'Solar',wind:'Eólica',hydro:'Hídrica',nuclear:'Nuclear',house:'Vivienda',lab:'Laboratorio',tower:'Torre',grid:'Red',auto:'Automatizar',shield:'Materiales',flight:'Aeronáutica'}
const factions=['Austral','Carmín','Índigo']
Object.assign(icons,{soldier:ShieldUser,truck:Truck,tank:Target,weapons:Crosshair,advanced:ChevronsUp})
Object.assign(names,{truck:'Transporte',soldier:'Soldado'})
const canvas=$('#world'),mini=$('#mini'),team=g.teams[0],keys=new Set(),groups={},mouse={x:0,y:0}
let mode='intro',modal='',selected=[1],build=null,drag=null,sound=true,mixer,elapsed=0,acc=0,lastUI='',timer
const turns={}
const byId=id=>g.entities.find(e=>e.id===id)
const own=type=>g.entities.filter(e=>e.team===0&&(!type||e.type===type))
const active=()=>mode==='play'&&!modal
const content=key=>defs[key]||techs[key]
const tasks={idle:'Disponible',move:'En camino',gather:'Recolectando',attack:'En combate',build:'Construyendo',repair:'Reparando'}
tasks.board='Embarcando'
tasks.assemble='Armando vehículos'
const climates={despejado:['Despejado',null],nublado:['Nublado',Cloud],viento:['Viento fuerte',Wind],lluvia:['Lluvia',CloudRain],tormenta:['Tormenta',CloudLightning]}
const moment=h=>h<6||h>=20?'Noche':h<8?'Amanecer':h<12?'Mañana':h<17?'Tarde':'Atardecer'
const pct=n=>Math.floor(100*n)+' %'
const track=(p,color='var(--mint)')=>'<div class="track"><div style="background:'+color+';width:'+100*clamp(p,0,1)+'%"></div></div>'
function health(hp,max){
 const fraction=hp/max
 return '<div class="vitals">'+track(fraction,fraction<.25?'#ff7268':fraction<.55?'#ffca62':'var(--mint)')+'<span>'+Math.ceil(hp)+' / '+Math.ceil(max)+' PV</span></div>'
}
const tone=(...args)=>mixer?.tone(...args)
function updateSoundButton(){
 soundButton.innerHTML=icon(sound?Volume2:VolumeX)
 soundButton.setAttribute('aria-pressed',String(sound))
 soundButton.setAttribute('aria-label','Sonido 3D')
 soundButton.title=sound?'Silenciar sonido 3D':'Activar sonido 3D'
}
function notify(s){
 clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=s
 timer=setTimeout(()=>$('#toast').hidden=true,2900)
}
let airTurn=false
function speaker(ids=selected,alternate=false){
 const group=ids.map(byId).filter(e=>e?.team===0&&defs[e.type].unit)
 if(alternate){
  const ground=group.find(e=>!defs[e.type].air),air=group.find(e=>defs[e.type].air)
  if(ground&&air){
   const unit=airTurn?air:ground
   airTurn=!airTurn
   return unit
  }
 }
 return group[0]
}
function select(ids){
 selected=ids;build=null;$('#tip').hidden=true
 if(ids.length)tone(540,.1,.03,850)
 const unit=speaker(ids)
 if(unit)mixer?.select(unit.type)
 hud()
}
function center(e){if(e){f.x=e.x;f.z=e.z}}
function popup(kind){
 if(kind&&mode==='play'){photo=false;document.getElementById("hud").hidden=false}
 mixer?.pause(Boolean(kind))
 modal=kind;keys.clear();cancelDrag();$('#tip').hidden=true
 $('#overlay').hidden=!kind
 if(!kind)return
 const help=kind==='help',pause=kind==='pause'
 const title=help?'Cómo jugar':pause?'Partida en pausa':g.winner===0?'Victoria de Austral':'Cayó tu capital'
 $('article').innerHTML='<small>Age of Civilization · 2050</small><h2>'+title+'</h2>'+
 (help?`<p><b>Protegé tu centro cívico y destruí los dos rivales.</b> Los tres puentes conectan el valle. Tu ciudad es la turquesa.</p>
 <p><b>Clic izquierdo</b> sobre una unidad y otro en el suelo para moverla. Para mover varias, mantené el izquierdo, rodealas con el marco, soltá y marcá el destino. Con tropas seleccionadas, hacé clic en un rival para atacarlo. Mayús suma unidades. <b>Clic derecho</b> para mover, atacar, extraer o reparar. Esc cancela.</p>
 <p><b>Arquitecto (B)</b> levanta edificios y repara estructuras a martillazos. Elegí un edificio y hacé clic en suelo libre. Nadie repara bajo fuego: hay que esperar 15 segundos sin impactos.</p>
 <p><b>Ingeniero (G)</b> arma torres y vehículos. Sin un ingeniero en la fábrica, los pedidos esperan. <b>Minero (N)</b> extrae el metal y el cristal que pagan todo: clic derecho en un yacimiento.</p>
 <p><b>Clima.</b> Las nubes reducen la energía solar, el viento aumenta la eólica y la lluvia frena a las unidades terrestres.</p>
 <p><b>Infantería.</b> Reclutá soldados en el centro cívico y fabricá un transporte. Seleccioná soldados (I para todos), hacé clic derecho en el camión y esperá que suban. Elegí el camión (T) y usá <b>Desembarcar (U)</b>. Con L alternás entre todas las barras de vida y solo selección o daños.</p>
 <p><b>Cortar la energía.</b> Los puntos con centro amarillo del minimapa son fuentes rivales. Si destruís todas las de una ciudad, se apagan su fábrica, su laboratorio y sus torres, y no puede reconstruirlas. Si queda una en pie, vuelve a levantar otras.</p>
 <p><b>Laboratorio.</b> Investigá las dos mejoras de armas en orden. Si falta energía, la producción se demora. La noche apaga las centrales solares.</p>
 <p><b>Cámara.</b> Arrastrá con el botón derecho para recorrer el mapa o con la rueda presionada para girar. Girá la rueda para acercar o alejar.</p>
 <p><b>WASD</b> desplaza · <b>Q/E</b> gira · <b>Espacio</b> capital · <b>M</b> ejército · <b>Ctrl + 1–9</b> guarda grupos · <b>1–9</b> selecciona · <b>P</b> pausa · <b>F</b> pantalla completa · <b>V</b> ocultar mandos.</p>`:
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
 if(a==='sound'){sound=!sound;mixer?.mute(!sound);updateSoundButton()}
 if(a==='home'){const e=own('hq')[0];center(e);select([e.id])}
 if(a==='army')select(own().filter(e=>defs[e.type].unit&&defs[e.type].hit).map(e=>e.id))
 if(a==='infantry'){
  const troops=own('soldier')
  if(!troops.length)return notify('No hay soldados a pie · Reclutalos en el centro cívico')
  select(troops.map(e=>e.id))
 }
 if(a==='truck'){
  const trucks=own('truck')
  if(!trucks.length)return notify('Producí un transporte en la fábrica')
  const truck=trucks[(trucks.findIndex(e=>e.id===selected[0])+1)%trucks.length]
  center(truck);select([truck.id])
 }
 if(a==='unload'){
  const truck=byId(selected[0])
  if(truck?.type!=='truck'||truck.team!==0)return
  const before=truck.cargo.map(s=>s.id)
  const err=g.unload(truck.id)
  const troops=before.filter(byId)
  if(troops.length)select(troops)
  notify(err||'Desembarcaron '+troops.length+' de '+before.length)
  hud()
 }
 const trade={builder:'architect',engineer:'engineer',miner:'worker'}[a]
 if(trade){
  const ws=own(trade)
  if(!ws.length)return notify('No hay '+{architect:'arquitectos',engineer:'ingenieros',worker:'mineros'}[trade]+' · Formalos en el centro cívico')
  const w=ws[(turns[trade]=(turns[trade]??-1)+1)%ws.length];select([w.id]);center(w)
 }
 if(a==='stop'&&!g.order(selected,null,null))mixer?.say(defs[speaker().type].air?'hover':'stop',2)
 if(a==='cancel')build=null
}
function option(key){
 const e=byId(selected[0]),d=content(key)
 if(!active()||!e||e.team!==0)return
 let err
 if(defs[e.type].unit){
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
soundButton.className='sound';updateSoundButton()
$('#quick').innerHTML=[['builder',DraftingCompass,'Seleccionar arquitecto (B)'],['engineer',Wrench,'Seleccionar ingeniero (G)'],['miner',Pickaxe,'Seleccionar minero (N)'],['army',Swords,'Seleccionar ejército (M)'],['home',Focus,'Ir al centro cívico (Espacio)']].map(([a,i,t])=>'<button data-act="'+a+'" title="'+t+'">'+icon(i)+'</button>').join('')
$('#start').onclick=()=>{
 try{
  const ctx=new AudioContext()
  mixer=createAudio(ctx,createRadio)
  mixer.say('start',0)
  ctx.resume().then(()=>{tone(294,.65);tone(440,.8)}).catch(()=>notify('Audio no disponible'))
 }catch{
  sound=false;updateSoundButton();soundButton.disabled=true;soundButton.title='Audio no disponible'
 }
 try{localStorage.setItem('austral-clima',String(season+1))}catch{}
 mode='play';$('#intro').hidden=true;$('#hud').hidden=false
 select([1])
}
$('#commands').onpointerover=ev=>{
 const k=ev.target.closest('[data-key]')?.dataset.key
 if(!k)return
 const d=content(k)
 $('#tip').innerHTML='<b>'+d.name+'</b><p>'+d.desc+'</p>'+icon(Pickaxe)+' '+d.metal+' &nbsp; '+icon(Gem)+' '+d.crystal+' &nbsp; · '+d.time+' s'+(d.power<0?' · '+d.power+' MW':'')+(d.requires?'<p>Requiere '+techs[d.requires].name+'</p>':'')
 $('#tip').style.bottom=(innerHeight-$('#commands').getBoundingClientRect().top+8)+'px'
 $('#tip').hidden=false
}
$('#commands').onpointerout=()=>$('#tip').hidden=true
function hud(){
 if(mode!=='play')return
 selected=selected.filter(byId)
 const e=byId(selected[0]),q=e?.queue[0]
 if(!e)build=null
 const signature=[selected.join(),build,team.tech.join(),e?.progress===1,q?.key,e?.cargo?.length].join('/')
 if(signature!==lastUI){
  lastUI=signature
  const opts=e?.team===0&&e.progress===1?(e.type==='lab'?['grid','shield','auto','flight','weapons','advanced']:defs[e.type].options||[]):[]
  const unload=e?.team===0&&e.type==='truck'?'<button data-act="unload" title="Desembarcar (U)" '+(e.cargo.length?'':'disabled')+'>'+icon(LogOut)+'Desembarcar</button>':''
  $('#commands').classList.toggle('tree',e?.type==='lab'&&opts.length>0)
  $('#commands').innerHTML='<div class="info"></div><div class="actions">'+(build?'<button data-act="cancel">'+icon(Square)+'Cancelar</button>':opts.map(k=>{
   const d=content(k),done=team.tech.includes(k),lock=d.requires&&!team.tech.includes(d.requires)
   const name=techs[k]?d.name:names[k]||d.name
   return (techs[k]&&d.requires?icon(ArrowRight):'')+'<button data-key="'+k+'" class="'+(done||lock?'locked':'')+'">'+icon(icons[k])+(done?'✓ ':q?.key===k?'… ':'')+name+'</button>'
  }).join('')+unload+(e?.team===0&&defs[e.type].unit?'<button data-act="stop">'+icon(Square)+'Detener</button>':''))+'</div>'
 }
 let title=e?defs[e.type].name:'Sin selección',sub='Clic para seleccionar',bar='',label=e?factions[e.team]||'Yacimiento':'Mando'
 if(e){
  if(selected.length>1){
   const squad=selected.map(byId)
   title=selected.length+' unidades'
   sub='Clic en el suelo para mover el grupo'
   bar=health(squad.reduce((s,u)=>s+u.hp,0),squad.reduce((s,u)=>s+u.maxHp,0))
  }
  else if(e.team<0)sub=Math.ceil(e.amount)+' disponibles'
  else{
   const d=defs[e.type]
   bar=health(e.hp,e.maxHp)
   sub=d.unit?tasks[e.task]:d.power?(e.mw>0?'+':'')+Math.round(e.mw??d.power)+' MW':''
   if(d.hit)sub+=(sub?' · ':'')+'Daño '+attackPower(e.type,g.teams[e.team]).toLocaleString('es-AR',{maximumFractionDigits:1})+(d.burst?' en ráfaga de '+d.burst:'')
   if(e.team>0&&!d.unit){
    const rival=g.teams[e.team]
    if(rival.dark)sub='Sin energía'
    else if(isSource(e.type))sub+=' · '+(rival.sources>1?'Quedan '+rival.sources+' fuentes':'Última fuente')
   }
   if(e.type==='soldier'&&e.task==='idle'&&!e.team)sub+=' · Clic derecho en transporte para subir'
   if(e.type==='truck'){
    sub=e.cargo.length+' / '+d.capacity+' a bordo · '+tasks[e.task]
    bar+='<div class="seats">'+Array.from({length:d.capacity},(_,i)=>{
     const s=e.cargo[i]
     return s?'<span title="Soldado · '+Math.ceil(s.hp)+' PV">'+icon(ShieldUser)+track(s.hp/s.maxHp)+'</span>':'<span class="empty">'+icon(ShieldUser)+'</span>'
    }).join('')+'</div>'
   }
   if(e.progress<1){bar+=track(e.progress,'#72cfff');sub='Obra · '+pct(e.progress)}
   if(q){bar+=track(q.progress,'#72cfff');sub=e.type==='factory'&&!e.team&&!e.crew?(own('engineer').length?'Esperando al ingeniero':'Falta un ingeniero')+' · '+content(q.key).name:content(q.key).name+' · '+pct(q.progress)+' ('+e.queue.length+')'}
  }
 }
 if(build){label='Construcción';title=defs[build].name;sub='Clic para colocar';bar=''}
 $('.info').innerHTML='<small style="color:'+(colors[e?.team]||'white')+'">'+label+'</small><strong>'+title+'</strong>'+bar+'<div class="sub">'+sub+'</div>'
 $('#stats').innerHTML=[[Pickaxe,Math.floor(team.metal),'Metal','#ffbb78'],[Gem,Math.floor(team.crystal),'Cristal','#70dfff'],[Zap,team.demand+' / '+team.power,'Consumo / generación en MW · Producción al '+pct(team.rate),team.rate<1?'#ff6051':'#ffdc62'],[Users,team.pop+' / '+team.cap,'Población / plazas','#79fbd6']].map(([i,n,t,c])=>'<span title="'+t+'"><i style="color:'+c+'">'+icon(i)+'</i>'+n+'</span>').join('')
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 const [climate,mark]=climates[g.weather.kind]
 $('#time').innerHTML=icon(mark||(g.day>.1?Sun:Moon))+pad(g.hour)+':'+pad(g.hour%1*60)+'<small>'+moment(g.hour)+' · '+climate+'</small>'
 $('#time').title='Las nubes reducen la energía solar, el viento aumenta la eólica y la lluvia frena a las unidades terrestres'
 $('#goal').innerHTML=icon(Target)+' Destruí las capitales rivales &nbsp; '+g.teams.slice(1).filter(t=>!t.alive).length+' / 2'+g.teams.map((t,i)=>!i||!t.alive?'':'<span class="grid" data-dark="'+t.dark+'" style="color:'+colors[i]+'" title="'+factions[i]+(t.dark?' · Sin energía, no puede recuperarse':' · Fuentes de energía por destruir')+'">'+icon(t.dark?ZapOff:Zap)+(t.dark?'Apagón':t.sources)+'</span>').join('')+(team.dark?' · Sin energía · Construí una fuente':team.rate<1?' · Déficit eléctrico · Producción al '+pct(team.rate):'')
}
function command(p,target){
 const err=g.order(selected,p.x,p.z,target?.id)
 if(err)notify(err)
 else{
  const u=speaker(selected,true),air=defs[u.type].air
  const line={attack:air?'strike':'attack',move:air?'fly':'move',board:'move',repair:'repair',build:'build',assemble:'build',gather:'gather'}
  if(target?.type==='truck'&&!target.team&&selected.some(id=>byId(id)?.task==='board'))notify('Embarcando · Seleccioná el transporte para ver las plazas')
  mixer?.say(line[u.task],2)
  tone(410,.15,.06,210);v.effect({type:'move',x:p.x,z:p.z,team:target?.team||0})
 }
}
document.oncontextmenu=e=>e.preventDefault()
const box=$('#box')
function framedUnits(start,x,y,extend){
 const ids=new Set(extend?selected:[])
 for(const u of g.entities){
  if(u.team!==0||!defs[u.type].unit)continue
  const p=v.project(u,.55)
  if((start.x-p.x)*(x-p.x)<=0&&(start.y-p.y)*(y-p.y)<=0)ids.add(u.id)
 }
 return [...ids].filter(id=>{const u=byId(id);return u?.team===0&&defs[u.type].unit})
}
function cancelDrag(){
 drag=null
 box.hidden=true
 canvas.style.cursor=''
}
function panCamera(x,y){
 if(!drag.panning&&Math.hypot(x-drag.x,y-drag.y)<6)return
 drag.panning=true
 canvas.style.cursor='grabbing'
 // Proyectar ambos puntos con la misma cámara mantiene el arrastre al girar o cambiar el zoom.
 const from=v.ground(drag.x,drag.y),to=v.ground(x,y)
 f.x=clamp(f.x+from.x-to.x,5,115)
 f.z=clamp(f.z+from.z-to.z,5,115)
 drag.x=x;drag.y=y
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.pointer===e.pointerId)cancelDrag()
}
canvas.onpointerdown=e=>{
 if(!active()||drag||e.button>2)return
 const x=e.clientX,y=e.clientY,p=v.ground(x,y)
 if(build&&e.button===0){
  const err=g.build(selected[0],build,p.x,p.z)
  if(err)return notify(err)
  build=null;notify('Obra iniciada');mixer?.say('build',2);mixer?.effect({type:'build',x:p.x,z:p.z});hud();return
 }
 drag={x,y,a:f.a,button:e.button,pointer:e.pointerId}
 if(e.button===2&&!build){drag.point=p;drag.target=v.pick(x,y)}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 const x=mouse.x=e.clientX,y=mouse.y=e.clientY
 if(drag?.pointer!==e.pointerId)return
 if(drag.button===1){f.a=drag.a+(drag.x-x)*.006;return}
 if(drag.button===2)return panCamera(x,y)
 if(!drag.preview&&Math.hypot(drag.x-x,drag.y-y)<6)return
 drag.preview=framedUnits(drag,x,y,e.shiftKey)
 box.hidden=false
 box.dataset.count=drag.preview.length
 box.style.cssText='left:'+Math.min(x,drag.x)+'px;top:'+Math.min(y,drag.y)+'px;width:'+Math.abs(drag.x-x)+'px;height:'+Math.abs(drag.y-y)+'px'
}
canvas.onpointerup=e=>{
 if(drag?.pointer!==e.pointerId)return
 const start=drag
 if(start.button===2)panCamera(e.clientX,e.clientY)
 cancelDrag()
 if(!active()||start.button===1||start.panning)return
 if(start.button===2){
  if(build){build=null;hud();return}
  if(start.point)command(start.point,start.target)
  return
 }
 const X=e.clientX,Y=e.clientY
 if(start.preview||Math.hypot(start.x-X,start.y-Y)>=6)
  return select(framedUnits(start,X,Y,e.shiftKey))
 const hit=v.pick(X,Y)
 // Con tropas armadas seleccionadas, el clic sobre un rival ordena atacarlo.
 if(hit?.team>0&&!e.shiftKey&&selected.some(id=>{const u=byId(id);return u?.team===0&&defs[u.type].unit&&defs[u.type].hit}))return command(hit,hit)
 if(!hit&&!e.shiftKey&&speaker())return command(v.ground(X,Y))
 let ids=hit?[hit.id]:[]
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
 if(k==='l')return notify(v.toggleBars()?'Vida · Todas las unidades y estructuras':'Vida · Solo selección y daños')
 if(k==='v'){photo=!photo;document.getElementById("hud").hidden=photo;return}
 keys.add(k)
 if(k==='escape'){if(drag)cancelDrag();else if(build)build=null;else if(selected.length)select([]);else popup('pause')}
 if(/^[1-9]$/.test(k)){
  e.preventDefault()
  if(e.ctrlKey)groups[k]=selected.slice()
  else if(groups[k])select(groups[k].filter(byId))
 }
 const a={p:'pause',' ':'home',b:'builder',g:'engineer',n:'miner',m:'army',u:'unload',t:'truck',i:'infantry'}[k]
 if(a){e.preventDefault();action(a)}
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onblur=()=>{keys.clear();cancelDrag()}
document.onvisibilitychange=()=>{if(document.hidden&&active())popup('pause')}
let uiAt=0,lowPower=false,nextPower=0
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
  mixer?.update(f,g.entities,river(f.z),g,mountain,v.fires,elapsed)
  if(team.demand>team.power&&!lowPower&&g.time>=nextPower){
   mixer?.say('power',2)
   nextPower=g.time+30
  }
  lowPower=team.demand>team.power
  for(const e of g.events.splice(0)){
   if(['shot','destroy','hammer','lightning'].includes(e.type))mixer?.effect(e)
   if(e.type==='lightning'){v.effect(e,elapsed);continue}
   if(e.type==='energy'||e.type==='blackout'){
    const city=factions[e.team]
    notify(e.type==='energy'?city+' perdió una fuente · '+(e.left>1?'Quedan '+e.left:'Queda 1'):
     e.team?'Apagón en '+city+' · Ya no puede recuperarse':'Austral sin energía · Construí una fuente')
    tone(e.type==='energy'?660:180,.5)
    continue
   }
   const near=Math.hypot(f.x-e.x,f.z-e.z)<f.d*.72
   if(e.type==='alert'||(e.type==='complete'&&!e.team)){
    notify(e.text);tone(e.type==='alert'?210:920,.4)
    if(e.type==='alert')mixer?.say(e.voice||'enemy',4)
    else mixer?.say(e.voice||'done',1)
   }
   if(e.type==='destroy'||(near&&e.type!=='alert')){
    v.effect(e,elapsed)
   }
  }
  if(g.winner!==null){hud();popup('end');tone(g.winner===0?740:145,1);mixer?.say(g.winner===0?'win':'loss',5)}
  if(elapsed>=uiAt){hud();uiAt=elapsed+.13}
 }
}
let photo=false
const draw=()=>v.draw(elapsed,mode==='intro',photo?[]:drag?.preview??selected,build,mouse,photo)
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
 wrecks:v.fires.map(({id,x,z,kind,start})=>({id,x,z,kind,age:elapsed-start})),
 mode:modal||mode,audio:mixer?.state(),profile:v.profile,seconds:g.time,hour:g.hour,weather:g.weather,winner:g.winner,selected,build,camera:f,teams:g.teams,
 coordinates:'x este, z sur, 0..120. Río por x≈60, puentes en z 25,60,95. screen en píxeles.',
 entities:g.entities.map(({id,type,team,x,z,hp,maxHp,task,target,queue,progress,amount,cargo})=>({id,type,team,x,z,hp,maxHp,task,target,queue,progress,amount,cargo:cargo?.map(s=>s.id),damage:defs[type].hit?attackPower(type,g.teams[team]):undefined,screen:v.project({id,x,z},.6)}))
},(_,v)=>typeof v==='number'?Math.round(v*100)/100:v)
