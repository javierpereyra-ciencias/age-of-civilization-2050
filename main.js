import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {Globe,Siren} from 'lucide'
import {capitalUnderAttack} from './sim.js'
import {missions,pass,objectives,campaignLog} from './campana.js'
import {showCampaign,showOperations,missionText,missionButton} from './estrategia.js'
import {urbanStage} from './evolucion.js'
import {createDefense} from './defense.js'
import {createApproach} from './approach.js'
import {createEmergency} from './emergency.js'
import {personalities,ranks,rankOf} from './sim.js'
import {createArchive} from './archivos.js'
import {showArchive} from './partidas.js'
import {showReport} from './informe.js'
import {Flag,Route,Footprints,LocateFixed,ChevronLeft,Rows3} from 'lucide'
import {createAudio} from './audio.js'
import {createRadio} from './radio.js'
import introTrack from './music/intro_menu.mp3?inline'
import {waterSound,mountain,size,cordillera,delta,pampa,mapName as mapId,crossings,halfWidth} from './world.js'
import {createGame,levels,defs,techs,attackPower,isSource,infantry,strikeRules,hidden,cleanup,smokeRules} from './sim.js'
import {armed,targets} from './targets.js'
import {hijackRules} from './espionaje.js'
import {Bug,Sparkles,Send,CloudFog,CircleDot,Bomb,Radiation,Ship,BoxSelect,ZapOff,Rocket,Layers,DraftingCompass,Wrench,Cloud,CloudRain,CloudLightning,CloudHail,Tent,ShieldUser,Crosshair,ChevronsUp,LogOut} from 'lucide'
import {createView,colors,clamp} from './view.js'
// Cada partida nueva cambia la secuencia del clima.
let season=0
try{season=Number(localStorage.getItem('austral-clima'))||0;}catch{}
import {createElement,ArrowRight,CircleQuestionMark,Pause,Gem,Pickaxe,Zap,Users,Sun,Moon,Volume2,VolumeX,Factory,FlaskConical,Wind,Waves,Atom,Helicopter,Bot,Shield,Cpu,Network,Plane,Building2,Square,HardHat,Focus,Swords,Target,RadioTower,PanelsTopLeft} from 'lucide'
const $=s=>document.querySelector(s)
const svgCache=new Map()
function icon(i){
 if(!svgCache.has(i))svgCache.set(i,createElement(i).outerHTML)
 return svgCache.get(i)
}
const icons={geologist:Gem,worker:Pickaxe,architect:DraftingCompass,engineer:Wrench,barracks:Tent,lab:FlaskConical,wind:Wind,solar:PanelsTopLeft,hydro:Waves,nuclear:Atom,tower:RadioTower,factory:Factory,heli:Helicopter,drone:Bot,grid:Network,auto:Cpu,shield:Shield,flight:Plane,hq:Building2}
const names={worker:'Minero',architect:'Arquitecto',engineer:'Ingeniero',solar:'Solar',wind:'Eólica',hydro:'Hídrica',nuclear:'Nuclear',barracks:'Complejo militar',lab:'Laboratorio',tower:'Torre',grid:'Red',auto:'Automatizar',shield:'Materiales',flight:'Aeronáutica'}
const nextMap={valle:'cordillera',cordillera:'delta'}[mapId]
const crossingNames=pampa?['Norte','Centro norte','Centro','Centro sur','Sur']:['Norte','Centro','Sur']
const zoomLimit=pampa?99:size===160?88:71
const intact=z=>!delta||g.entities.some(e=>e.type==='bridge'&&e.z===z&&e.hp>0)
const transport=e=>e?.type==='boat'
const hostile=e=>e?.team>0||e?.type==='bridge'
const factions=['Austral','Carmín','Índigo']
Object.assign(icons,{turret:Crosshair,gunner:Rocket,cluster:Sparkles,soldier:ShieldUser,tank:Target,tomahawk:Send,weapons:Crosshair,advanced:ChevronsUp})
Object.assign(icons,{mine:CircleDot,silo:Radiation,missile:Bomb,ballistic:Radiation})
names.turret='Torreta'
names.tower='Antiaérea'
icons.siren=Siren
names.siren='Alarma'
Object.assign(names,{para:'Paracaidista',plane:'Avión'})
Object.assign(icons,{para:Rocket,plane:Plane})
Object.assign(names,{mine:'Mina',silo:'Silo',missile:'Armar misil'})
Object.assign(names,{gunner:'Artillero',cluster:'Racimo',tank:'Blindado',tomahawk:'Tomahawk',heli:'Helicóptero',drone:'Dron',soldier:'Soldado'})
const canvas=$('#world'),mini=$('#mini'),keys=new Set(),groups={},mouse={x:0,y:0}
let mode='intro',modal='',selected=[1],build=null,drag=null,sound=true,mixer,elapsed=0,acc=0,lastUI='',timer
// La música solo existe en la portada. El audio del combate usa otro canal.
const music=new Audio(introTrack)
let introClosed=false
// La portada se muestra recién cuando la escena está dibujada y los botones responden.
const loaded=()=>document.body.classList.remove('loading')
addEventListener('error',()=>{
 if(!document.body.classList.contains('loading'))return
 document.body.classList.add('failed')
 $('#loader p').textContent='No se pudo iniciar el juego. Recargá la página o probá con otro navegador.'
})
// El lanzador permite el inicio automático. En una pestaña decide el navegador.
music.muted=false
music.autoplay=true
music.preload='auto'
music.loop=true
music.volume=.78
const introGestures=new AbortController()
const menuSound=$('#menuSound'),gameTitle=document.title
let silent=false
function musicStatus(state){
 if(introClosed||menuSound.dataset.state===state)return
 const playing=state==='playing'
 menuSound.dataset.state=state
 menuSound.innerHTML=icon(playing?Volume2:VolumeX)
 menuSound.setAttribute('aria-pressed',String(playing))
 menuSound.title=playing?'Silenciar música':state==='blocked'?'El navegador bloqueó la música. Usá Jugar.cmd para el inicio automático en Windows.':'Activar música'
 document.title=(playing?'♫ ':'')+gameTitle
}
musicStatus('loading')
music.addEventListener('timeupdate',()=>{
 if(!music.paused&&music.currentTime>0&&!silent)musicStatus('playing')
},{signal:introGestures.signal})
music.addEventListener('pause',()=>musicStatus('paused'),{signal:introGestures.signal})
function playMusic(){
 if(introClosed||silent||document.hidden||!music.paused)return
 music.play().catch(error=>{
  if(error.name==='NotAllowedError'&&music.paused&&!silent)musicStatus('blocked')
  else if(error.name!=='AbortError'&&error.name!=='NotAllowedError')console.warn('Audio de portada',error.name)
 })
}
menuSound.onclick=()=>{
 silent=!music.paused
 if(silent)music.pause()
 else playMusic()
}
// Si el navegador bloquea el inicio automático, suena con el primer gesto en la portada.
for(const event of ['pointerdown','pointerup','click','keydown']){
 document.addEventListener(event,e=>{
  if(!e.target.closest?.('#start,#resume,#menuSound'))playMusic()
 },{capture:true,signal:introGestures.signal})
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)music.pause()
 else playMusic()
},{signal:introGestures.signal})
function finishIntro(){
 introClosed=true
 document.title=gameTitle
 introGestures.abort()
 music.autoplay=false
 music.pause()
 music.volume=0
}
playMusic()
// El guardado rápido mantiene la clave usada por las versiones anteriores.
let storage
try{storage=localStorage}catch{}
const log=campaignLog(storage),missionKey='austral-mision'
let campaignWarning=''
$('[data-act=operations]').innerHTML=icon(Globe)+'<span>Operaciones</span>'
const archive=createArchive(storage,mapId)
const restoreKey='austral-cargar-'+mapId
const slot=id=>'austral-partida-'+id
// Una partida legítima nunca contiene marcas HTML ni claves que alteren prototipos.
const clean=v=>typeof v==='string'?!/[<>&"'`]/.test(v):!v||typeof v!=='object'||
 Object.keys(v).every(k=>k!=='__proto__'&&k!=='constructor'&&clean(k)&&clean(v[k]))
function stored(id){
 try{
  const data=JSON.parse(localStorage.getItem(slot(id)))
  return clean(data)?data:null
 }catch{return null}
}
function forget(){
 savedAt=null
 try{localStorage.removeItem(slot(mapId))}catch{}
}
let resumed=false,savedAt=null,nextSave=30,saveError='',switching=false
const preview=document.createElement('canvas')
preview.width=192;preview.height=108
let thumbnail
function snapshot(){
 const {x,z,a,d,viaZ}=f
 return {game:g.save(),camera:{x,z,a,d,viaZ},groups,thumbnail,date:Date.now()}
}
function capture(){
 try{
  const scale=Math.max(preview.width/canvas.width,preview.height/canvas.height)
  const w=canvas.width*scale,h=canvas.height*scale
  preview.getContext('2d').drawImage(canvas,(preview.width-w)/2,(preview.height-h)/2,w,h)
  thumbnail=preview.toDataURL('image/jpeg',.72)
 }catch{thumbnail=undefined}
}
// Los primeros 30 segundos de una partida nueva no pisan la anterior.
function keep(){
 if(switching||mode!=='play'||g.winner!==null||!resumed&&g.time<30||savedAt===g.time)return
 nextSave=g.time+20
 try{
  archive.auto(snapshot())
  savedAt=g.time
  saveError=''
 }catch{
  savedAt=null
  saveError='Falló el autoguardado. Abrí Partidas para exportar una copia.'
  notify(saveError)
 }
}
const g=createGame(season),v=createView(g),f=v.focus,team=g.teams[0]


const turns={}
// Reclutamiento: panel abierto y cantidad por clic.
let war=false,batch=1,boardingId=null
// Elección de objetivo rival y último blanco ordenado.
let aim=false,marked=null
// Elección del blanco del misil. El próximo clic en el mapa lo lanza.
let nuke=false
const coarse=matchMedia('(pointer:coarse)').matches
document.body.classList.toggle('touch',coarse)
const byTouch=()=>document.body.classList.contains('touch')
// Blindado o helicóptero enemigo elegido: se puede hackear.
const hackable=e=>e?.team>0&&selected.length===1&&hijackRules.types.includes(e.type)&&!war&&!aim
const fighters=()=>selected.map(byId).filter(u=>u?.team===0&&armed(u))
// Botón de humo: blindados elegidos con la carga lista o segundos hasta la próxima.
function smokeLabel(){
 const tanks=selected.map(byId).filter(u=>u?.team===0&&u.type==='tank')
 if(!tanks.length)return ''
 const ready=tanks.filter(u=>g.time>=(u.smokeAt||0)).length
 return ready?tanks.length>1?'Humo ×'+ready:'Humo':'Humo '+Math.ceil(Math.min(...tanks.map(u=>u.smokeAt))-g.time)+' s'
}
function squadTargets(){
 const squad=fighters()
 if(!squad.length)return []
 return targets(g,{x:squad.reduce((n,u)=>n+u.x,0)/squad.length,z:squad.reduce((n,u)=>n+u.z,0)/squad.length})
}
const troopKeys=['worker','soldier','gunner','cluster','tank','drone','heli','tomahawk']
const byId=g.byId
const own=type=>g.entities.filter(e=>e.team===0&&(!type||e.type===type))
const active=()=>mode==='play'&&!modal&&g.winner===null
const content=key=>defs[key]||techs[key]
const tasks={dig:'Explorando',idle:'Disponible',move:'En camino',gather:'Recolectando',attack:'En combate',build:'Construyendo',repair:'Reparando'}
tasks.board='Embarcando'
tasks.assemble='Armando vehículos'
tasks.clean='Descontaminando'
tasks.disarm='Desactivando mina'
tasks.study='Estudiando un yacimiento'
const climates={despejado:['Despejado',null],nublado:['Nublado',Cloud],viento:['Viento fuerte',Wind],lluvia:['Lluvia',CloudRain],tormenta:['Tormenta',CloudLightning]}
const moment=h=>h<6||h>=20?'Noche':h<8?'Amanecer':h<12?'Mañana':h<14?'Mediodía':h<17?'Tarde':'Atardecer'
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
const approaching=createApproach(g)
const emergency=createEmergency({center,mini})
const defense=createDefense({g,byId,center,notify,active,mini,onReinforce(sent){
 if(sent.some(e=>!defs[e.type].air))dispatch('reinforce',4)
 else mixer?.say('fly',4)
}})
const formations={line:'Línea',column:'Columna',wedge:'Cuña',spread:'Dispersión',circle:'Círculo'}
const orders={patrol:'Patrullar',hold:'Mantener posición',escort:'Escoltar',advance:'Avanzar atacando',rally:'Reunión'}
let tactical=false,pending='',formation=''
const flag=$('#rallyFlag')
flag.innerHTML=icon(Flag)
function resetTactics(){
 tactical=false;pending='';formation=''
}
function tacticsMenu(){
 const shapes=Object.entries(formations).map(([k,name])=>
  '<button data-shape="'+k+'" aria-pressed="'+(formation===k)+'">'+name+'</button>').join('')
 const buttons=Object.entries({patrol:Route,hold:LocateFixed,escort:Shield,advance:Footprints}).map(([k,i])=>
  '<button data-order="'+k+'">'+icon(i)+orders[k]+'</button>').join('')
 return '<div class="shapes">'+shapes+'</div><div class="maneuvers">'+buttons+
  '<button data-act="tactics">'+icon(ChevronLeft)+'Volver</button></div>'
}
function issue(p={},target){
 const kind=pending
 const err=kind==='rally'?g.rally(selected[0],p.x,p.z):
  g.tactic(selected,kind,p.x,p.z,target?.id,canRoute()?f.viaZ:undefined,formation||undefined)
 if(err)return notify(err)
 marked=null;pending='';tactical=false
 if(kind!=='hold')v.effect({type:'move',x:p.x,z:p.z,team:0})
 tone(410,.15,.06,210)
 notify(kind==='rally'?'Punto de reunión fijado':orders[kind]+(formation&&kind!=='hold'?' · '+formations[formation]:''))
 hud()
}
function select(ids){
 resetTactics()
 selected=ids;build=null;war=false;aim=false;nuke=false;$('#tip').hidden=true
 if(ids.length)tone(540,.1,.03,850)
 const unit=speaker(ids)
 if(unit)mixer?.select(unit.type)
 hud()
}
function center(e){if(e){f.x=e.x;f.z=e.z}}
// La rotación es independiente del generador de clima y evita perfiles repetidos
// cuando al menos uno de los dos rivales se deja en automático.
const strategies=Object.keys(personalities)
const preferences=['auto','auto']
try{
 const saved=JSON.parse(localStorage.getItem('austral-rivales'))
 for(let i=0;i<2;i++)if(strategies.includes(saved?.[i]))preferences[i]=saved[i]
}catch{}
function opponents(){
 const turn=Number.isSafeInteger(season)?Math.abs(season):0
 const result=preferences.slice()
 for(const i of [0,1])if(result[i]==='auto'){
  const choices=strategies.filter(k=>k!==result[1-i])
  result[i]=choices[(turn+1+i*(1+Math.floor(turn/5)))%choices.length]
 }
 return result
}
function profileSummary(){
 return g.teams.slice(1).map((t,i)=>{
  const p=personalities[t.personality]
  return '<div class="rival-summary"><b style="color:'+colors[i+1]+'">'+factions[i+1]+'</b> · '+(p?p.name:'Clásica')+
   (p?'<div>'+p.style+'</div>':'')+'</div>'
 }).join('')
}
function rivalSettings(){
 const panel=$('article')
 const options=['<option value="auto">Automática</option>',...strategies.map(k=>'<option value="'+k+'">'+personalities[k].name+'</option>')].join('')
 panel.innerHTML='<small>Partida nueva</small><h2>Personalidades rivales</h2>'+
  preferences.map((_,i)=>'<label class="rival-setting"><b style="color:'+colors[i+1]+'">'+factions[i+1]+'</b><select>'+options+'</select><span></span></label>').join('')+
  '<p>La opción automática rota con cada partida. Al continuar una guardada se conservan sus rivales.</p><button class="primary" data-act="close">Listo</button>'
 const selectors=panel.querySelectorAll('select')
 const describe=()=>opponents().forEach((key,i)=>{
  const p=personalities[key]
  selectors[i].nextElementSibling.textContent=(preferences[i]==='auto'?p.name+' · ':'')+p.style
 })
 selectors.forEach((el,i)=>{
  el.value=preferences[i]
  el.onchange=()=>{
   preferences[i]=el.value
   try{localStorage.setItem('austral-rivales',JSON.stringify(preferences))}catch{}
   describe()
  }
 })
 describe()
 panel.scrollTop=0
 selectors[0].focus({preventScroll:true})
}
$('#rivals').onclick=()=>popup('rivals')
function popup(kind){
 if(kind&&mode==='play'){photo=false;document.getElementById("hud").hidden=false}
 mixer?.pause(Boolean(kind))
 if(kind==='pause'&&!modal){paint();capture();keep()}
 modal=kind;keys.clear();cancelDrag();$('#tip').hidden=true
 $('#overlay').hidden=!kind
 const panel=$('article')
 panel.className='panel'
 panel.scrollTop=0
 panel.onclick=panel.onchange=null
 if(!kind)return
 if(kind==='campaign')return showCampaign(panel,log,g.level,launchMission,()=>popup(mode==='intro'?'':'end'))
 if(kind==='operations')return showOperations(panel,g,factions,()=>{popup('');hud()})
 if(kind==='archives'){
  return showArchive(panel,{archive,mapId,snapshot,playing:mode==='play',load:loadSlot,back:()=>popup(mode==='play'?'pause':'')})
 }
 if(kind==='report')return showReport(panel,g,colors,factions,()=>popup(g.winner===null?'pause':'end'))
 if(kind==='rivals')return rivalSettings()
 const help=kind==='help',pause=kind==='pause'
 const title=help?'Cómo jugar':pause?'Partida en pausa':g.winner===0?(g.mission?'Misión cumplida':'Victoria de Austral'):'Derrota de Austral'
 $('article').innerHTML='<small>Age of Civilization · 2050</small><h2>'+title+'</h2>'+
 (help?`<p><b>${g.mission?'Completá la misión o destruí ambos centros cívicos rivales.':'Destruí los dos centros cívicos rivales.'}</b> Si cae tu centro cívico, perdés la partida. Vigilá su vida en el botón Base y pulsá Espacio para volver a defenderlo. ${delta?'<b>Delta del Paraná.</b> K selecciona una lancha. Embarcá hasta cuatro infantes cercanos, hacé clic en una costa y al llegar pulsá U. Para volar un puente, seleccioná tropas armadas y hacé clic en el tablero. Las tropas sobre el puente se pierden. J cambia de cruce.':pampa?'Pampa Abierta tiene cinco puentes. Elegí tropas terrestres y usá Ruta (J) para cambiar de cruce. El círculo amarillo marca el puente elegido.':cordillera?'Seleccioná tropas terrestres y usá Ruta (J) para elegir el puente antes de dar la orden. El círculo amarillo marca el cruce.':'Los tres puentes conectan el valle.'} Tu ciudad es la turquesa.</p>
 <p><b>Clic izquierdo</b> sobre una unidad y otro en el suelo para moverla. Para mover varias, mantené el izquierdo, rodealas con el marco, soltá y marcá el destino. Con tropas seleccionadas, hacé clic en un rival para atacarlo. Mayús suma unidades. <b>Clic derecho</b> para mover, atacar, extraer o reparar. Esc cancela.</p>
 <p><b>Elegir qué atacar (X).</b> Todo se hace con el <b>clic izquierdo</b>: uno sobre tus tropas y otro sobre lo que querés destruir, sea una unidad o un edificio como la eólica. El puntero dice qué vas a atacar y un círculo rojo marca el blanco. Con <b>X</b> aparece la lista de objetivos.</p>
 <p><b>Tácticas (Y).</b> Elegí una formación y marcá el terreno para moverte o combinala con una orden. Patrullar va y vuelve. Escoltar requiere tocar una unidad propia. Mantener posición permite disparar sin perseguir. Avanzar atacando retoma la marcha tras combatir. Esc cancela.</p>
 <p><b>Reunión.</b> Elegí el centro cívico, el complejo militar o la fábrica y marcá suelo libre para las nuevas tropas. <b>T</b> centra el último ataque. Alertas guarda cinco avisos y Reforzar envía hasta cuatro tropas libres.</p>
 <p><b>Celular y tablet.</b> Tocá para elegir y para mandar. Arrastrá con un dedo para recorrer, con dos para acercar o girar. «Varias» permite rodear un grupo. Mantené apretado para mover o reparar sin cambiar la selección.</p>
 <p><b>Torre de alarma.</b> Si atacan el centro cívico, suenan los altavoces y gira la baliza roja. Si la derriban, la radio sigue funcionando. Seleccioná un ingeniero (G) y elegí Alarma para reconstruirla.</p>
 <p><b>Arquitecto (B)</b> levanta edificios y repara estructuras a martillazos. Elegí un edificio y hacé clic en suelo libre. Nadie repara bajo fuego: hay que esperar 15 segundos sin impactos.</p>
 <p><b>Ingeniero (G)</b> construye torretas de alcance 8 contra cualquier atacante y torres antiaéreas de alcance 13, que solo les tiran a aeronaves y paracaidistas. Sin un ingeniero en la fábrica, los vehículos esperan. <b>Minero (N)</b> extrae metal y cristal. Marcale un terreno libre y excava 12 segundos: descubre un yacimiento nuevo y se queda a explotarlo. Libre, trabaja solo: va al yacimiento que más falta hace o abre una excavación si ya hay cuatro mineros ahí.</p>
 <p><b>Minas antitanque.</b> El ingeniero entierra hasta 12. Solo detonan bajo un blindado enemigo. En Normal y Difícil los rivales también las usan si juntás cinco blindados o más. Un soldado, un dron o cualquier otra unidad las descubre a 6 pasos; después podés atacarlas.</p>
 <p><b>Paracaidistas.</b> Los rivales con Aeronáutica mandan aviones. Los soldados caen en distintos puntos, fuera del alcance de tus defensas si encuentran un hueco, y atacan edificios con RPG. La torre antiaérea les tira a ellos y al avión mientras estén a su alcance. Si caen lejos, no los ve: mandá tropas. En el minimapa llevan un aro blanco.</p>
 <p><b>Hackeo de vehículo.</b> Con laboratorio y Automatización, elegí un blindado o helicóptero enemigo y tocá <b>Hackear</b> (150 de metal y 70 de cristal). Necesitás una unidad o un edificio a menos de 14. A los 4 segundos pasa a tu bando y ataca a su antigua ciudad. Los rivales pueden hacerte lo mismo: si ves el aro amarillo sobre un vehículo tuyo, alejalo para cortar el enlace.</p>
 <p><b>Artillero de racimo.</b> Se distingue por el uniforme arena, el sombrero de ala ancha y las granadas naranjas. Cuesta 110 de metal y 35 de cristal y pide Armamento I. Su proyectil se abre en el aire y reparte ocho bombas en una zona amplia: usalo contra grupos. Contra edificios o un blanco solo conviene el artillero común. No alcanza aeronaves ni a menos de 4,5 pasos.</p>
 <p><b>Lanzador Tomahawk.</b> La unidad más cara: 320 de metal y 180 de cristal. Sale de la fábrica tras investigar Armamento II. Se detiene, levanta los tubos y lanza un misil guiado de alcance 18 cada 7 segundos. Daña en zona, pega un 25 % más a edificios y un 50 % más a aeronaves. No puede tirar a menos de 4 pasos: escoltalo. Los rivales con Armamento II también lo usan en Normal y Difícil.</p>
 <p><b>Cortina de humo (C).</b> Seleccioná un blindado y pulsá <b>Humo</b>. Tapa la visión 12 segundos: nadie ve ni apunta a lo que está adentro o detrás, ni vos ni los rivales. A 3 pasos se ven igual. Sirve para cruzar un puente, acercarte a las torretas o retirarte. Tarda 45 segundos en recargar y el viento la corre.</p>
 <p><b>Clima.</b> Las nubes reducen la energía solar, el viento aumenta la eólica y la lluvia frena a las unidades terrestres. En las tormentas caen rayos, el campo se encharca y a veces graniza. Nada de eso hace daño.</p>
 <p><b>Complejo militar.</b> Forma soldados y artilleros más rápido que el centro cívico. Empezás con uno y el arquitecto puede construir más: los pedidos de <b>R</b> se reparten solos. Cada ciudad admite 64 unidades.</p>
 <p><b>Neblina.</b> Un día sí y uno no, a la mañana, hasta pasado el mediodía. Las tropas rivales aparecen recién a 13 pasos de tus unidades o edificios, y todas las armas pierden un tercio del alcance. La antiaérea y el centro cívico pierden menos, porque tienen radar. Los rivales también tardan más en verte: es buen momento para sorprenderlos.</p>
 <p><b>Geólogo.</b> Formá uno en el centro cívico y marcá una zona libre. Excava solo y descubre metal o cristal. Busca minas nuevas sin parar y tus mineros las extraen a medida que se agotan las otras. Podés tener seis vetas nuevas activas, sumando las que abren los mineros. Con el tope completo, el geólogo estudia un yacimiento y ahí se extrae un 25 % más rápido.</p>
 <p><b>Reclutar (R).</b> Pedí mineros, soldados, artilleros, blindados y aeronaves desde cualquier lugar. «Pedir de a» cambia la cantidad por clic: 1, 3 o 5. Debajo de cada unidad, en rojo, está lo que te falta.</p>
 <p><b>Infantería.</b> Seleccioná soldados y artilleros (I para todos) y hacé clic en el destino o en un rival. Con L alternás entre todas las barras de vida y solo selección o daños.</p>
 <p><b>Cortar la energía.</b> Los puntos con centro amarillo del minimapa son fuentes rivales. Si destruís todas las de una ciudad, se apagan su fábrica, su laboratorio y sus torres, y no puede reconstruirlas. Si queda una en pie, vuelve a levantar otras.</p>
 <p><b>Minas antitanque.</b> Mandá infantería adelante para descubrirlas. Seleccioná un ingeniero y tocá la mina descubierta para desactivarla en 3 segundos al llegar. También podés atacarla con tropas armadas o rodearla con tus blindados.</p>
 <p><b>Drones, helicópteros, central y misil.</b> Todos piden un laboratorio: pulsá <b>Z</b> o elegí Laboratorio en el centro cívico, y el arquitecto lo levanta solo. Con <b>Z</b> también volvés a él. En el laboratorio investigá Automatización para los drones y después Aeronáutica para los helicópteros. Red inteligente habilita la central nuclear. Debajo de cada botón, en rojo, está el próximo paso.</p>
 <p><b>Misil balístico.</b> Con la red inteligente, las dos mejoras de armas y una central nuclear, investigá el programa balístico y construí un silo. Armá el misil, pulsá <b>Lanzar</b> y marcá el blanco. Tarda 12 segundos en caer. El daño disminuye desde el centro hacia el borde rojo y afecta a ambos bandos. Una capital puede perder hasta la mitad de su vida máxima y siempre sobrevive al impacto directo. Los rivales con energía responden al lanzamiento.</p>
 <p><b>Radiación.</b> El área verde dura 2 minutos tras el impacto o 90 segundos tras la destrucción de una central terminada. El arco exterior indica el tiempo restante. La flecha muestra hacia dónde la llevaría el viento, que puede cambiar.</p>
 <p><b>Descontaminar.</b> Seleccioná un ingeniero y mandalo a la zona verde. La limpia tres veces más rápido, pero pierde vida mientras trabaja. Varios ingenieros terminan antes y se exponen menos.</p>
 <p><b>Laboratorio.</b> Investigá las dos mejoras de armas en orden. Si falta energía, la producción se demora. La noche apaga las centrales solares.</p>
 <p><b>Veteranía.</b> Las tropas ganan experiencia al combatir. A los 100 XP ganan un 5 % de daño. A los 250 reducen un 10 % el daño recibido por impactos. A los 500 pasan a Élite y la bonificación de daño sube al 15 %. Las bajas civiles no dan experiencia.</p>
 <p><b>Partidas y estadísticas.</b> Pausá con P para guardar, exportar una copia o consultar la evolución de Austral. Al terminar, Estadísticas compara los tres bandos.</p>
 <p><b>Cámara.</b> Arrastrá con el botón derecho para recorrer el mapa o con la rueda presionada para girar. Girá la rueda para acercar o alejar.</p>
 <p><b>WASD</b> desplaza · <b>Q/E</b> gira · <b>Espacio</b> capital · <b>M</b> ejército · <b>Ctrl + 1–9</b> guarda grupos · <b>1–9</b> selecciona · <b>P</b> pausa · <b>F</b> pantalla completa · <b>V</b> ocultar mandos.</p>`:
 '<p>'+Math.floor(g.time/60)+' min · '+levels[g.level].name+' · '+team.tech.length+(team.tech.length===1?' tecnología':' tecnologías')+' · '+team.pop+(team.pop===1?' unidad':' unidades')+'</p>')+
 (!help?missionText(g)+campaignWarning:'<p><b>Operaciones (O)</b> · Consultá el desarrollo urbano, negociá acuerdos y enviá misiones de reconocimiento.</p>')+
 (pause?profileSummary():'')+
 (pause&&savedAt!==null?'<p>Partida guardada en este navegador. Podés cerrar y seguir después.</p>':'')+
 (pause&&saveError?'<p role="alert">'+saveError+'</p>':'')+
 (!help&&!pause&&g.lossReason?'<p>'+g.lossReason+'</p>':'')+
 (help||pause?'<button class="primary" data-act="close">'+(mode==='intro'?'Volver':'Continuar')+'</button>':'')+
 (pause?'<button data-act="archives">Partidas</button><button data-act="quality">Gráficos · '+v.profile+'</button>':'')+
 (!help?'<button data-act="report">Estadísticas</button>':'')+
 (!help&&!pause&&g.winner===0&&nextMap?'<button class="primary" data-act="next">Siguiente nivel · '+missions[nextMap].region+'</button>':'')+
 (!pause&&!help&&g.mission?'<button data-act="campaign">Campaña</button>':'')+
 (!help?'<button data-act="restart">Nueva partida</button>':'')
}
function launchMission(id){
 if(!Object.hasOwn(missions,id))return
 if(id!==mapId||mode!=='intro'){
  try{sessionStorage.setItem(missionKey,id)}catch{return notify('No se pudo guardar el cambio de misión')}
  return scenario(id)
 }
 if(!g.startMission())return
 popup('')
 try{localStorage.setItem('austral-clima',String(season+1))}catch{}
 begin()
 notify(missions[id].name+' · '+missions[id].goal)
}
function scenario(id){
 location.replace('#'+id)
 location.reload()
}
for(const button of document.querySelectorAll('[data-map]')){
 const current=button.dataset.map===mapId
 button.setAttribute('aria-pressed',current)
 if(!current)button.onclick=()=>scenario(button.dataset.map)
 const past=stored(button.dataset.map)?.game?.time
 if(past>=0)button.querySelector('span').textContent='Guardada · '+Math.floor(past/60)+' min'
}
// La elección vale para la próxima partida nueva. Una guardada conserva la suya.
const levelButton=$('#level')
function pickLevel(id){
 if(!g.setLevel(id))g.setLevel('normal')
 levelButton.textContent='Dificultad · '+levels[g.level].name
 levelButton.title='Cambia la frecuencia y el tamaño de los ataques rivales en la próxima partida nueva'
}
try{pickLevel(localStorage.getItem('austral-dificultad'))}catch{pickLevel('normal')}
levelButton.onclick=()=>{
 const ids=Object.keys(levels)
 pickLevel(ids[(ids.indexOf(g.level)+1)%ids.length])
 try{localStorage.setItem('austral-dificultad',g.level)}catch{}
}
const resume=$('#resume')
if(stored(mapId)?.game){
 resume.hidden=false
 resume.innerHTML='Continuar partida '+icon(ArrowRight)
 $('#start').className=''
 $('#start').textContent='Nueva partida'
 $('#start').title='Reemplaza la partida guardada de este escenario a los 30 segundos'
}
function loadSlot(id){
 const data=archive.read(id)
 if(!data||!createGame().load(data.game))throw Error('La partida no es compatible.')
 if(mode==='intro')return restore(data)
 // Una página nueva evita arrastrar vegetación despejada, ruinas y efectos.
 sessionStorage.setItem(restoreKey,id)
 switching=true
 location.reload()
}
resume.onclick=()=>restore(archive.read('auto'))
function restore(past){
 let ok=false
 try{ok=g.load(past?.game)}catch{}
 if(!ok){
  // Una versión anterior del juego o datos dañados. No se intenta adivinar el estado.
  resume.disabled=true
  resume.textContent='La partida guardada no es compatible'
  return
 }
 resumed=true
 thumbnail=past.thumbnail
 popup('')
 const {x,z,a,d,viaZ}=past.camera||{}
 if([x,z,a,d].every(Number.isFinite))Object.assign(f,{x,z,a,d,viaZ})
 Object.assign(groups,past.groups)
 begin()
 notify('Partida recuperada · '+Math.floor(g.time/60)+' min')
}
const canRoute=()=>(cordillera||delta||pampa)&&selected.some(id=>{
 const u=byId(id)
 return u?.team===0&&!defs[u.type].air&&armed(u)
})
const routeName=()=>['Auto',...crossingNames][crossings.indexOf(f.viaZ)+1]
function action(a){
 if(!modal&&g.winner!==null)return
 if(a==='campaign'&&(modal==='end'||mode==='intro'))return popup('campaign')
 if(a==='operations'&&active()&&g.winner===null)return popup('operations')
 if(a==='pass'&&active())return center(pass)
 if(a==='archives'&&(modal==='pause'||mode==='intro'&&!modal))return popup('archives')
 if(a==='report'&&(modal==='pause'||modal==='end'))return popup('report')
 if(a==='next'&&g.winner===0&&nextMap)return g.mission?launchMission(nextMap):scenario(nextMap)
 if(a==='quality'){v.quality();draw();return popup('pause')}
 if(a==='restart')return location.reload()
 if(a==='close')return popup('')
 if(modal)return
 if(a==='help'||a==='pause')return popup(a)
 if(!active())return
 if(a==='tactics'){
  if(!fighters().length)return notify('Seleccioná tropas para dar órdenes tácticas')
  if(tactical===false&&fighters().length!==selected.length)selected=fighters().map(u=>u.id)
  aim=false;pending='';tactical=!tactical;marquee=false
  return hud()
 }
 if(a==='clearRally'){
  notify(g.rally(selected[0])||'Punto de reunión eliminado')
  return hud()
 }
 if(['cancel','aim','area','stop'].includes(a)){pending='';tactical=false}
 if(a==='route'&&canRoute()){
  f.viaZ=crossings.slice(crossings.indexOf(f.viaZ)+1).find(intact)
  notify('Próxima orden · Ruta '+routeName())
  return hud()
 }
 if(a==='sound'){sound=!sound;mixer?.mute(!sound);updateSoundButton()}
 if(a==='home'){
  const hq=own('hq')[0]
  if(hq){center(hq);select([hq.id])}
  return
 }
 if(a==='army')select(own().filter(e=>defs[e.type].unit&&defs[e.type].hit).map(e=>e.id))
 if(a==='aim'){
  if(!fighters().length)return notify('Elegí primero tus tropas · Botón Ejército')
  aim=!aim;build=null;hud()
 }
 if(a==='area'){marquee=!marquee;hud();if(marquee)notify('Arrastrá el dedo para rodear tus unidades')}
 if(a==='war'){
  const open=!war
  select([]);war=open;hud()
 }
 if(a==='batch'){batch={1:3,3:5,5:1}[batch];hud()}
 if(a==='infantry'){
  const troops=own().filter(e=>infantry.includes(e.type))
  if(!troops.length)return notify('No hay soldados a pie · Reclutalos en el centro cívico')
  select(troops.map(e=>e.id))
 }
 if(delta&&a==='boat'){
  const boats=own('boat')
  if(!boats.length)return action('buyBoat')
  const boat=boats[(boats.findIndex(e=>e.id===selected[0])+1)%boats.length]
  center(boat);select([boat.id])
  return notify(boat.cargo.length?'Marcá una costa y desembarcá al llegar (U)':'Embarcá tropas y marcá una costa para navegar')
 }
 if(delta&&a==='buyBoat'){
  const err=g.buyBoat()
  if(err)return notify(err)
  const boat=own('boat').at(-1)
  center(boat);select([boat.id]);return notify('Lancha lista en la costa')
 }
 if(delta&&a==='board'){
  const boat=byId(selected[0])
  if(boat?.type!=='boat')return
  const distance=u=>Math.hypot(boat.x-u.x,boat.z-u.z)
  const crew=own().filter(u=>infantry.includes(u.type)&&u.task!=='board'&&distance(u)<12)
   .sort((a,b)=>distance(a)-distance(b)).slice(0,defs.boat.capacity-boat.cargo.length)
  if(!crew.length)return notify('Acercá soldados a la costa para embarcar')
  const err=g.order(crew.map(u=>u.id),boat.x,boat.z,boat.id)
  if(!err)boardingId=boat.id
  return notify(err||'Embarcando · Esperá a que se ocupen las plazas')
 }
 if(a==='unload'){
  const boat=byId(selected[0])
  if(!transport(boat)||boat.team!==0)return
  const before=boat.cargo.map(s=>s.id)
  const err=g.unload(boat.id)
  const troops=before.filter(byId)
  if(troops.length)select(troops)
  notify(err||'Desembarcaron '+troops.length+' de '+before.length)
  hud()
 }
 if(a==='lab')return buildLab()
 const trade={builder:'architect',engineer:'engineer',miner:'worker'}[a]
 if(trade){
  const ws=own(trade)
  if(!ws.length)return notify('No hay '+{architect:'arquitectos',engineer:'ingenieros',worker:'mineros'}[trade]+' · Formalos en el centro cívico')
  const w=ws[(turns[trade]=(turns[trade]??-1)+1)%ws.length];select([w.id]);center(w)
 }
 if(a==='stop'&&!g.order(selected,null,null))mixer?.say(defs[speaker().type].air?'hover':'stop',2)
 if(a==='hijack'){
  const error=g.hijack(selected[0])
  if(error)notify(error)
  return hud()
 }
 if(a==='smoke'){
  const err=g.smoke(selected)
  notify(err||'Cortina de humo · Nadie ve ni apunta a través de ella')
  if(err)tone(125);else mixer?.say('move',2)
  hud()
 }
 if(a==='nuke'){
  const silo=byId(selected[0])
  if(silo?.type!=='silo'||silo.team!==0||!silo.armed)return
  build=null;nuke=true
  notify((byTouch()?'Tocá el blanco':'Clic en el blanco · Clic derecho para cancelar')+' · El lanzamiento no se puede deshacer')
  hud()
 }
 if(a==='cancel'){build=null;nuke=false;hud()}
}
// El blanco se marca en el suelo, igual que una obra.
function fire(p){
 const err=g.launch(selected[0],p.x,p.z)
 if(err)return notify(err)
 nuke=false;hud()
}
function option(key){
 const e=byId(selected[0]),d=content(key)
 if(!active()||!war&&(!e||e.team!==0))return
 if(defs[key]?.unit){
  const {made,needs}=g.recruit(key,batch,war?undefined:e.id)
  const why=needs.filter(n=>made<batch||n.soft).map(n=>n.text).join(' · ')
  notify((made?made+' × '+d.name+' en camino'+(why?' · ':''):d.name+' · ')+(made&&made<batch&&why?'Para más: ':'')+why)
  tone(made?680:125);$('#tip').hidden=true;return hud()
 }
 let err
 if(defs[e.type].unit){
  if(d.requires&&!team.tech.includes(d.requires))err=d.name+' · '+g.needs(key).map(n=>n.text).join(' · ')
  else if(team.metal<d.metal||team.crystal<d.crystal)err='Recursos insuficientes'
  else{build=key;notify('Colocá '+d.name+(byTouch()?' · Tocá el terreno':' · Clic derecho para cancelar'))}
 }else err=techs[key]?g.research(e.id,key):g.train(e.id,key)
 if(err)notify(err)
 tone(err?125:680);$('#tip').hidden=true;hud()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button')
 if(active()&&b?.dataset.shape){
  formation=formation===b.dataset.shape?'':b.dataset.shape
  notify(formation?formations[formation]+' · Marcá destino o elegí una orden':'Formación automática')
  return hud()
 }
 if(active()&&b?.dataset.order){
  pending=b.dataset.order;marquee=false;tactical=false
  if(pending==='hold')return issue()
  return hud()
 }
 if(b?.dataset.act)action(b.dataset.act)
 if(b?.dataset.key)option(b.dataset.key)
 if(b?.dataset.foe)strikeAt(b.dataset.foe)
})
document.querySelectorAll('[data-lucide]').forEach(i=>i.outerHTML=icon({'circle-help':CircleQuestionMark,pause:Pause,'arrow-right':ArrowRight}[i.dataset.lucide]))
const soundButton=$('[data-act=sound]')
soundButton.className='sound';updateSoundButton()
$('#quick').innerHTML=[['area',BoxSelect,'Seleccionar varias unidades','Varias'],['builder',DraftingCompass,'Seleccionar arquitecto (B)','Arquitecto'],['engineer',Wrench,'Seleccionar ingeniero (G)','Ingeniero'],['miner',Pickaxe,'Seleccionar minero (N)','Minero'],['war',Rocket,'Reclutar mineros y tropas (R)','Reclutar'],['army',Swords,'Seleccionar ejército (M)','Ejército'],['home',Focus,'Ir al centro cívico (Espacio)','Base']].map(([a,i,t,s])=>'<button data-act="'+a+'" title="'+t+'">'+icon(i)+'<span>'+s+'</span></button>').join('')
const baseButton=$('#quick [data-act=home]')
const fleet=$('[data-act=boat]')
fleet.hidden=!delta
$('#start').onclick=()=>{
 g.setPersonalities(...opponents())
 try{localStorage.setItem('austral-clima',String(season+1))}catch{}
 begin()
}
function begin(){
 finishIntro()
 // En celular y tablet la pantalla completa deja más lugar. iPhone no la ofrece.
 if(coarse)document.documentElement.requestFullscreen?.().catch(()=>{})
 try{
  const ctx=new AudioContext()
  mixer=createAudio(ctx,createRadio)
  if(resumed)mixer.say('start',0)
  else dispatch('opening',0)
  ctx.resume().then(()=>{tone(294,.65);tone(440,.8)}).catch(()=>notify('Audio no disponible'))
 }catch{
  sound=false;updateSoundButton();soundButton.disabled=true;soundButton.title='Audio no disponible'
 }
 nextSave=resumed?g.time+20:30
 mode='play';$('#intro').hidden=true;$('#hud').hidden=false
 select(own('hq').map(e=>e.id))
}
const place=()=>war?undefined:byId(selected[0])?.id
function checklist(k){
 const list=g.needs(k,defs[k].unit?place():undefined)
 return list.length?'<p class="lack"><b>Te falta</b><br>'+list.map(n=>'✗ '+n.text).join('<br>')+'</p>':'<p class="ok">✓ Tenés todo lo necesario</p>'
}
// Se actualiza en el lugar: reconstruir el botón mientras cambia el metal cortaría los clics.
const compass=['este','sudeste','sur','sudoeste','oeste','noroeste','norte','noreste']
// Hacia dónde sopla. El norte es la parte de arriba del minimapa.
const downwind=()=>compass[(Math.round(g.weather.heading/(Math.PI/4))%8+8)%8]
// Qué pasa con cada mejora: lista, en marcha, en cola, bloqueada o su precio.
function researchState(k){
 const d=techs[k]
 if(team.tech.includes(k))return ['✓ Lista','done']
 for(const lab of own('lab')){
  const i=lab.queue.findIndex(q=>q.key===k)
  if(i>=0)return i?['En cola','wait']:['Investigando · '+pct(lab.queue[0].progress),'wait']
 }
 if(d.requires&&!team.tech.includes(d.requires))return ['Primero: '+techs[d.requires].name,'lock']
 const missing=g.needs(k)
 if(missing.some(n=>n.id==='plant'))return ['Primero: central nuclear','lock']
 if(missing.length)return ['Faltan '+missing.map(n=>n.short.slice(1)).join(' y '),'no']
 return [d.metal+' M · '+d.crystal+' C · '+d.time+' s','yes']
}
function buildLab(){
 const lab=own('lab').sort((a,b)=>b.progress-a.progress)[0]
 if(lab){select([lab.id]);center(lab);return hud()}
 const err=g.buildNear('lab')
 if(err){tone(125);notify('Laboratorio · '+err);return hud()}
 const site=own('lab')[0]
 center(site)
 notify('Laboratorio en obra · El arquitecto va en camino')
 mixer?.say('build',2);mixer?.effect({type:'build',x:site.x,z:site.z})
 hud()
}
function updateNeeds(){
 for(const o of document.querySelectorAll('#commands .need[data-for]')){
  const k=o.dataset.for
  if(techs[k]){
   const [text,state]=researchState(k)
   if(o.textContent!==text)o.textContent=text
   if(o.dataset.state!==state)o.dataset.state=state
   continue
  }
  const d=defs[k],list=g.needs(k,d.unit?place():undefined),hard=list.filter(n=>!n.soft)
  const room=d.unit?team.cap-team.pop-team.reserved:1
  const many=Math.min(room,d.metal?Math.floor(team.metal/d.metal):99,d.crystal?Math.floor(team.crystal/d.crystal):99)
  // Mientras falte un paso previo, los recursos solo distraen. La ayuda los sigue listando.
  const steps=list.filter(n=>!['metal','crystal'].includes(n.id)),brief=steps.some(n=>n.id==='tech'||n.id==='plant')?steps:list
  const text=list.length?brief.map(n=>n.short).join('\n'):d.unit?'Alcanza para '+many:k==='barracks'?'Forma tropas':k==='lab'?'Investiga mejoras':d.power>0?'+'+d.power+' MW':'Listo'
  if(o.textContent!==text)o.textContent=text
  const state=hard.length?'no':list.length?'wait':'yes'
  if(o.dataset.state!==state)o.dataset.state=state
 }
}
$('#commands').onpointerover=ev=>{
 const k=ev.target.closest('[data-key]')?.dataset.key
 if(!k)return
 const d=content(k)
 $('#tip').innerHTML='<b>'+d.name+'</b><p>'+d.desc+'</p>'+icon(Pickaxe)+' '+d.metal+' &nbsp; '+icon(Gem)+' '+d.crystal+' &nbsp; · '+d.time+' s'+(d.power<0?' · '+d.power+' MW':'')+(d.requires&&!defs[k]?'<p>Requiere '+techs[d.requires].name+'</p>':'')+(defs[k]?checklist(k):'')
 $('#tip').style.bottom=(innerHeight-$('#commands').getBoundingClientRect().top+8)+'px'
 $('#tip').hidden=false
}
$('#commands').onpointerout=()=>$('#tip').hidden=true
// Evita recrear iconos y barras si la información no cambió. La ficha
// de selección es un nodo nuevo al cambiar el menú de órdenes.
const lastMarkup=new WeakMap()
function renderPanel(node,html){
 if(lastMarkup.get(node)===html)return
 node.innerHTML=html
 lastMarkup.set(node,html)
}
function hud(){
 if(mode!=='play')return
 if(delta){
  if(boardingId!=null&&!g.entities.some(u=>u.task==='board'&&u.target===boardingId)){
   const boat=byId(boardingId)
   if(boat?.cargo.length)notify('A bordo · '+boat.cargo.length+' de 4 · Marcá una costa')
   boardingId=null
  }
  const count=own('boat').length
  if(fleet.dataset.count!==String(count)){
   fleet.dataset.count=count
   fleet.title=count?'Ir a lanchas (K)':'Comprar lancha · 90 metal y 10 cristal (K)'
   fleet.innerHTML=icon(Ship)+(count?'Lanchas · '+count:'Comprar · 90 M 10 C')
  }
  if(f.viaZ!=null&&!intact(f.viaZ))f.viaZ=undefined
 }
 // Una tropa rival que se mete en el humo deja de estar seleccionada.
 // Lo mismo con un vehículo propio del grupo que nos hackearon.
 selected=selected.filter((id,i,all)=>{const u=byId(id);return u&&!g.concealed(u)&&(all.length===1||u.team===0)})
 const e=byId(selected[0]),q=e?.queue[0]
 if(!e)build=null
 if(nuke&&!(e?.type==='silo'&&e.armed))nuke=false
 v.strike(nuke)
 const capital=own('hq')[0]
 const basePct=capital?Math.ceil(100*capital.hp/capital.maxHp):0
 if(baseButton.dataset.health!==String(basePct)){
  baseButton.dataset.health=basePct
  baseButton.style.setProperty('--health',basePct+'%')
  baseButton.style.setProperty('--condition',basePct<=25?'#ff7868':basePct<=60?'#ffcf63':'var(--mint)')
  baseButton.title='Centro cívico · '+basePct+' % de vida · Ir a la base (Espacio)'
  baseButton.setAttribute('aria-label',baseButton.title)
 }
 defense.render()
 const troops=fighters().length>0
 const producer=e?.team===0&&e.progress===1&&['hq','barracks','factory'].includes(e.type)
 if(pending==='rally'?!producer:!troops)resetTactics()
 const signature=[own('lab').length,tactical,pending,formation,!!e?.rally,delta&&crossings.some(intact),f.viaZ,selected.join(),build,nuke,e?.armed,team.tech.join(),e?.progress===1,q?.key,e?.cargo?.length,war,batch,aim&&squadTargets().map(o=>o.key+o.count).join(),fighters().length>0,smokeLabel()].join('/')
 $('#commands').classList.toggle('idle',!e&&!war&&!aim&&!build)
 if(signature!==lastUI){
  lastUI=signature
  const foes=aim?squadTargets():null
  let opts=foes?[]:war?troopKeys:e?.team===0&&e.progress===1?(e.type==='lab'?['grid','shield','auto','flight','weapons','advanced','ballistic']:defs[e.type].options||[]):[]
  // Con el misil listo solo queda lanzarlo.
  if(e?.armed)opts=[]
  const route=canRoute()&&!war&&crossings.some(intact)?'<button data-act="route" title="Cambiar puente para la próxima orden (J)">'+icon(Focus)+'Ruta · '+routeName()+'</button>':''
  const naval=delta&&!war&&!aim&&e?.team===0&&(e.type==='boat'||e.type==='hq')?
   (e.type==='boat'&&e.cargo.length<defs.boat.capacity?'<button data-act="board" title="Subir infantería cercana">'+icon(ShieldUser)+'Embarcar</button>':'')+
   '<button data-act="buyBoat" title="Pedir lancha en la costa de Austral">'+icon(Ship)+'Lancha<span class="fare">'+defs.boat.metal+' M · '+defs.boat.crystal+' C</span></button>':''
  const unload=e?.team===0&&transport(e)?'<button data-act="unload" title="Desembarcar (U)" '+(e.cargo.length?'':'disabled')+'>'+icon(LogOut)+'Desembarcar</button>':''
  $('#commands').classList.toggle('tree',e?.type==='lab'&&opts.length>0)
  const extra=foes?'':hackable(e)?'<button data-act="hijack" title="'+hijackRules.description+'">'+icon(Bug)+'Hackear<span class="need" id="hijack"></span></button>':troops?'<button data-act="tactics" title="Formaciones y órdenes (Y)">'+icon(Rows3)+'Tácticas</button>':
   producer?(e.type==='hq'&&!own('lab').length?'<button data-act="lab" title="Construirlo cerca del centro cívico (Z)">'+icon(icons.lab)+'Laboratorio<span class="need" data-for="lab"></span></button>':'')+'<button data-order="rally" title="Destino de nuevas tropas">'+icon(Flag)+'Reunión</button>'+(e.rally?'<button data-act="clearRally">'+icon(Square)+'Quitar bandera</button>':''):''
  $('#commands').classList.toggle('tactical',tactical)
  $('#commands').innerHTML='<div class="info"></div><div class="actions">'+(tactical?tacticsMenu():build||nuke||pending?'<button data-act="cancel">'+icon(Square)+'Cancelar</button>':extra+opts.map(k=>{
   const d=content(k),done=team.tech.includes(k),lock=d.requires&&!team.tech.includes(d.requires)
   const name=names[k]||d.name
   if(techs[k])return (d.requires?icon(ArrowRight):'')+'<button data-key="'+k+'">'+icon(icons[k])+'<span class="what"><b>'+d.name+'</b><small>'+d.gives+'</small><span class="need" data-for="'+k+'"></span></span></button>'
   return '<button data-key="'+k+'" class="'+(done||lock?'locked':'')+'">'+icon(icons[k])+(done?'✓ ':q?.key===k?'… ':'')+name+(defs[k]?'<span class="need" data-for="'+k+'"></span>':'')+'</button>'
  }).join('')+(foes?foes.map(o=>'<button data-foe="'+o.key+'" style="border-color:'+colors[o.team]+'">'+icon(icons[o.type]||Building2)+(names[o.type]||defs[o.type].name)+(o.count>1?' ×'+o.count:'')+'<span class="foe" style="color:'+colors[o.team]+'">'+factions[o.team]+(o.source?' ⚡':'')+'</span></button>').join('')+'<button data-act="aim">'+icon(Square)+'Volver</button>':'')+(!build&&opts.some(k=>defs[k]?.unit)?'<button data-act="batch" title="Cantidad por clic">'+icon(Layers)+'Pedir de a '+batch+'</button>':'')+(e?.team===0&&e.armed?'<button data-act="nuke" title="Elegir el blanco del misil">'+icon(Radiation)+'Lanzar</button>':'')+(!foes&&!war&&!build&&smokeLabel()?'<button data-act="smoke" title="Cortina de humo: tapa la visión de todos por '+smokeRules.time+' s (C)"'+(/ s$/.test(smokeLabel())?' class="locked"':'')+'>'+icon(CloudFog)+smokeLabel()+'</button>':'')+route+unload+naval+(!foes&&e?.team===0&&defs[e.type].unit?'<button data-act="stop">'+icon(Square)+'Detener</button>':''))+'</div>'
 }
 let title=e?defs[e.type].name:'Sin selección',sub=byTouch()?'Tocá una unidad o un edificio':'Clic para seleccionar',bar='',label=e?factions[e.team]||'Yacimiento':'Mando'
 if(e){
  if(selected.length>1){
   const squad=selected.map(byId)
   title=selected.length+' unidades'
   sub=byTouch()?'Tocá el suelo para mover el grupo':'Clic en el suelo para mover el grupo'
   bar=health(squad.reduce((s,u)=>s+u.hp,0),squad.reduce((s,u)=>s+u.maxHp,0))
  }
  else if(e.type==='bridge'){
   label='Paso '+crossingNames[crossings.indexOf(e.z)]
   title='Puente · '+Math.ceil(e.hp)+' PV'
   bar=health(e.hp,e.maxHp)
  }
  else if(e.team<0)sub=Math.ceil(e.amount)+' disponibles'
  else{
   const d=defs[e.type]
   bar=health(e.hp,e.maxHp)
   sub=d.unit?tasks[e.task]:d.power?(e.mw>0?'+':'')+Math.round(e.mw??d.power)+' MW':''
   if(d.digTime){
    if(e.task==='dig'&&e.dug>0){
     bar+=track(e.dug/d.digTime,'#eabb59')
     sub='Excavando · '+pct(e.dug/d.digTime)
    }else if(e.type==='worker'){
     if(e.task==='dig')sub='En camino a excavar'
     else if(e.task==='idle')sub=e.surveyStatus||(e.hold?'Detenido · Marcá una zona para excavar':'Buscando trabajo')
    }else if(e.task==='study')sub=(e.swing>0?'Estudiando · Extracción +25 %':'En camino a un yacimiento')+' · '+(e.nextSurvey>g.time?'Nueva búsqueda en '+Math.ceil(e.nextSurvey-g.time)+' s':e.surveyStatus||'Buscando una veta')
    else if(e.task==='idle')sub=e.hold?'Detenido · Marcá una zona':e.nextSurvey>g.time?'Próxima búsqueda en '+Math.ceil(e.nextSurvey-g.time)+' s':e.surveyStatus||'Buscando una veta'
   }
   if(e.task==='disarm'){
    const progress=e.disarmProgress||0
    sub=progress?'Desactivando mina · '+pct(progress):'En camino a la mina'
    bar+=track(progress,'#eabb59')
   }
   if(e.task==='clean'){
    const zone=g.zones.find(z=>Math.hypot(z.x-e.site.x,z.z-e.site.z)<z.r),busy=u=>u.task==='clean'&&u.swing>0
    // Cuentan los ingenieros que ya trabajan en esta zona.
    const crew=zone?g.entities.filter(u=>busy(u)&&Math.hypot(u.x-zone.x,u.z-zone.z)<zone.r).length:0
    sub=zone&&busy(e)?'Limpiando · Faltan '+Math.ceil((zone.until-g.time)/(1+cleanup.rate*crew))+' s':'En camino a la zona radiactiva'
   }
   if(d.hit)sub+=(sub?' · ':'')+'Daño '+attackPower(e.type,g.teams[e.team],e).toLocaleString('es-AR',{maximumFractionDigits:1})+(d.burst?' en ráfaga de '+d.burst:'')
   if(e.team>0&&!d.unit){
    const rival=g.teams[e.team]
    if(rival.dark)sub='Sin energía'
    else if(isSource(e.type))sub+=' · '+(rival.sources>1?'Quedan '+rival.sources+' fuentes':'Última fuente')
   }
   if(delta&&infantry.includes(e.type)&&e.task==='idle'&&!e.team)sub+=' · Clic derecho en una lancha para subir'
   if(transport(e)){
    title='Lancha · '+e.cargo.length+'/'+d.capacity
    sub=e.cargo.length+' / '+d.capacity+' a bordo · '+tasks[e.task]
    bar+='<div class="seats">'+Array.from({length:d.capacity},(_,i)=>{
     const s=e.cargo[i]
     return s?'<span title="'+defs[s.type].name+' · '+Math.ceil(s.hp)+' PV">'+icon(ShieldUser)+track(s.hp/s.maxHp)+'</span>':'<span class="empty">'+icon(ShieldUser)+'</span>'
    }).join('')+'</div>'
   }
   if(e.type==='silo'&&!q)sub=e.armed?'Misil listo · Pulsá Lanzar':'Sin misil · '+sub
   if(e.type==='lab'&&!e.team&&!q)sub=Object.keys(techs).every(k=>team.tech.includes(k))?'Ya investigaste todo':'Elegí una mejora para toda tu ciudad.'
   if(e.progress<1){bar+=track(e.progress,'#72cfff');sub='Obra · '+pct(e.progress)}
   if(q){bar+=track(q.progress,'#72cfff');sub=e.type==='factory'&&!e.team&&!e.crew?(own('engineer').length?'Esperando al ingeniero':'Falta un ingeniero')+' · '+content(q.key).name:content(q.key).name+' · '+pct(q.progress)+' ('+e.queue.length+')'}
  }
 }
 if(war){
  const queued=own().flatMap(b=>b.queue).filter(o=>troopKeys.includes(o.key))
  label='Reclutamiento';title='Mineros y tropas'
  sub=troopKeys.map(k=>[own(k).length,queued.filter(o=>o.key===k).length,names[k]]).filter(([n,m])=>n||m).map(([n,m,s])=>s+' '+n+(m?' (+'+m+')':'')).join(' · ')||'Todavía no tenés unidades'
 }
 if(aim){label='Atacar';title='Elegí el objetivo';sub='⚡ Sin energía no pueden recuperarse. Tus tropas van directo a lo que elijas.'}
 updateNeeds()
 const wire=$('#hijack')
 if(wire&&e){
  const link=team.hijack?.link,mine=link?.id===e.id,why=g.hijackBlock(e.id)
  const text=mine?'Enlace · '+Math.ceil(Math.max(0,link.until-g.time))+' s':why||hijackRules.metal+' M · '+hijackRules.crystal+' C'
  if(wire.textContent!==text)wire.textContent=text
  wire.dataset.state=mine?'wait':why?'no':'yes'
 }
 document.querySelector('#quick [data-act=area]').classList.toggle('on',marquee)
 if(build){label='Construcción';title=defs[build].name;sub=byTouch()?'Tocá el terreno para colocar':'Clic para colocar';bar=''}
 if(nuke){label='Misil balístico';title='Elegí el blanco';sub='Rojo: mayor daño al centro. Verde: radiación. El viento la lleva al '+downwind()+'.';bar=''}
 $('.info').classList.toggle('survey',nuke||(e?.type==='geologist'||e?.type==='worker'||e?.type==='silo'||e?.type==='lab'||e?.task==='clean')&&selected.length===1&&!war&&!aim)
 if(e?.team>0&&g.teams[e.team].personality){
  const t=g.teams[e.team]
  label=factions[e.team]+' · '+(t.scoutId===e.id?'Reconocimiento':personalities[t.personality].name)
 }
 if(tactical){label='Tácticas';title=formations[formation]||'Formación';bar='';sub='Marcá un destino o elegí una orden'}
 else if(pending){label='Orden';title=orders[pending];bar='';sub=pending==='escort'?'Elegí una unidad propia':pending==='rally'?'Marcá suelo libre para las tropas':'Marcá un destino'}
 else if(troops&&!aim)label=orders[e.task]||formations[formation]||label
 if(pending||tactical)$('.info').classList.add('survey')
 if(e&&selected.length===1&&!pending&&!tactical&&!aim&&rankOf(e)>=0){
  const n=rankOf(e),rank=ranks[n],next=ranks[n+1],xp=Math.floor(e.xp||0)
  const details='Daño +'+rank.damage+' % · Protección '+rank.armor+' % · Bajas '+(e.kills||0)
  bar+='<div class="rank" title="'+details+'">'+rank.name+' · '+xp+(next?' / '+next.xp:'')+' XP</div>'
 }
 renderPanel($('.info'),'<small style="color:'+(colors[e?.team]||'white')+'">'+label+'</small><strong>'+title+'</strong>'+bar+'<div class="sub">'+sub+'</div>')
 renderPanel($('#stats'),[[Pickaxe,Math.floor(team.metal),'Metal','#ffbb78'],[Gem,Math.floor(team.crystal),'Cristal','#70dfff'],[Zap,team.demand+' / '+team.power,'Consumo / generación en MW · Producción al '+pct(team.rate),team.rate<1?'#ff6051':'#ffdc62'],[Users,team.pop+' / '+team.cap,'Unidades / límite','#79fbd6']].map(([i,n,t,c])=>'<span title="'+t+'"><i style="color:'+c+'">'+icon(i)+'</i>'+n+'</span>').join(''))
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 const [climate,mark]=g.weather.misty?['Neblina',CloudFog]:g.weather.hail>.3?['Granizo',CloudHail]:climates[g.weather.kind]
 renderPanel($('#time'),icon(mark||(g.hour>=6&&g.hour<20?Sun:Moon))+pad(g.hour)+':'+pad(g.hour%1*60)+'<small>'+moment(g.hour)+' · '+climate+'</small>')
 $('#time').title='Las nubes reducen la energía solar, el viento aumenta la eólica y la lluvia frena a las unidades terrestres. Sopla hacia el '+downwind()
 renderPanel($('#goal'),(g.mission?missionButton(g):icon(Target)+' Destruí las capitales rivales &nbsp; '+g.teams.slice(1).filter(t=>!t.alive).length+' / 2')+g.teams.map((t,i)=>!i||!t.alive?'':'<span class="grid" data-dark="'+t.dark+'" style="color:'+colors[i]+'" title="'+factions[i]+(t.dark?' · Sin energía, no puede recuperarse':' · Fuentes de energía por destruir')+'">'+icon(t.dark?ZapOff:Zap)+(t.truceUntil>g.time?'Paz '+Math.ceil(t.truceUntil-g.time)+' s':t.dark?'Apagón':t.sources)+'</span>').join('')+(team.dark?' · Sin energía · Construí una fuente':team.rate<1?' · Déficit eléctrico · Producción al '+pct(team.rate):'')+
  (g.missiles.length?'<span class="grid" style="color:#ff8a6a" title="Misil en vuelo">'+icon(Bomb)+Math.ceil(Math.min(...g.missiles.map(m=>m.at))-g.time)+' s</span>':'')+
  (g.zones.length?'<span class="grid" style="color:#c4ff57" title="Radiación: segundos hasta que se disipe la última zona">'+icon(Radiation)+Math.ceil(Math.max(...g.zones.map(z=>z.until))-g.time)+' s</span>':''))
}
// Ataca el objetivo elegido en la lista. Solo van las tropas armadas del grupo.
function strikeAt(key){
 const foe=squadTargets().find(o=>o.key===key),v=byId(foe?.id)
 if(!active()||!v)return
 selected=fighters().map(u=>u.id)
 command(v,v)
 aim=false;hud()
}
const label=v=>v.type==='bridge'?'Puente '+crossingNames[crossings.indexOf(v.z)]:defs[v.type].name+(v.team>0?' · '+factions[v.team]:'')
// Órdenes que se entienden con un clic común, según lo que esté seleccionado.
function wanted(hit){
 if(!hit||build)return false
 const mine=selected.map(byId).filter(u=>u?.team===0&&defs[u.type].unit&&u.id!==hit.id)
 if(hit.type==='bridge')return fighters().length>0||mine.some(u=>u.type==='boat')
 if(hit.team<0)return mine.some(u=>u.type==='worker')
 if(hit.team>0&&hit.type==='mine'&&!hidden(hit)&&mine.some(u=>u.type==='engineer'))return true
 if(hit.team>0)return mine.some(u=>defs[u.type].hit)
 if(transport(hit)&&mine.length&&mine.every(u=>infantry.includes(u.type)))return true
 if(!defs[hit.type].unit&&g.hot(hit)&&mine.some(u=>u.type==='engineer'))return true
 return !defs[hit.type].unit&&(hit.progress<1||hit.hp<hit.maxHp)&&mine.length>0&&mine.every(u=>u.type==='architect'||u.type==='engineer')
}
function command(p,target){
 const err=g.order(selected,p.x,p.z,target?.id,canRoute()?f.viaZ:undefined,formation||undefined)
 if(!err&&tactical){tactical=false;hud()}
 const disarming=target?.type==='mine'&&selected.some(id=>byId(id)?.task==='disarm'&&byId(id).target===target.id)
 const attacking=!disarming&&hostile(target)&&fighters().length>0
 if(!err)marked=attacking?target.id:null
 if(!err&&attacking)notify('Atacando · '+label(target))
 if(!err&&disarming)notify('Ingeniero en camino · Desactivación en 3 s al llegar')
 if(err)notify(err)
 else{
  const u=speaker(selected,true),air=defs[u.type].air
  const line={attack:air?'strike':'attack',move:air?'fly':'move',board:'move',repair:'repair',build:'build',assemble:'build',gather:'gather',dig:'gather',clean:'build',disarm:'build'}
  if(selected.some(id=>byId(id)?.type==='worker'&&byId(id).task==='dig'))notify('A excavar · El minero descubre un yacimiento en 12 s y lo explota')
  if(selected.some(id=>byId(id)?.task==='clean'))notify('A descontaminar · El ingeniero pierde vida mientras limpia')
  if(transport(target)&&!target.team&&selected.some(id=>byId(id)?.task==='board'))notify('Embarcando · Seleccioná la lancha para ver las plazas')
  mixer?.say(disarming?'build':line[u.task],2)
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
 f.x=clamp(f.x+from.x-to.x,5,size-5)
 f.z=clamp(f.z+from.z-to.z,5,size-5)
 drag.x=x;drag.y=y
}
// Colocar una obra: comparten este paso el mouse y el dedo.
function place_(x,y){
 const p=v.ground(x,y),err=g.build(selected[0],build,p.x,p.z)
 if(err)return notify(err)
 // Las minas se colocan en serie. El ingeniero termina las que hayan quedado marcadas.
 const more=build==='mine'&&!g.needs('mine').length
 if(!more)build=null
 notify(more?'Mina marcada · Seguí colocando o cancelá':'Obra iniciada');mixer?.say('build',2);mixer?.effect({type:'build',x:p.x,z:p.z});hud()
}
// Con el dedo se admite un margen alrededor de unidades y objetivos chicos.
function touchPick(x,y){
 const exact=v.pick(x,y)
 if(exact)return exact
 for(const [i,j] of [[0,-14],[14,0],[0,14],[-14,0]]){
  const near=v.pick(x+i,y+j)
  if(near&&(near.team!==0||defs[near.type].unit))return near
 }
}
// Con tropas elegidas, un clic a pocos píxeles de un rival cuenta como ataque y no como mover.
function strikePick(x,y){
 const exact=v.pick(x,y)
 if(exact||!fighters().length)return exact
 for(const r of [10,20])for(let i=0;i<8;i++){
  const near=v.pick(x+r*Math.cos(i*Math.PI/4),y+r*Math.sin(i*Math.PI/4))
  if(near?.team>0)return near
 }
}
// Táctil: arrastrar recorre, dos dedos acercan y giran, mantener apretado da una orden.
const fingers=new Map()
let touch=null,marquee=false,holding=0
const pair=()=>{
 const [a,b]=[...fingers.values()]
 return {gap:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),turn:Math.atan2(b.y-a.y,b.x-a.x),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
}
function slide(from,x,y){
 const a=v.ground(from.x,from.y),b=v.ground(x,y)
 f.x=clamp(f.x+a.x-b.x,5,size-5)
 f.z=clamp(f.z+a.z-b.z,5,size-5)
}
function touchDown(e){
 document.body.classList.add('touch')
 fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 try{canvas.setPointerCapture(e.pointerId)}catch{}
 clearTimeout(holding);box.hidden=true
 if(fingers.size===2){touch={pinch:pair(),d:f.d,a:f.a};return}
 if(fingers.size>2){touch=null;return}
 const x=mouse.x=e.clientX,y=mouse.y=e.clientY
 touch={x,y,startX:x,startY:y,moved:false}
 if(!pending&&!build&&!nuke&&!marquee)holding=setTimeout(()=>{
  if(!touch||touch.moved||touch.pinch||!active()||!speaker())return
  touch=null;navigator.vibrate?.(20)
  command(v.ground(x,y),touchPick(x,y))
 },450)
}
function touchMove(e){
 if(!fingers.has(e.pointerId))return
 const x=e.clientX,y=e.clientY
 fingers.set(e.pointerId,{x,y})
 if(!touch||!active())return
 if(touch.pinch){
  if(fingers.size!==2)return
  const now=pair(),turn=Math.atan2(Math.sin(now.turn-touch.pinch.turn),Math.cos(now.turn-touch.pinch.turn))
  slide(touch.last||touch.pinch,now.x,now.y)
  f.d=clamp(touch.d*touch.pinch.gap/now.gap,15,zoomLimit)
  // El giro empieza recién con una torsión clara, para no marear al acercar.
  if(Math.abs(turn)>.2)f.a=touch.a+turn-Math.sign(turn)*.2
  touch.last=now
  return
 }
 mouse.x=x;mouse.y=y
 if(!touch.moved&&Math.hypot(x-touch.startX,y-touch.startY)<10)return
 touch.moved=true;clearTimeout(holding)
 if(build)return
 if(marquee){
  const ids=framedUnits({x:touch.startX,y:touch.startY},x,y)
  touch.ids=ids
  box.hidden=false;box.dataset.count=ids.length
  box.style.cssText='left:'+Math.min(x,touch.startX)+'px;top:'+Math.min(y,touch.startY)+'px;width:'+Math.abs(touch.startX-x)+'px;height:'+Math.abs(touch.startY-y)+'px'
  return
 }
 slide(touch,x,y)
 touch.x=x;touch.y=y
}
function touchUp(e,cancelled){
 if(!fingers.delete(e.pointerId))return
 clearTimeout(holding);box.hidden=true
 const t=touch
 // Al soltar un dedo del gesto doble, el otro no debe dar órdenes.
 touch=null
 if(cancelled||!t||t.pinch||!active())return
 const x=e.clientX,y=e.clientY
 if(build)return place_(x,y)
 if(nuke)return t.moved?undefined:fire(v.ground(x,y))
 if(t.ids){marquee=false;return select(t.ids)}
 if(!t.moved)tap(touchPick(x,y),x,y,false)
}
function tap(hit,x,y,extend){
 if(pending)return issue(v.ground(x,y),hit)
 if(!extend&&wanted(hit))return command(hit,hit)
 if(!hit&&!extend&&speaker())return command(v.ground(x,y))
 let ids=hit?[hit.id]:[]
 if(extend)ids=[...new Set([...selected,...ids])].filter(id=>{const u=byId(id);return u?.team===0&&defs[u.type].unit})
 select(ids)
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(e.pointerType==='touch')return touchUp(e,true)
 if(drag?.pointer===e.pointerId)cancelDrag()
}
canvas.onpointerdown=e=>{
 if(!active()||drag||e.button>2)return
 if(e.pointerType==='touch')return touchDown(e)
 const x=e.clientX,y=e.clientY,p=v.ground(x,y)
 if(build&&e.button===0)return place_(x,y)
 if(nuke&&e.button===0)return fire(p)
 drag={x,y,a:f.a,button:e.button,pointer:e.pointerId}
 if(e.button===2&&!build){drag.point=p;drag.target=v.pick(x,y)}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(e.pointerType==='touch')return touchMove(e)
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
 if(e.pointerType==='touch')return touchUp(e)
 if(drag?.pointer!==e.pointerId)return
 const start=drag
 if(start.button===2)panCamera(e.clientX,e.clientY)
 cancelDrag()
 if(!active()||start.button===1||start.panning)return
 if(start.button===2){
  if(pending){pending='';hud();return}
  if(build||nuke){build=null;nuke=false;hud();return}
  if(start.point)command(start.point,start.target)
  return
 }
 const X=e.clientX,Y=e.clientY
 if(start.preview||Math.hypot(start.x-X,start.y-Y)>=6)
  return select(framedUnits(start,X,Y,e.shiftKey))
 tap(strikePick(X,Y),X,Y,e.shiftKey)
}
canvas.onwheel=e=>{if(active())f.d=clamp(f.d*Math.exp(e.deltaY*.001),15,zoomLimit)}
function onMap(e){
 if(!active())return
 const b=mini.getBoundingClientRect(),p={x:(e.clientX-b.left)*size/b.width,z:(e.clientY-b.top)*size/b.height}
 if(e.button===2){
  if(pending)return pending==='escort'?notify('Elegí la unidad en el terreno'):issue(p)
  if(nuke)return fire(p)
  const target=g.entities.find(u=>u.team!==0&&!hidden(u)&&!g.concealed(u)&&(u.type==='bridge'?Math.abs(p.z-u.z)<3&&Math.abs(p.x-u.x)<halfWidth(u.z):Math.hypot(u.x-p.x,u.z-p.z)<defs[u.type].radius+1))
  command(p,target)
 }
 else center(p)
}
mini.onpointerdown=onMap
mini.onpointermove=e=>{if(e.buttons===1)onMap(e)}
window.onkeydown=e=>{
 if(!modal&&g.winner!==null)return
 if(e.repeat)return
 const k=e.key.toLowerCase()
 if(['campaign','operations','archives','report'].includes(modal)){
  if(k==='escape')$('article [data-back]')?.click()
  return
 }
 if(modal==='rivals'&&k!=='escape')return
 if(k==='f')return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})
 if(modal){if(modal!=='end'&&['escape','p','h'].includes(k))popup('');return}
 if(k==='h')return popup('help')
 if(!active())return
 if(k==='o'&&!e.ctrlKey)return action('operations')
 if(k==='t'&&!e.ctrlKey)return defense.jump()
 if(k==='y'&&!e.ctrlKey)return action('tactics')
 if(k==='escape'&&(pending||tactical)){resetTactics();hud();return}
 if(k==='l')return notify(v.toggleBars()?'Vida · Todas las unidades y estructuras':'Vida · Solo selección y daños')
 if(k==='v'){photo=!photo;document.getElementById("hud").hidden=photo;return}
 keys.add(k)
 if(k==='escape'){if(drag)cancelDrag();else if(build)build=null;else if(nuke){nuke=false;hud()}else if(aim){aim=false;hud()}else if(war){war=false;hud()}else if(selected.length)select([]);else popup('pause')}
 if(/^[1-9]$/.test(k)){
  e.preventDefault()
  if(e.ctrlKey)groups[k]=selected.slice()
  else if(groups[k])select(groups[k].filter(id=>byId(id)?.team===0))
 }
 const a={p:'pause',' ':'home',b:'builder',g:'engineer',n:'miner',r:'war',x:'aim',m:'army',j:'route',k:'boat',u:'unload',i:'infantry',c:'smoke',z:'lab'}[k]
 if(a){e.preventDefault();action(a)}
}
window.onkeyup=e=>keys.delete(e.key.toLowerCase())
window.onblur=()=>{keys.clear();cancelDrag()}
document.onvisibilitychange=()=>{if(document.hidden&&active())popup('pause')}
// El teléfono suspende el audio al bloquearse o cambiar de aplicación. El siguiente toque lo devuelve.
for(const kind of ['pointerup','keydown'])window.addEventListener(kind,()=>mixer?.wake(),true)
// El minimapa y los atajos se apoyan sobre el panel, que mide solo lo que necesita.
new ResizeObserver(([e])=>document.body.style.setProperty('--dock',Math.round(e.borderBoxSize[0].blockSize)+'px')).observe($('#commands'))
window.addEventListener('pagehide',keep)
let landedAt=-20,shouted=-20,uiAt=0,lowPower=false,nextPower=0
const defenseReports=new Map()
let answered=false,callout,reprisalAt=Infinity
const reports={
 approach:["Ojo, se acercan a la capital.","Comandante, hay movimiento cerca de la base.","Atenti, tenemos visitas en el perímetro.","Che, están llegando al centro cívico."],
 down:["Nos tiraron la torre de alarma.","Cayó la torre. Seguimos por radio."],
 online:["Torre lista. Ya tenemos sirena.","La alarma está en servicio."],
 opening:["Comandante, cuando quieras, arrancamos.","Todo listo por acá. ¿Cuál es el plan?"],
 blackout:["Nos falta energía. Revisá la red.","Ojo con el consumo, nos quedamos cortos."],
 complete:["Listo, obra terminada.","Ya está, quedó de primera."],
 research:["Investigación lista, comandante.","Bien ahí, ya tenemos la mejora."],
 reinforce:["Recibido, vamos para allá.","Aguanten, ya salimos.","En camino, che.","Vamos a darles una mano."],
 cover:["Lo tenemos en la mira.","¡Fuego! Cubrimos el sector.","Estamos disparando, cambio.","¡Dale, que los frenamos acá!"],
 capital:["¡Atención! ¡Están atacando la capital!","¡Comandante, mandá refuerzos a la base!","¡Ojo, le están dando al cuartel!","¡Todos a la base, que no pasen!"],
 critical:["¡La capital está por caer!","¡Se nos viene la noche, defendé el cuartel!","¡Aguanten, que todavía estamos a tiempo!","¡Nos hacen pelota la base! ¡Reaccioná!"],
 relief:["Aflojó el fuego en la capital.","¡Bien ahí! La base sigue en pie.","Por ahora, dejaron de disparar.","¡Uf! Esa estuvo cerca."],
 sector:["¡Che, nos están atacando!","¡Vamos, muchachos! ¡Defiendan la posición!","¡Ojo, nos están pegando fuerte!","¡A cubrir ese sector, vamos!"]
}
const rotation=Object.fromEntries(Object.keys(reports).map(k=>[k,0]))
rotation.opening=Math.floor(Math.random()*reports.opening.length)
function dispatch(kind,priority){
 const n=rotation[kind]++%reports[kind].length
 mixer?.say(kind+n,priority)
 return reports[kind][n]
}
let danger='',reminder=0,sectorIndex=0,nextApproach=0
function reportCapital(events){
 const hq=g.entities.find(e=>!e.team&&e.type==='hq')
 const tower=g.entities.find(e=>!e.team&&e.type==='siren')
 const hit=capitalUnderAttack(hq,g.time)
 const level=hit?(hq.hp<=hq.maxHp*.3?'critical':'capital'):approaching(hq)?'approach':''
 emergency.update(level,hq,tower)
 if(hit&&(level!==danger||g.time>=reminder)){
  defenseReports.clear()
  callout=null
  answered=false
  for(const e of events)if(e.type==='alert'&&e.building==='hq'&&e.team===0)defenseReports.set(e.fromId,e)
  reminder=g.time+15
  shouted=elapsed
  notify(dispatch(level,level==='critical'?7:6))
 }else if(level==='approach'&&!danger&&g.time>=nextApproach&&elapsed-shouted>3){
  notify(dispatch('approach',3))
  nextApproach=g.time+20
 }else if(!level&&(danger==='capital'||danger==='critical')&&hq?.hp>0&&hq.progress===1&&elapsed-shouted>3){
  notify(dispatch('relief',2))
 }
 danger=level
}
function reportDefense(e){
 if(elapsed-shouted>=3){
  defenseReports.clear()
  answered=false
  shouted=elapsed
  tone(170,.6)
  const line=sectorIndex++%6
  if(line<2){
   mixer?.say(line?'fuego':'defiendan',5)
   callout=line?'¡Fuego en el hoyo!':'¡Defiendan, boludos!'
  }else callout=dispatch('sector',5)
 }
 defenseReports.set(e.fromId,e)
 const counts=new Map()
 for(const {building} of defenseReports.values()){
  const name=defs[building].name
  counts.set(name,(counts.get(name)||0)+1)
 }
 const places=Array.from(counts,([name,n])=>n>1?name+' ×'+n:name)
 if(callout)notify(callout+' · '+places.join(' y ')+' bajo ataque')
}
function answerDefense(events){
 if(answered||elapsed-shouted>4)return
 // Solo responde una tripulación que ya esté disparando al agresor.
 for(const e of events){
  if(e.type!=='shot'||e.team!==0||!defs[e.weapon]?.unit)continue
  for(const report of defenseReports.values()){
   if(report.attacker!==e.toId)continue
   answered=true
   if(defs[e.weapon].air)mixer?.say('strike',3)
   else dispatch('cover',3)
   return
  }
 }
}
function tick(dt){
 if(modal)return
 elapsed+=dt
 if(mode==='play'){
  const axis=(p,n)=>Number(keys.has(p))-Number(keys.has(n))
  f.a+=axis('e','q')*dt*1.6
  const dx=axis('d','a')+axis('arrowright','arrowleft'),dz=axis('s','w')+axis('arrowdown','arrowup')
  const c=Math.cos(f.a),s=Math.sin(f.a)
  f.x=clamp(f.x+(dx*c+dz*s)*dt*f.d*.68,5,size-5)
  f.z=clamp(f.z+(-dx*s+dz*c)*dt*f.d*.68,5,size-5)
  watch(dt)
  acc+=dt
  while(acc>=.05){
   g.step(.05);acc-=.05
   if(g.winner!==null){acc=0;break}
  }
  mixer?.update(f,g.entities,waterSound,g,mountain,v.fires,elapsed)
  if(team.demand>team.power&&!lowPower&&g.time>=nextPower){
   dispatch('blackout',2)
   nextPower=g.time+30
  }
  lowPower=team.demand>team.power
  // Sirena mientras haya un misil en vuelo.
  mixer?.raid(g.missiles.length>0)
  const events=g.events.splice(0)
  for(let i=booms.length-1;i>=0;i--)if(elapsed>=booms[i].at)mixer?.effect(booms.splice(i,1)[0].e)
  for(const e of events){
   if(e.type==='hijack'){
    notify(e.text)
    if(e.phase==='done'){v.effect(e,elapsed);shouted=elapsed}
    tone(...(e.phase==='warning'||e.phase==='done'&&e.from===0?[230,.7]:e.phase==='cut'?[320,.25]:e.phase==='done'?[880,.4]:[640,.3]))
    lastUI=''
    continue
   }
   if((e.type==='spy'||e.type==='peaceEnd')&&e.text){notify(e.text);continue}
   if(e.type==='promotion'){
    if(!e.team&&elapsed-shouted>3)notify('Ascenso · '+defs[e.unit].name+' · '+ranks[e.rank].name)
    continue
   }
   if(e.type==='destroy'&&e.kind==='hq')for(const [wait,type] of [[.55,'blast'],[1.05,'blast'],[1.5,'blast'],[2.3,'destroy']])booms.push({at:elapsed+wait,e:{type,kind:'hq',x:e.x,z:e.z}})
   if(['shot','destroy','hammer','lightning','blast','launch','nuke','smoke','split'].includes(e.type))mixer?.effect(e)
   if(e.type==='destroy'&&e.kind==='siren'&&!e.team&&e.progress===1&&g.winner===null){
    notify(dispatch('down',5))
    shouted=elapsed
    callout=null
   }
   if(e.type==='lightning'){v.effect(e,elapsed);continue}
   if(e.type==='nuke'){v.effect(e,elapsed);notify('Impacto · El viento lleva la radiación al '+downwind());continue}
   if(e.type==='launch'){notify('Misil en vuelo · Impacto en '+strikeRules.flight+' s · Alejá tus tropas');continue}
   if(e.type==='reprisal'){
    // Se muestra después del aviso de lanzamiento.
    reprisalAt=elapsed+3
    continue
   }
   if(e.type==='exhausted'){
    if(!e.team){notify('Ingeniero en peligro · Sacalo de la radiación');tone(210,.5)}
    continue
   }
   if(e.type==='airdrop'){
    notify('Avión de '+factions[e.team]+' con '+e.count+' paracaidistas · Prepará antiaéreas y tropas')
    tone(300,.8)
    shouted=elapsed
    continue
   }
   if(e.type==='jump')continue
   if(e.type==='fog'){
    notify(e.on?'Neblina · Todos ven y disparan más cerca hasta pasado el mediodía':'La neblina se levantó')
    tone(e.on?300:620,.5)
    continue
   }
   if(e.type==='smoke'){
    if(e.team)notify(factions[e.team]+' se cubre con humo para retirarse')
    continue
   }
   if(e.type==='landed'){
    // Un solo aviso por salto, con el edificio que atacan primero.
    if(elapsed-landedAt>8){
     notify('Paracaidistas en tierra · '+(e.target?'Atacan '+defs[e.target].name.toLowerCase()+' con RPG':'Buscalos en el minimapa'))
     tone(250,.6)
     shouted=elapsed
    }
    landedAt=elapsed
    continue
   }
   if(e.type==='spotted'){notify('Mina rival descubierta · Desactivala con un ingeniero o atacala');tone(520,.3);continue}
   if(e.type==='disarmed'){notify('Mina desactivada');tone(620,.2);continue}
   if(e.type==='mine'){
    if(!e.team)notify('Tu mina alcanzó a un blindado '+factions[e.victim])
    else if(!e.victim)notify('Una mina alcanzó a tu blindado · Mandá infantería adelante para descubrirlas')
    continue
   }
   if(e.type==='leak'){
    notify((e.team?'La central de '+factions[e.team]:'Tu central nuclear')+' contaminó la zona'+(e.team?'':' · Un ingeniero puede limpiarla'))
    tone(150,.9)
    continue
   }
   if(e.type==='retreat'||e.type==='counter'){
    // Una emergencia propia tiene prioridad sobre estos avisos.
    if(elapsed-shouted>3.2)notify(factions[e.team]+(e.type==='retreat'?' se repliega':' prepara un contraataque'))
    tone(e.type==='retreat'?620:230,.35)
    continue
   }
   if(e.type==='energy'||e.type==='blackout'){
    const city=factions[e.team]
    notify(e.type==='energy'?city+' perdió una fuente · '+(e.left>1?'Quedan '+e.left:'Queda 1'):
     e.team?'Apagón en '+city+' · Ya no puede recuperarse':'Austral sin energía · Construí una fuente')
    tone(e.type==='energy'?660:180,.5)
    continue
   }
   if(e.type==='alert'&&e.team===0&&(e.building||e.unitHit))defense.record(e)
   if(e.type==='alert'&&e.voice==='defiendan')continue
   const near=Math.hypot(f.x-e.x,f.z-e.z)<f.d*.72
   if(e.type==='alert'||(e.type==='complete'&&!e.team)){
    if(e.team<0||elapsed-shouted>2)notify(e.text)
    tone(e.type==='alert'?210:920,.4)
    if(e.team<0)continue
    if(e.type==='alert')mixer?.say(e.voice||'enemy',4)
    else if(e.voice==='tech')dispatch('research',1)
    else if(!e.voice&&byId(e.fromId)?.type==='siren')notify(dispatch('online',2))
    else if(!e.voice&&e.text.endsWith(' · Listo'))dispatch('complete',1)
    else mixer?.say(e.voice||'done',1)
   }

   if(e.type==='destroy'||(near&&e.type!=='alert')){
    v.effect(e,elapsed)
   }else if(e.type==='blast')v.impact(e)
  }
  // Procesar al final para que otro aviso del mismo paso no tape la emergencia.
  for(const e of events)if(e.type==='alert'&&e.voice==='defiendan'&&e.building!=='hq')reportDefense(e)
  if(!modal&&g.winner===null)reportCapital(events)
  answerDefense(events)
  if(elapsed>=reprisalAt){reprisalAt=Infinity;notify('Los rivales preparan una represalia conjunta');tone(230,.5)}
  if(g.winner!==null)finish(events)
  if(elapsed>=uiAt){hud();uiAt=elapsed+.13}
 }
}
// Al caer la última capital el combate se detiene, pero la explosión se ve completa antes del cartel.
const finaleTime=5.6,booms=[]
let finale=null
function finish(events){
 if(!finale){
  emergency.update('',null,null)
  if(g.mission&&g.winner===0&&!log.finish(mapId,g.time))campaignWarning='<p>No se pudo guardar el progreso de campaña.</p>'
  keys.clear();forget();hud()
  const fallen=events.filter(e=>e.type==='destroy'&&e.kind==='hq'&&(g.winner===0||e.team===0)).pop()
  finale={at:elapsed+(fallen?finaleTime:0),fallen}
  build=null;aim=false;nuke=false;war=false;cancelDrag();select([])
  // Nadie marcha en el lugar mientras termina la escena.
  for(const e of g.entities)if(e.path)e.path=[]
 }
 if(elapsed<finale.at)return
 popup('end');tone(g.winner===0?740:145,1);mixer?.say(g.winner===0?'win':'loss',5)
}
// Lleva la cámara a la capital si quedó lejos de lo que se estaba mirando.
function watch(dt){
 const e=finale?.fallen
 if(!e||elapsed>finale.at-finaleTime+1.8||Math.hypot(e.x-f.x,e.z-f.z)<f.d*.18)return
 const k=1-Math.exp(-dt*3.4)
 f.x+=(e.x-f.x)*k;f.z+=(e.z-f.z)*k
}
let photo=false
// Marca el blanco ordenado y nombra lo que hay bajo el puntero antes de atacar.
const aimTag=$('#aim'),hoverTag=$('#hover')
let hoverAt=0
function tags(){
 const building=mode==='play'&&selected.length===1&&byId(selected[0])
 const rally=building?.team===0&&building.rally
 flag.hidden=!rally
 if(rally){
  const p=v.project(rally)
  flag.style.transform='translate('+p.x+'px,'+p.y+'px)'
 }
 if(mode==='play'){defense.mark(rally);emergency.mark()}
 const hack=team.spy?.hack
 if(mode==='play'&&hack){
  const ctx=mini.getContext('2d')
  ctx.save()
  ctx.setTransform(mini.width/size,0,0,mini.height/size,0,0)
  ctx.strokeStyle='#ffdc62'
  ctx.lineWidth=size/110
  for(const id of hack.ids){
   const u=byId(id),goal=u&&byId(u.target)
   if(!goal||g.concealed(u))continue
   ctx.beginPath()
   ctx.arc(u.x,u.z,size/40,0,2*Math.PI)
   ctx.stroke()
   ctx.setLineDash([size/50,size/45])
   ctx.lineDashOffset=-g.time*5
   ctx.beginPath()
   ctx.moveTo(u.x,u.z)
   ctx.lineTo(goal.x,goal.z)
   ctx.stroke()
   ctx.setLineDash([])
  }
  ctx.restore()
 }
 if(g.mission?.id==='cordillera'){
  const ctx=mini.getContext('2d')
  ctx.save()
  ctx.setTransform(mini.width/size,0,0,mini.height/size,0,0)
  ctx.strokeStyle='#fff384';ctx.lineWidth=1.7
  ctx.beginPath();ctx.arc(pass.x,pass.z,pass.r,0,Math.PI*2);ctx.stroke()
  ctx.restore()
 }
 const foe=byId(marked),busy=foe&&g.entities.some(u=>u.team===0&&u.task==='attack'&&u.target===foe.id)
 if(!busy)marked=foe&&foe.hp>0?marked:null
 const lost=busy&&g.concealed(foe)
 aimTag.hidden=!busy||lost||photo
 if(busy&&!lost){
  const p=v.project(foe,1)
  aimTag.style.transform='translate('+p.x+'px,'+p.y+'px)'
  const text=defs[foe.type].name+' '+Math.ceil(foe.hp/foe.maxHp*100)+' %'
  if(aimTag.dataset.text!==text)aimTag.dataset.text=text
 }
 if(mode!=='play'||document.body.classList.contains('touch')||drag||build||nuke||pending||modal){hoverTag.hidden=true;return}
 if(elapsed-hoverAt<.12&&elapsed>=hoverAt)return
 hoverAt=elapsed
 const engineer=selected.some(id=>{const e=byId(id);return e?.type==='engineer'&&e.team===0})
 const armed=fighters().length>0
 const over=canvas.matches(':hover')&&(armed||engineer)?strikePick(mouse.x,mouse.y):null
 const disarm=engineer&&over?.type==='mine'&&over.team>0&&!hidden(over)&&!g.hot(over)
 hoverTag.hidden=!(disarm||armed&&hostile(over))
 canvas.style.cursor=hoverTag.hidden?'':disarm?'pointer':'crosshair'
 if(!hoverTag.hidden){
  hoverTag.textContent=disarm?'Desactivar mina · 3 s':'Atacar: '+label(over)
  hoverTag.style.transform='translate('+(mouse.x+16)+'px,'+(mouse.y+16)+'px)'
 }
}
const draw=()=>{
 paint()
 if(mode==='play'&&g.winner===null&&g.time>=nextSave){capture();keep()}
 tags()
}
const paint=()=>v.draw(elapsed,mode==='intro',photo?[]:touch?.ids??drag?.preview??selected,build,mouse,photo)
let last=performance.now()
let shown=false
function frame(now){
 const dt=clamp((now-last)/1000,0,.2);last=now
 if(!modal&&!document.hidden)v.pace(dt)
 if(!modal){tick(dt);draw()}
 if(!shown){shown=true;loaded()}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
try{
 const mission=sessionStorage.getItem(missionKey)
 sessionStorage.removeItem(missionKey)
 if(mission===mapId)launchMission(mapId)
 const id=!mission&&sessionStorage.getItem(restoreKey)
 if(id){
  sessionStorage.removeItem(restoreKey)
  loadSlot(id)
 }
}catch{if(storage&&mode==='intro')notify('No se pudo restaurar la copia. Abrí Partidas.')}
window.advanceTime=ms=>{
 for(let i=0;i<ms;i+=50)tick(Math.min(50,ms-i)/1000)
 hud();draw();last=performance.now()
}
window.render_game_to_text=()=>JSON.stringify({
 mission:g.mission,objectives:objectives(g),city:urbanStage(g),
 tactical,pending,formation,alerts:defense.log,danger,
 ending:!!finale,rounds:v.rounds,defenseRange:v.rangeRadius,sharpness:v.sharpness,bodies:v.bodies,shells:v.shells,bomblets:v.bomblets,cruisers:v.cruisers,
 wrecks:v.fires.map(({id,x,z,kind,start,lit})=>({id,x,z,kind,lit:lit-start,age:elapsed-start})),
 mode:modal||mode,level:g.level,audio:mixer?.state(),profile:v.profile,seconds:g.time,hour:g.hour,weather:g.weather,winner:g.winner,lossReason:g.lossReason,selected,build,nuke,missiles:g.missiles,zones:g.zones,clouds:g.clouds,concealed:g.entities.filter(g.concealed).map(e=>e.id),mushrooms:v.mushrooms,war,batch,aim,marked,touchMode:document.body.classList.contains('touch'),camera:f,teams:g.teams,
 map:{id:mapId,size,crossings,viaZ:f.viaZ??null},
 coordinates:`x este, z sur, 0..${size}. Río por x≈${size/2}, puentes en z ${crossings.join()}. screen en píxeles.`,
 entities:g.entities.map(({id,type,team,x,z,hp,maxHp,sounding,task,target,rally,formation,dest,disarmProgress,via,setup,dug,nextSurvey,foundBy,queue,progress,amount,cargo,armed,seen,fall,rockets,xp,kills})=>({armed,seen,fall,rockets,id,type,team,x,z,hp,maxHp,sounding,task,target,rally,formation,dest,disarmProgress,via,setup,dug,nextSurvey,foundBy,queue,progress,amount,cargo:cargo?.map(s=>s.id),xp,kills,rank:ranks[rankOf(g.byId(id))]?.name,damage:defs[type].hit?attackPower(type,g.teams[team],g.byId(id)):undefined,screen:v.project({id,x,z},.6)}))
},(_,v)=>typeof v==='number'?Math.round(v*100)/100:v)
