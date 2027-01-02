import {planRaid} from './ofensiva.js'
import {createStats} from './estadisticas.js'
import {negotiate,restorePact} from './diplomacia.js'
import {createEspionage} from './espionaje.js'
import {missions,checkMission,restoreMission} from './campana.js'
// A* con vecindad de ocho celdas. No permite atajos entre dos obstáculos.
// La cola admite prioridades repetidas para que relajar una arista no
// requiera buscar entradas previas en el montículo.
function push(heap, item) {
  let i = heap.length
  while (i > 0) {
    const p = (i - 1) >> 1
    if (heap[p][0] <= item[0]) break
    heap[i] = heap[p]
    i = p
  }
  heap[i] = item
}
function pop(heap) {
  const head = heap[0], last = heap.pop()
  if (heap.length) {
    let i = 0
    while (2 * i + 1 < heap.length) {
      let k = i * 2 + 1
      if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++
      if (heap[k][0] >= last[0]) break
      heap[i] = heap[k]
      i = k
    }
    heap[i] = last
  }
  return head[1]
}
import {blocked, river, bridge, size, crossings, bases, cordillera, delta, pampa, pampaDeposits, mapName, water, halfWidth, shore} from './world.js'
const buildings = ['nuclear','barracks','solar','wind','hydro','factory','lab','silo']
// Oficios a pie. Cada uno tiene tareas exclusivas.
export const crew = ['worker','architect','engineer']
export const infantry = ['soldier','gunner','cluster']
// burst es la cantidad de disparos por ráfaga y gap su separación en segundos.
// hit es el daño de la ráfaga completa: el daño sostenido no depende de burst.
const design = (name, metal, crystal, time, radius, hp, power, desc, extra={}) =>
  ({name,metal,crystal,time,radius,hp,power,desc,...extra})

export const defs = {
  siren:design('Torre de alarma',60,5,6,1.25,220,0,'Activa la sirena y la baliza roja cuando el enemigo daña tu centro cívico. Si la derriban, un ingeniero puede reconstruirla. Una por ciudad.'),
  hq:design('Centro cívico',0,0,18,4,1500,20,'Forma personal y tropas. Protegelo. Si cae, perdés la partida.',{options:['worker','architect','engineer','geologist','soldier','gunner','cluster'],range:12.5,hit:15,delay:1.2,burst:3,gap:.15}),
  geologist:design('Geólogo',90,0,10,.55,75,0,'Busca minas nuevas sin parar: excava 12 s y descubre metal o cristal para tus mineros. Con 6 activas, estudia una y ahí se extrae un 25 % más rápido.',{unit:true,speed:3.4,digTime:12}),
  barracks:design('Complejo militar',140,20,12,2,420,-3,'Forma soldados y artilleros un 50 % más rápido que el centro cívico, y sigue formándolos si el centro cae. Podés tener varios.',{options:['soldier','gunner','cluster']}),
  factory:design('Fábrica',180,30,14,3,660,-18,'Taller de vehículos terrestres y aéreos. Necesita un ingeniero para armarlos.',{options:['tank','drone','heli','tomahawk']}),
  lab:design('Laboratorio',145,55,12,2.5,460,-16,'Investiga mejoras permanentes para toda tu ciudad.'),
  tower:design('Torre antiaérea',125,25,9,2,550,-9,'Protege un radio de 13. Solo les tira a aviones, helicópteros, drones y paracaidistas que estén a su alcance, con un 75 % más de daño mientras vuelan. No frena tropas ni blindados: para eso está la torreta.',{flak:true,range:13,hit:27,delay:1.25,burst:2,gap:.2}),
  turret:design('Torreta automática',75,10,6,1.45,310,-5,'Defensa cercana contra tropas, blindados y aeronaves. Alcanza 8 y dispara ráfagas de tres tiros. Necesita electricidad.',{range:8,hit:12,delay:.7,burst:3,gap:.09}),
  mine:design('Mina antitanque',40,10,3,.6,40,0,'Queda enterrada y detona solo bajo el peso de un blindado enemigo. No frena el paso. Hasta 12 por ciudad.'),
  solar:design('Parque solar',65,0,6,2,240,34,'Genera hasta 34 MW durante el día. Las nubes reducen su aporte.'),
  wind:design('Parque eólico',90,10,8,2,285,24,'Entrega entre 14 y 24 MW, y hasta 35 con temporal.'),
  hydro:design('Hidroeléctrica',180,40,14,2,520,65,delta?'Genera 65 MW constantes. Ubicala en tierra junto a la costa.':'Genera 65 MW constantes. Ubicala junto al río, a 6–10 del eje.'),
  nuclear:design('Central nuclear',290,125,21,2,700,155,'Aporta 155 MW en forma continua. Si la destruyen, contamina los alrededores durante 90 s: alejala de la ciudad.',{requires:'grid'}),
  silo:design('Silo',350,200,24,2.4,620,-10,'Arma y lanza un misil balístico a cualquier punto del mapa. Uno por ciudad.',{requires:'ballistic',plant:true,options:['missile']}),
  missile:design('Misil balístico',400,300,90,0,1,-60,'Inflige hasta 1200 de daño, que disminuye hacia el borde del radio de 9. Deja radiación por 2 minutos. No remata capitales. También daña a tus tropas y los rivales responden.',{plant:true,ammo:true}),
  worker:design('Minero',55,0,6,.8,75,0,'Extrae metal y cristal. En terreno libre excava 12 s, descubre un yacimiento y lo explota. Libre, busca trabajo solo.',{unit:true,speed:4.2,digTime:12}),
  architect:design('Arquitecto',70,0,8,.55,80,0,'Levanta edificios y repara estructuras a martillazos. Libre, busca solo qué arreglar.',{unit:true,speed:3.4,options:buildings}),
  engineer:design('Ingeniero',80,0,9,.55,80,0,'Construye defensas y desactiva minas descubiertas en 3 s. Arma y repara vehículos. Libre, atiende los pedidos.',{unit:true,speed:3.4,options:['tower','turret','mine','siren']}),
  soldier:design('Soldado',45,0,5,.55,90,0,'Infantería con minigun M134. Barata y rápida de formar.',{unit:true,speed:3,range:5.5,hit:8,delay:.9,burst:6,gap:.05}),
  gunner:design('Artillero',75,10,8,.55,80,0,'Apoya su mortero y dispara en arco: daña toda la zona, un 40 % más a edificios. Tarda en desplegar y no alcanza aeronaves ni enemigos pegados.',{unit:true,speed:2.7,range:12,hit:34,delay:3,setup:1.5,splash:2.3,near:3}),
  cluster:design('Artillero de racimo',110,35,12,.55,80,0,'Uniforme arena y sombrero. Su proyectil se abre en el aire y reparte 8 bombas en una zona amplia: ideal contra grupos. Rinde menos contra edificios y no alcanza aeronaves ni enemigos pegados.',{unit:true,cluster:true,speed:2.6,range:11,hit:288,delay:5,setup:1.5,splash:1.8,near:4.5,requires:'weapons'}),
  para:design('Paracaidista',45,10,0,.55,80,0,'Tropa rival que salta sobre tu ciudad y ataca edificios con RPG. En el aire es un blanco fácil.',{unit:true,raid:true,rocket:true,speed:2.9,range:7,hit:26,delay:3}),
  plane:design('Avión de transporte',0,0,0,1.4,420,0,'Lleva paracaidistas rivales. Si cae antes de llegar, no salta nadie más.',{unit:true,air:true,raid:true,speed:9}),
  boat:design('Lancha de desembarco',90,10,0,1.2,240,0,'Transporta 4 soldados o artilleros. Acercala a la costa para embarcar y desembarcar.',{unit:true,naval:true,speed:7.5,capacity:4}),
  bridge:design('Puente',0,0,0,1.75,240,0,'Atacalo para cortar el paso. Al caer se pierde toda unidad terrestre que esté cruzando.'),
  tank:design('Blindado',105,10,10,.8,260,-4,'Resistente. Bonificación contra edificios. Lanza una cortina de humo cada 45 s (C).',{unit:true,speed:3.45,range:8,hit:24,delay:1.6}),
  tomahawk:design('Lanzador Tomahawk',320,180,28,1.05,340,-10,'Blindado pesado con misiles guiados de alcance 18. Golpea fuerte a edificios y tropas en zona y derriba aeronaves. Es la unidad más cara: lenta, tarda en recargar e indefensa a menos de 4.',{unit:true,cruise:true,speed:2.5,range:18,hit:120,delay:7,setup:1.2,splash:2.6,near:4,requires:'advanced'}),
  heli:design('Helicóptero',145,55,13,.8,175,-7,'Unidad aérea rápida de largo alcance.',{unit:true,air:true,speed:6,range:10,hit:19,delay:1,burst:4,gap:.1,requires:'flight'}),
  drone:design('Dron',65,25,7,.8,92,-3,'Cruza obstáculos y responde con rapidez.',{unit:true,air:true,speed:7,range:6.5,hit:8,delay:.6,burst:2,gap:.1,requires:'auto'}),
  metal:design('Metal',0,0,0,1.6,1,0,'Asigná obreros para extraer metal.'),
  crystal:design('Cristal',0,0,0,1.6,1,0,'Asigná obreros para extraer cristal.')
}
export const techs = {
  grid:{name:'Red inteligente',metal:95,crystal:55,time:17,gives:'+25 % de energía · Central nuclear',desc:'Aumenta la generación un 25 % y habilita la central nuclear.'},
  auto:{name:'Automatización',metal:115,crystal:60,time:18,gives:'+60 % de extracción · Drones y hackeo',desc:'Aumenta la extracción un 60 %. Habilita los drones y los hackeos.'},
  flight:{name:'Aeronáutica',metal:160,crystal:95,time:22,requires:'auto',gives:'Helicópteros y satélite',desc:'Habilita los helicópteros y la observación satelital.'},
  shield:{name:'Materiales avanzados',metal:190,crystal:110,time:26,requires:'grid',gives:'+35 % de vida a los vehículos',desc:'Aumenta la salud de los vehículos un 35 %, incluidos los que ya tenés.'},
  weapons:{name:'Armamento I',metal:125,crystal:55,time:18,gives:'+20 % de daño · Artillero de racimo',desc:'Aumenta un 20 % el daño de los soldados, vehículos y torres. Habilita el artillero de racimo.'},
  advanced:{name:'Armamento II',metal:220,crystal:125,time:28,requires:'weapons',gives:'+40 % de daño en total · Tomahawk',desc:'Eleva al 40 % la bonificación total de daño de los soldados, vehículos y torres. Habilita el lanzador Tomahawk.'},
  ballistic:{name:'Programa balístico',metal:260,crystal:160,time:32,requires:'advanced',plant:true,gives:'Silo y misil balístico',desc:'Habilita el silo y su misil. Necesita una central nuclear terminada.'}
}
// Misil: segundos de vuelo, radio y daño del impacto. La capital pierde como máximo la
// fracción capital de su vida y nunca cae por el misil.
export const strikeRules={flight:12,radius:9,damage:1200,capital:.5}
// Mina: distancia a la que un blindado la pisa, daño, radio que alcanza a otros blindados
// (con la mitad del daño), tope por ciudad y distancia a la que se descubre una rival.
export const mineRules={trigger:1.3,damage:170,splash:2.2,limit:12,sight:6,disarm:3}
// Las minas rivales no se ven hasta que las descubre una unidad que no sea un blindado.
export const hidden=e=>e.type==='mine'&&e.team>0&&!e.seen
// Radiación: radio y duración tras un misil o tras perder una central. dose es la
// fracción de vida máxima que pierde por segundo cualquier unidad, de cualquier equipo.
// drift: distancia por segundo que la arrastra un viento de intensidad 1.
export const fallout={strike:{radius:11,time:120},leak:{radius:9,time:90},dose:.03,drift:.18}
// Descontaminar: segundos de radiación que quita cada ingeniero por segundo, además del que
// pasa solo, parte de la dosis que recibe con el traje y vida a la que avisa que no aguanta.
export const cleanup={rate:2,suit:.5,alarm:.3}
// Paracaidistas: segundos de caída, cohetes que lleva cada uno, daño a edificios y a unidades,
// y ventaja antiaérea de la torre. Buscan caer donde ninguna defensa los alcance. Sin cohetes
// se repliegan: un salto que nadie enfrenta duele, pero no decide la partida.
export const airborne={fall:6,rockets:8,siege:1.4,soft:.5,flak:1.75,drift:.32}
// Está en el aire: una aeronave o un paracaidista que todavía no tocó tierra.
export const aloft=e=>!!defs[e.type].air||e.fall>0
// Fuerza de cada explosión, para que la vista haga volar a los caídos. Los disparos no tienen.
export const blasts={mortar:.7,bomblet:.45,tomahawk:1,rocket:.6,mine:1,missile:1.6}
// Cortina de humo del blindado. radius y time: tamaño y duración. grow: segundos hasta cubrir.
// charge: recarga. near: distancia a la que se ve igual. sight: hasta dónde mira una tropa.
// ember: radio y duración del humo de un vehículo quemado, que solo estorba la puntería.
export const smokeRules={radius:4.2,time:12,grow:1,fade:1.5,charge:45,near:3,ahead:2.4,sight:16,ember:{radius:1.3,time:8}}
// Radio que tapa en este momento: crece al salir y se achica al disiparse.
export const cover=(c,time)=>c.r*Math.max(0,Math.min(1,(time-c.start)/smokeRules.grow,(c.until-time)/smokeRules.fade))
// Neblina: un día sí y uno no, desde el segundo. hours: empieza, cerrada, aclara y termina.
// Con la neblina cerrada, reach y radar son la parte del alcance que conservan las armas y las
// que tienen radar (antiaérea y centro cívico), guard la que conserva la vigilancia rival y sight la distancia a la que aparece
// una tropa rival para Austral.
export const fogRules={hours:[7,8.5,13,14.5],reach:.67,radar:.85,guard:.67,sight:13}
export const reach=(type,fog)=>defs[type].range*(1-(1-(defs[type].flak||type==='hq'?fogRules.radar:fogRules.reach))*(fog||0))
// Un rival tarda powerDelay segundos en poder reponer una fuente destruida.
export const sourceDamage=3,darkDamage=3,powerDelay=90
export const hasCapital=entities=>entities.some(e=>e.team===0&&e.type==='hq'&&e.hp>0&&e.progress===1)
export const capitalUnderAttack=(e,time)=>e?.type==='hq'&&e.hp>0&&e.progress===1&&time-(e.enemyHitAt??-Infinity)<6
export const isSource=type=>type!=='hq'&&defs[type].power>0
// Los tiros directos no usan probabilidad de acierto. La experiencia aumenta
// el daño de la ráfaga completa, sin alterar dispersión ni tiempos de recarga.
export const ranks=[
  {name:'Recluta',xp:0,damage:0,armor:0},
  {name:'Veterano',xp:100,damage:5,armor:0},
  {name:'Especialista',xp:250,damage:5,armor:10},
  {name:'Élite',xp:500,damage:15,armor:10}
]
export function rankOf(e){
  const d=defs[e?.type]
  if(!d?.unit||!d.hit)return -1
  for(let i=ranks.length-1;i>0;i--)if(e.xp>=ranks[i].xp)return i
  return 0
}
const resistance=e=>1-(ranks[rankOf(e)]?.armor||0)/100
export function attackPower(type,team,e) {
  const hit=defs[type].hit||0
  if(type==='hq'||!team) return hit
  const base=hit*(team.tech.includes('advanced')?1.4:team.tech.includes('weapons')?1.2:1)
  return e?base*(1+(ranks[rankOf(e)]?.damage||0)/100):base
}
// Vehículos pesados de tierra: activan las minas y no pueden descubrirlas.
export const armor=type=>type==='tank'||type==='tomahawk'
// Tiro en arco que solo sirve contra blancos en tierra. El Tomahawk también persigue aeronaves.
const lobbed=d=>d.splash&&!d.cruise
// Ventaja del Tomahawk según el blanco y velocidad de crucero.
export const cruiseRules={siege:1.25,air:1.5,speed:14}
// Racimo: bombas por proyectil, radio en que se reparten, altura y segundos de caída desde la
// apertura, separación entre estallidos y parte del daño que hacen a edificios.
export const clusterRules={bombs:8,spread:4.2,height:3.6,fall:.45,gap:.05,siege:.3}
const vehicle=type=>defs[type].unit&&type!=='para'&&!crew.includes(type)&&!infantry.includes(type)
const defense=type=>type==='tower'||type==='turret'||type==='mine'||type==='siren'
// Clima. El cielo despejado conserva los valores de referencia de la red eléctrica.
export const skies={
  despejado:{cloud:0,rain:0,wind:.35,next:['nublado','viento']},
  nublado:{cloud:.6,rain:0,wind:.5,next:['lluvia','lluvia','viento','despejado']},
  viento:{cloud:.25,rain:0,wind:1,next:['nublado','despejado','lluvia']},
  lluvia:{cloud:.85,rain:.55,wind:.55,next:['tormenta','tormenta','tormenta','nublado']},
  tormenta:{cloud:1,rain:1,wind:.95,next:['lluvia','nublado']}
}
// Unidades que puede tener cada ciudad. No depende de los edificios.
export const maxUnits=64
const skyTime=55,skyBlend=12
// Un martillazo cada hammerTime segundos devuelve hammerHeal puntos de vida.
// Nadie repara bajo fuego: hay que esperar calmTime segundos sin impactos.
export const hammerTime=.8,hammerHeal=9,calmTime=15
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const radius = e => defs[e.type].radius
const within = (x,z,r=1) => x >= r && z >= r && x <= size-r && z <= size-r
const N = size+1, count = N*N
const code = (x,z) => Math.round(z)*N + Math.round(x)
const decode = k => ({x:k%N,z:Math.floor(k/N)})
// El objetivo es todo el tablero, no sólo el centro del río. Los disparos desde
// la costa alcanzan el extremo más próximo sin obligar a pisar el puente.
function aimPoint(e,v){
  if(v.type!=='bridge')return v
  const r=halfWidth(v.z)-1
  return {x:Math.max(v.x-r,Math.min(v.x+r,e.x)),z:v.z}
}
function route(grid, from, to, air) {
  if (air) return [to]
  const start = code(from.x,from.z)
  const cost = new Float32Array(count).fill(Infinity)
  const prev = new Int32Array(count)
  const done = new Uint8Array(count)
  const heap = [[0,start]]
  cost[start]=0
  let best=start, nearest=Infinity
  while(heap.length) {
    const k = pop(heap)
    if (done[k]) continue
    done[k]=1
    const {x,z}=decode(k)
    const d=dist({x,z},to)
    if(d<nearest){nearest=d; best=k}
    if(d<.75) break
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
      const next = k+dz*N+dx
      // Solo las diagonales miran sus esquinas: así quien quedó sobre un borde puede salir.
      if(done[next] || grid[next] || dx && dz && (grid[k+dx] || grid[k+dz*N])) continue
      const c=cost[k]+(dx && dz ? Math.SQRT2 : 1)
      if(c>=cost[next]) continue
      cost[next]=c
      prev[next]=k
      push(heap,[c+Math.hypot(to.x-x-dx,to.z-z-dz),next])
    }
  }
  const path=[]
  for(let k=best;k!==start;k=prev[k]) path.push(decode(k))
  // Ya en la casilla final, pero corrido: ir al centro evita quedar a un paso del trabajo.
  if(best===start && !grid[start]) path.push(decode(start))
  return path.reverse()
}
function nearestOpen(grid, point) {
  const cx=Math.round(point.x),cz=Math.round(point.z)
  for(let r=0;r<N;r++) {
    let best=null, min=Infinity
    for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r) continue
      const x=cx+i,z=cz+j
      if(!within(x,z)||grid[code(x,z)]) continue
      const d=dist({x,z},point)
      if(d<min){min=d;best={x,z}}
    }
    if(best) return best
  }
  return point
}
// La dificultad solo cambia el ritmo y el tamaño de los ataques rivales. Costos, daño,
// vida y extracción son iguales para todos. first corre la primera oleada y every separa
// las siguientes, en segundos. army = [inicial, segundos por unidad extra, tope] y
// group = [segundos por unidad extra, tope, inicial] de cada oleada. counter: aprovechan tus derrotas.
// mines: [a la vez, en toda la partida] que entierra cada rival, si ve cinco o más blindados
// tuyos. Sin el segundo límite las repone sin fin y un asalto normal queda trabado.
// drops: [primer salto, segundos entre saltos, paracaidistas por avión] de cada rival.
// launchers: Tomahawk que mantiene a la vez cada rival con Armamento II.
// regroup: segundos hasta volver a atacar tras un repliegue, si es antes de lo previsto.
export const levels={
  tranquila:{name:'Tranquila',first:90,every:200,army:[4,170,7],group:[220,4,2],mortars:[480,240,1],launchers:0,mines:null,drops:[480,360,2],hijack:600,counter:false},
  normal:{name:'Normal',first:0,every:145,army:[5,110,10],group:[140,7,2],mortars:[330,240,2],launchers:1,mines:[3,4],drops:[330,300,3],hijack:360,counter:true},
  dificil:{name:'Difícil',first:-25,every:110,army:[6,80,14],group:[95,10,3],mortars:[230,150,3],launchers:2,mines:[6,8],drops:[270,230,4],hijack:240,counter:true,regroup:50}
}
// La personalidad cambia decisiones y tiempos de salida, nunca costos ni atributos.
export const personalities={
  expansionista:{name:'Expansionista',first:10,pace:1.03,retreat:.55,
    tech:['auto','grid','flight','weapons','shield','advanced'],
    style:'Amplía la minería y busca nuevas reservas con geólogos.'},
  militarista:{name:'Militarista',first:-16,pace:.86,retreat:.38,
    tech:['weapons','auto','advanced','grid','flight','shield'],
    style:'Ataca temprano, mejora las armas y sostiene la ofensiva.'},
  tecnologica:{name:'Tecnológica',first:15,pace:1,retreat:.55,
    tech:['auto','flight','grid','weapons','advanced','shield'],
    style:'Prioriza la aviación, el reconocimiento y los ataques a la red eléctrica.'},
  defensiva:{name:'Defensiva',first:30,pace:1.14,retreat:.68,
    tech:['grid','shield','auto','weapons','flight','advanced'],
    style:'Fortifica su base, conserva una reserva y contraataca tras resistir.'},
  oportunista:{name:'Oportunista',first:5,pace:1,retreat:.6,
    tech:['auto','weapons','flight','advanced','grid','shield'],
    style:'Aprovecha combates ajenos y pérdidas recientes para atacar puntos débiles.'}
}
// Cambiar este número al modificar las reglas de forma incompatible con partidas guardadas.
const saveVersion=1
export function createGame(seed=0) {
  let sky='despejado',before='despejado',skyAt=0,boltAt=0,noise=(seed*7919+12345)>>>0
  const random=()=>(noise=(Math.imul(noise,1664525)+1013904223)>>>0)/4294967296
  let counter=1, revision=0, nextAI=3, alertTime=-15
  const terrain = new Uint8Array(count)
  for(let z=0;z<N;z++) for(let x=0;x<N;x++) terrain[code(x,z)]=!within(x,z)||blocked(x,z)
  const grid = terrain.slice()
  const channels=delta?new Uint8Array(count):null,shoreline=[]
  if(delta)for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    const d=shore(x,z)
    channels[code(x,z)]=!within(x,z)||d>-.75
    if(!channels[code(x,z)]&&d>=-1.8&&!bridge(z))shoreline.push({x,z})
  }
  const openBridges=new Set(crossings)
  const mapFor=u=>u.type==='boat'?channels:grid
  const entities=[], events=[], shells=[], missiles=[], zones=[], clouds=[], byId=new Map()
  const teams=bases.map((b,i)=>({
    metal:365,crystal:125,power:0,demand:0,pop:0,cap:maxUnits,tech:[],alive:true,
    wave:(i===1?115:185)-(cordillera?10:0), nextBuild:15+i*9, reserved:0
  }))
  // Las órdenes de interfaz solo operan sobre el equipo local. Los rivales
  // llaman las mismas reglas de costo, proximidad y tiempo desde manage().
  const local=action=>(id,...args)=>byId.get(id)?.team===0?action(id,...args):'Seleccioná una entidad propia'
  const g={level:'normal',setLevel,entities,teams,events,shells,missiles,zones,clouds,time:0,hour:9,day:1,winner:null,lossReason:'',step,order,hot:p=>hot(p),blow,buyBoat,save,load,smoke,concealed,
    byId:id=>byId.get(id),diplomacy,
    get stats(){return history.data},report:()=>history.report(),
    mission:null,startMission(){
      if(!missions[mapName]||g.time>0||g.mission||!setPersonalities(...missions[mapName].rivals))return false
      g.mission={id:mapName,held:0}
      history.note(0,'Misión · '+missions[mapName].name)
      return true
    },
    weather:{kind:'despejado',cloud:0,rain:0,wind:.35,hail:0,fog:0,misty:false,phase:Math.abs(Math.round(seed))%2},
    build:local(build),buildNear:type=>buildNear(0,type),canBuild:local(canBuild),train:local(train),research:local(research),unload:local(unload),launch:local(strikeAt),
    setPersonalities,tactic,rally:local(rally),needs:(key,id)=>needs(0,key,id),recruit:(key,n,id)=>recruit(0,key,n,id)}
  // La tregua vincula a Austral con una ciudad. Los otros frentes siguen activos.
  const atPeace=(a,b)=>a===0?b>0&&teams[b]?.truceUntil>g.time:b===0&&a>0&&teams[a]?.truceUntil>g.time
  function diplomacy(i,action){
    const error=negotiate(g,i,action)
    if(error)return error
    if(action==='trade'){
      history.note(0,'Intercambio de metal por cristal con '+(i===1?'Carmín':'Índigo'))
      return
    }
    history.note(0,'Tregua con '+(i===1?'Carmín':'Índigo'))
    operations.onTruce(i)
    const city=teams[i]
    city.raid=null
    city.wave=Math.max(city.wave,city.truceUntil)
    for(const e of entities){
      if(e.team!==i&&e.team!==0)continue
      if(e.team===i){
        if(e.type==='plane')e.way=[]
        if(e.type==='para')e.rockets=0
        if(e.id===city.scoutId&&e.task==='move')assign(e)
      }
      if(e.burst&&atPeace(e.team,byId.get(e.burst.target)?.team))e.burst=null
      if(e.target&&atPeace(e.team,byId.get(e.target)?.team))assign(e)
    }
    city.scoutId=null
  }
  function setPersonalities(red,blue){
    const ids=[red,blue]
    if(g.time>0||ids.some(id=>typeof id!=='string'||!Object.hasOwn(personalities,id)))return false
    ids.forEach((id,n)=>{
      const t=teams[n+1]
      t.wave+=personalities[id].first-(personalities[t.personality]?.first||0)
      t.personality=id
    })
    return true
  }
  // Rumbo inicial según la semilla, sin gastar el azar que decide el cielo.
  g.weather.turn=noise%628/100
  g.weather.heading=g.weather.turn
  // Desplazamiento de la radiación en esos segundos si el viento sigue como está.
  function blow(seconds) {
    const {wind,heading}=g.weather,k=fallout.drift*wind*seconds
    return {x:k*Math.cos(heading),z:k*Math.sin(heading)}
  }
  // Se elige antes de empezar. Con la partida en marcha ya no se puede cambiar.
  function setLevel(id) {
    if(g.time>0||!Object.hasOwn(levels,id)) return false
    for(const t of teams) t.wave+=levels[id].first-levels[g.level].first
    g.level=id
    return true
  }
  function emit(type,e,extra={}) {
    if(type==='blackout')history.note(e.team,'Apagón')
    if(type==='launch')history.note(e.team,'Lanzamiento de misil balístico')
    if(type==='airdrop')history.note(e.team,'Inicio de operación aerotransportada')
    if(type==='retreat')history.note(e.team,'Repliegue de tropas')
    if(type==='counter')history.note(e.team,'Preparación de contraataque')
    if(type==='promotion'&&extra.rank===ranks.length-1)history.note(e.team,defs[e.type].name+' alcanzó el rango Élite')
    if(type==='destroy'&&e.type==='hq')history.note(e.team,'Caída del centro cívico')
    if(type==='destroy'&&e.type==='bridge')history.note(-1,'Puente destruido')
    events.push({type,x:e.x,z:e.z,team:e.team,fromId:e.id,...extra})
    if(events.length>256) events.shift()
  }
  function refreshGrid() {
    grid.set(terrain)
    revision++
    for(const e of entities) {
      if(defs[e.type].unit||e.type==='bridge'||e.type==='mine') continue
      const r=radius(e)+.48
      for(let x=Math.ceil(e.x-r);x<=e.x+r;x++) for(let z=Math.ceil(e.z-r);z<=e.z+r;z++)
        if(within(x,z)&&dist(e,{x,z})<r) grid[code(x,z)]=1
    }
  }
  function spawn(type,team,x,z,progress=1) {
    const d=defs[type]
    if(d.unit&&history.data)history.data.totals[team].created++
    const maxHp=Math.round(d.hp*(vehicle(type)&&teams[team].tech.includes('shield')?1.35:1))
    const e={id:counter++,type,team,x,z,yaw:0,hp:maxHp*(progress||.15),maxHp,progress,
      queue:[],task:'idle',target:null,path:[],cool:0,repath:0}
    if(team===-1&&type!=='bridge') e.amount=type==='metal'?3900:2200
    if(d.capacity) e.cargo=[]
    if(type==='siren')e.sounding=false
    if(d.unit&&d.hit){e.xp=0;e.kills=0}
    entities.push(e)
    byId.set(e.id,e)
    return e
  }
  function updateWeather() {
    if(g.time>=skyAt+skyTime) {
      const {next}=skies[sky]
      before=sky
      sky=next[Math.floor(random()*next.length)]
      skyAt+=skyTime
    }
    const u=Math.min(1,(g.time-skyAt)/skyBlend),k=u*u*(3-2*u),w=g.weather
    w.kind=sky
    // Gira de a poco alrededor del rumbo de la partida: 0 es el este y crece hacia el sur.
    w.heading=w.turn+.6*Math.sin(g.time/60)
    for(const p of ['cloud','rain','wind']) w[p]=skies[before][p]+(skies[sky][p]-skies[before][p])*k
    // En una de cada dos tormentas graniza un rato. Solo se ve y se oye: no daña nada.
    const since=g.time-skyAt,ramp=(from,to)=>Math.min(1,Math.max(0,(since-from)/(to-from)))
    w.hail=sky==='tormenta'&&(Math.round(skyAt/skyTime)+w.phase)%2===0?ramp(12,17)*(1-ramp(42,50)):0
    const hours=9+g.time/10,h=hours%24,[a,b,c,d]=fogRules.hours
    const ease=(from,to)=>{const v=Math.min(1,Math.max(0,(h-from)/(to-from)));return v*v*(3-2*v)}
    w.fog=hours>=24&&(Math.floor(hours/24)+w.phase)%2===1?ease(a,b)*(1-ease(c,d)):0
    if(w.misty!==w.fog>.5) {
      w.misty=!w.misty
      emit('fog',{x:size/2,z:size/2,team:-1,id:0},{on:w.misty})
    }
    if(w.rain>.8&&g.time>=boltAt) {
      if(boltAt) emit('lightning',{x:20+(size-40)*random(),z:20+(size-40)*random(),team:-1,id:0})
      boltAt=g.time+7+8*random()
    }
  }
  function updateTeams() {
    g.hour=(9+g.time/10)%24
    g.day=Math.min(1,Math.max(0,Math.sin((g.hour-6)*Math.PI/12)*2))
    teams.forEach(t=>{t.power=t.demand=t.pop=t.reserved=t.sources=0})
    for(const e of entities) {
      if(e.team>=0&&e.hp>0&&isSource(e.type)) teams[e.team].sources++
      if(e.team<0 || e.progress<1 || e.hp<=0) continue
      const d=defs[e.type], t=teams[e.team]
      // Los paracaidistas y su avión no ocupan plazas de la ciudad.
      if(d.unit&&!d.raid) t.pop+=1+(e.cargo?.length||0)
      t.reserved+=e.type==='lab'||e.type==='silo'?0:e.queue.length
      e.mw=e.type==='solar'?g.day*d.power*(1-.6*g.weather.cloud):
        e.type==='wind'?19+5*Math.sin(g.time*.12)+17*(g.weather.wind-.35):
        e.type==='silo'&&e.queue.length?defs.missile.power:d.power
      if(e.mw<0) t.demand-=e.mw
      else {
        if(t.tech.includes('grid')) e.mw*=1.25
        t.power+=e.mw
      }
    }
    teams.forEach((t,i)=>{
      // Sin ninguna fuente, ni siquiera en obra, la ciudad se apaga. Austral puede
      // reconstruir. Los rivales pierden la red en forma definitiva.
      const dark=t.alive&&(!t.sources||(i>0&&!!t.dark))
      if(dark&&!t.dark) emit('blackout',{...bases[i],team:i,id:0})
      t.dark=dark
      t.power=Math.round(t.power)
      t.rate=t.dark?0:Math.max(.2,Math.min(1,t.power/Math.max(1,t.demand)))
    })
  }
  // El centro cívico tiene generador propio: en un apagón funciona al mínimo.
  const rateOf=e=>e.type==='hq'?Math.max(.2,teams[e.team].rate):teams[e.team].rate
  // La IA y el combate usan la misma cadencia, incluso durante un apagón.
  const reloadRate=(e,d,t)=>!d.unit?rateOf(e):t.dark&&d.power<0?.5:1
  const nearest=(a,filter)=>{
    let best=null,min=Infinity
    for(const b of entities) {
      if(b.hp<=0||!filter(b)) continue
      const d=dist(a,b)
      if(d<min){best=b;min=d}
    }
    return best
  }
  const plant=team=>entities.some(e=>e.team===team&&e.type==='nuclear'&&e.progress===1&&e.hp>0)
  const mines=team=>entities.filter(e=>e.team===team&&e.type==='mine'&&e.hp>0).length
  const hot=p=>zones.some(z=>dist(z,p)<z.r)
  function check(e,d) {
    if(!e||!d||e.team<0||g.winner!==null||e.hp<=0||e.progress<1) return 'Selección no disponible'
    const t=teams[e.team]
    if(d.requires&&!t.tech.includes(d.requires)) return 'Requiere '+techs[d.requires].name
    if(d.plant&&!plant(e.team)) return 'Requiere una central nuclear terminada'
    if(t.metal<d.metal) return 'Falta metal'
    if(t.crystal<d.crystal) return 'Falta cristal'
  }
  function pay(t,d){t.metal-=d.metal;t.crystal-=d.crystal}
  function canBuild(id,type,x,z) {
    const e=byId.get(id),d=defs[type]
    if(type==='hq')return 'El centro cívico es único y no se puede reconstruir'
    if(!defs[e?.type]?.unit||!defs[e.type].options?.includes(type)) return defense(type)?'Las defensas las arma un ingeniero':'Seleccioná un arquitecto'
    const err=check(e,d)
    if(err) return err
    if(type==='silo'&&entities.some(v=>v.team===e.team&&v.type==='silo')) return 'Ya tenés un silo'
    if(type==='siren'&&entities.some(v=>v.team===e.team&&v.type==='siren'&&v.hp>0)) return 'Ya tenés una torre de alarma'
    if(type==='mine'&&mines(e.team)>=mineRules.limit) return 'Límite de '+mineRules.limit+' minas'
    return siteError(e,type,x,z)
  }
  function siteError(e,type,x,z) {
    const r=defs[type].radius
    if(!within(x,z,r+1)) return 'Fuera del mapa'
    if(bridge(z)&&Math.abs(x-river(z))<(delta?halfWidth(z)+2:7)+r) return 'Dejá libre el puente'
    if(type==='hydro'&&(delta?shore(x,z)>6:Math.abs(x-river(z))>10||Math.abs(x-river(z))<6)) return 'La hidroeléctrica debe estar en la orilla'
    if(hot({x,z})) return 'Zona radiactiva'
    if(blocked(x,z)) return 'Terreno inaccesible'
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r
      if(blocked(px,pz)||delta&&water(px,pz)) return 'Terreno inaccesible'
    }
    // La previsualización no puede usarse para barrer el mapa en busca de minas.
    if(entities.some(b=>!defs[b.type].air && !(e.team===0&&type!=='metal'&&hidden(b)) && dist({x,z},b)<r+radius(b)+.5)) return 'Lugar ocupado'
    if(entities.some(b=>b.type==='hq'&&b.team!==e.team&&dist({x,z},b)<15)) return 'Demasiado cerca de otra capital'
  }
  function build(id,type,x,z) {
    const err=canBuild(id,type,x,z)
    if(err) return err
    const w=byId.get(id)
    const b=spawn(type,w.team,x,z,0)
    refreshGrid()
    const path=plan(w,b,radius(b)+1.2)
    if(dist(path.at(-1)||w,b)>radius(b)+2) {
      entities.pop();byId.delete(b.id);refreshGrid()
      return 'No hay camino disponible'
    }
    pay(teams[w.team],defs[type])
    assign(w,'build',b)
    // Se marcan en serie: aunque antes estuviera detenido, sigue con las pendientes.
    if(type==='mine') w.hold=false
  }
  // Obra sin elegir lugar: un arquitecto disponible y el terreno libre más cercano al centro.
  function buildNear(team,type) {
    const own=kind=>entities.filter(e=>e.team===team&&e.type===kind&&e.hp>0),hq=own('hq')[0],crew=own('architect')
    if(!hq) return 'Sin centro cívico'
    if(!crew.length) return 'Formá un arquitecto en el centro cívico'
    const w=crew.find(e=>e.task==='idle')||crew.find(e=>e.task!=='build')
    if(!w) return 'El arquitecto está terminando otra obra'
    const err=check(w,defs[type])
    if(err) return err
    // Primero se busca lugar holgado, para no encajonar la ciudad.
    for(const gap of [2,0]) for(let d=radius(hq)+defs[type].radius+3;d<30;d+=1.5) for(let i=0;i<20;i++) {
      const a=2.8+i*Math.PI/10,x=Math.round(hq.x+d*Math.cos(a)),z=Math.round(hq.z+d*Math.sin(a))
      if(gap&&entities.some(b=>!defs[b.type].unit&&!(b.team&&hidden(b))&&dist({x,z},b)<defs[type].radius+radius(b)+gap)) continue
      if(!build(w.id,type,x,z)) return
    }
    return 'No hay terreno libre cerca del centro cívico'
  }
  function enqueue(id,key,tech) {
    const e=byId.get(id), d=tech?techs[key]:defs[key]
    const err=check(e,d)
    if(err) return err
    const t=teams[e.team]
    if(tech) {
      if(e.type!=='lab') return 'Seleccioná un laboratorio'
      if(t.tech.includes(key)||entities.some(b=>b.team===e.team&&b.queue.some(q=>q.key===key))) return 'Tecnología ya iniciada'
    } else {
      if(!(d.unit||d.ammo)||!defs[e.type].options?.includes(key)) return 'Producción incompatible'
      if(d.ammo&&e.armed) return 'El misil ya está listo'
      if(d.ammo&&e.queue.length) return 'Ya hay un misil en armado'
      if(d.unit&&t.pop+t.reserved>=t.cap) return 'Límite de '+maxUnits+' unidades'
    }
    if(e.queue.length>=5) return 'Cola llena'
    pay(t,d)
    e.queue.push({key,progress:0,tech})
    if(d.unit) t.reserved++
  }
  const makers=(team,key,id)=>entities.filter(e=>e.team===team&&e.hp>0&&defs[e.type].options?.includes(key)
    &&!defs[e.type].unit&&(id==null||e.id===id))
  // Todo lo que falta para pedir una unidad u obra. soft indica que el pedido entra pero queda en espera.
  function needs(team,key,id) {
    const d=defs[key]||techs[key],t=teams[team],list=[]
    const add=(id,short,text,soft=false)=>list.push({id,short,text,soft})
    const own=type=>entities.filter(e=>e.team===team&&e.type===type)
    if(d.unit) {
      const all=makers(team,key,id),ready=all.filter(e=>e.progress===1)
      const shop=defs.hq.options.includes(key)?'hq':'factory'
      if(!ready.length) add('maker',all.length?defs[shop].name+' en obra':'Sin '+defs[shop].name.toLowerCase(),
        shop==='hq'?(all.length?'Esperá a que termine el centro cívico':'Sin centro cívico'):
          all.length?'Esperá a que termine la fábrica':'Construí una fábrica con el arquitecto')
      else if(ready.every(e=>e.queue.length>=5)) add('queue','Cola llena','La cola está llena: esperá a que salga una unidad')
      if(shop==='factory'&&!own('engineer').length) add('engineer','Sin ingeniero','Formá un ingeniero en el centro cívico para armar vehículos',true)
      if(shop==='factory'&&t.dark) add('power','Sin energía','Construí una fuente de energía',true)
      if(t.pop+t.reserved>=t.cap) add('room','Límite','Llegaste al límite de '+maxUnits+' unidades')
    }
    if(key==='silo'&&own('silo').length) add('unique','Ya construido','Solo podés tener un silo')
    if(key==='mine'&&mines(team)>=mineRules.limit) add('unique','Límite','Ya enterraste '+mineRules.limit+' minas')
    if(d.ammo){
      const silo=own('silo')[0]
      if(silo?.armed) add('queue','Listo','El misil ya está listo para lanzar')
      else if(silo?.queue.length) add('queue','En armado','Ya hay un misil en armado')
    }
    if(d.plant&&!plant(team)) add('plant','Sin central','Construí una central nuclear y mantenela en pie')
    if(d.requires&&!t.tech.includes(d.requires)) {
      const steps=[]
      for(let k=d.requires;k&&!t.tech.includes(k);k=techs[k].requires) steps.unshift(techs[k].name)
      // El texto corto nombra el próximo paso, no la mejora final.
      const labs=own('lab'),ready=labs.some(e=>e.progress===1),busy=labs.find(e=>e.queue.some(q=>q.key&&steps.includes(techs[q.key]?.name)))
      add('tech',!labs.length?'Falta laboratorio':!ready?'Laboratorio en obra':busy?'Investigando '+techs[busy.queue[0].key].name:'Investigá '+steps[0],
        (ready?'Investigá ':labs.length?'Esperá el laboratorio e investigá ':'Construí un laboratorio (Z) e investigá ')+steps.join(' y después '))
    }
    if(t.metal<d.metal) add('metal','−'+Math.ceil(d.metal-t.metal)+' metal','Faltan '+Math.ceil(d.metal-t.metal)+' de metal')
    if(t.crystal<d.crystal) add('crystal','−'+Math.ceil(d.crystal-t.crystal)+' cristal','Faltan '+Math.ceil(d.crystal-t.crystal)+' de cristal')
    return list
  }
  // Pide hasta n unidades y las reparte entre los edificios con la cola más corta.
  function recruit(team,key,n=1,id) {
    let made=0
    while(made<n) {
      const e=makers(team,key,id).filter(e=>e.progress===1).sort((a,b)=>a.queue.length-b.queue.length)[0]
      if(!e||train(e.id,key)) break
      made++
    }
    return {made,needs:needs(team,key,id)}
  }
  function train(id,key){return enqueue(id,key,false)}
  function research(id,key){return enqueue(id,key,true)}
  const rallyMaker=e=>e.team===0&&e.hp>0&&e.progress===1&&['hq','barracks','factory'].includes(e.type)
  const exitPoint=e=>vacant({x:e.x,z:e.z+radius(e)+1.5})
  function rallyPath(from,point,air=false) {
    if(grid[code(point.x,point.z)])return
    // A* devuelve la mejor aproximación si no hay paso. Para una bandera
    // necesitamos llegar a la casilla, no quedarnos en la orilla opuesta.
    const path=route(grid,from,point,air)
    if(path.length&&dist(path.at(-1),point)===0)return path
  }
  function rally(id,x,z) {
    const e=byId.get(id)
    if(g.winner!==null)return 'Partida terminada'
    if(!rallyMaker(e))return 'Elegí un centro cívico, complejo militar o fábrica terminados'
    if(x==null&&z==null){delete e.rally;return}
    if(!Number.isFinite(x)||!Number.isFinite(z)||!within(x,z))return 'Fuera del mapa'
    const point={x:Math.round(x),z:Math.round(z)}
    if(!rallyPath(exitPoint(e),point))return 'Marcá terreno libre con acceso por tierra'
    e.rally=point
  }
  function produce(e,dt) {
    const q=e.queue[0],t=teams[e.team]
    // Los vehículos se arman a mano: sin ingeniero en el taller, el pedido espera.
    if(e.type==='factory') {
      if(!e.crew) return
      dt*=1.25+.35*(Math.min(3,e.crew)-1)
    }
    const d=q.tech?techs[q.key]:defs[q.key]
    if(e.type==='barracks') dt*=1.5
    q.progress+=dt*rateOf(e)/d.time
    if(q.progress<1) return
    let text=d.name+' · Listo'
    if(q.tech) {
      t.tech.push(q.key)
      history.note(e.team,'Investigación completada · '+techs[q.key].name)
      if(q.key==='shield') for(const b of entities) {
        if(b.team!==e.team||!vehicle(b.type)||b.hp<=0) continue
        b.maxHp=Math.round(b.maxHp*1.35)
        b.hp=Math.min(b.maxHp,b.hp*1.35)
      }
    } else if(d.ammo) e.armed=true
    else {
      if(t.pop>=t.cap){q.progress=1;return}
      const p=exitPoint(e)
      const u=spawn(q.key,e.team,p.x,p.z)
      if(e.team&&t.personality&&u.type==='geologist'){
        // Explorar el flanco exterior, lejos de los caminos a los puentes.
        const base=bases[e.team]
        u.camp={x:base.x+16,z:base.z+(e.team===1?-6:6)}
      }
      // El personal civil conserva su oficio automático. Volvemos a comprobar
      // el acceso al salir por si cayó un puente o se levantó una obra.
      if(e.rally&&d.hit) {
        const path=rallyPath(u,e.rally,d.air)
        if(path) {
          assign(u,'move',null,{...e.rally})
          Object.assign(u,{hold:true,path,revision,repath:15})
        }else{
          delete e.rally
          text+=' · Punto de reunión cancelado por falta de acceso'
        }
      }
      t.pop++
    }
    e.queue.shift()
    emit('complete',e,{text,voice:q.tech?'tech':d.air?'air':'ready'})
  }
  function vacant(p) {
    const free=grid.slice()
    for(const b of entities) if(defs[b.type].unit) {
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) free[code(b.x+dx,b.z+dz)]=1
    }
    return nearestOpen(free,p)
  }
  // La rampa oeste admite entregas mientras haya una plaza libre en la ribera.
  function launch(){
    for(const z of [70,66,62,58,54,50,46,42]){
      const x=Math.floor(river(z)-halfWidth(z)+1.75)
      if(!channels[code(x,z)]&&!entities.some(e=>e.type==='boat'&&dist(e,{x,z})<3))
        return spawn('boat',0,x,z)
    }
  }
  function buyBoat(){
    if(!delta)return 'Las lanchas sólo están disponibles en el Delta'
    const hq=entities.find(e=>e.team===0&&e.type==='hq'),t=teams[0]
    const err=check(hq,defs.boat)
    if(err)return err
    if(t.pop+t.reserved>=t.cap)return 'Límite de '+maxUnits+' unidades'
    const boat=launch()
    if(!boat)return 'Despejá la costa de salida'
    pay(t,defs.boat)
    t.pop++
    emit('complete',boat,{text:'Lancha lista en la costa',voice:'ready'})
  }
  // Las islas siempre están separadas. Cuando cae el último puente las
  // márgenes se separan también. Evitamos buscar una ruta imposible por tick.
  function region(p){
    if(Math.abs(p.x-80)<=10&&!bridge(p.z))return p.z<80?'north':'south'
    return openBridges.size?'banks':p.x<river(p.z)?'west':'east'
  }
  const detached=(u,p)=>delta&&!defs[u.type].air&&!defs[u.type].naval&&region(u)!==region(p)
  function plan(u,v,reach) {
    if(u.type==='boat')return route(channels,u,v,false)
    const air=defs[u.type].air
    const f=Math.min(1,reach/Math.max(.01,dist(u,v)))
    const angle=defs[u.type].hit&&reach>4?((u.id%7)-3)*.12:0
    const dx=(u.x-v.x)*f,dz=(u.z-v.z)*f
    const goal={x:v.x+dx*Math.cos(angle)-dz*Math.sin(angle),z:v.z+dz*Math.cos(angle)+dx*Math.sin(angle)}
    let p=air?goal:nearestOpen(grid,goal)
    if(!air&&reach&&dist(p,v)>reach+.8) p=nearestOpen(grid,v)
    if(detached(u,p))return []
    return route(grid,u,p,air)
  }
  function assign(u,task='idle',target=null,dest=null) {
    if(u.formation)delete u.formation
    if(u.patrol)delete u.patrol
    if(u.offset)delete u.offset
    if(u.task==='disarm') delete u.disarmProgress
    if(u.type==='geologist'){u.dug=0;u.surveyStatus='';u.look=0}
    if(u.type==='worker'){u.dug=0;u.surveyStatus=''}
    u.task=task
    u.swing=0
    u.target=target?.id??null
    u.dest=dest
    u.site=null
    u.path=[]
    u.repath=0
    if(u.via) u.via=null
  }
  // El punto intermedio está dentro del puente, hacia la orilla de salida.
  // La orden conserva su destino o blanco, incluso al recalcular el camino.
  function crossingOrder(u,z,goal) {
    if(!(cordillera||delta||pampa||teams[u.team].personality)||defs[u.type].air||defs[u.type].naval||!openBridges.has(z)||!goal)return
    const side=Math.sign(goal.x-river(goal.z))
    if(side*(u.x-river(u.z))>=0)return
    u.via={x:Math.round(river(z))+side*(delta?halfWidth(z)+1:4),z}
    // En Pampa hay cinco pasos. Llegar primero a la cabecera propia evita
    // que el camino más corto cruce por otro puente y vuelva por la ribera.
    if(pampa)u.via={x:Math.round(river(z))-side*4,z,exit:u.via}
  }
  function landing(boat){
    const p=nearestOpen(grid,boat)
    return dist(p,boat)<=3&&!water(p.x,p.z)?p:null
  }
  // Marcar tierra significa atracar. Buscamos la costa libre más próxima en
  // línea recta, sin mandar la lancha debajo del tablero de un puente.
  function sailingGoal(p){
    if(water(p.x,p.z))return nearestOpen(channels,p)
    let best=null,min=Infinity
    for(const point of shoreline){
      const d=dist(point,p)
      if(d>=min||!landing(point))continue
      best=point
      min=d
    }
    return best||nearestOpen(channels,p)
  }
  const boardReach=3
  // Los pasajeros no participan de los disparos, la selección ni la separación.
  // Se conserva el objeto original para mantener su vida e identidad.
  function unload(id) {
    const boat=byId.get(id)
    if(g.winner!==null) return 'Partida terminada'
    if(!boat?.cargo) return 'Seleccioná una lancha'
    if(!boat.cargo.length) return 'No hay soldados a bordo'
    // Buscamos casillas contiguas y transitables, sin saltar orillas ni edificios.
    const dock=landing(boat)
    if(!dock)return 'Acercá la lancha a una costa libre, fuera del puente'
    const cells=[code(dock.x,dock.z)],seen=new Set(cells),spots=[]
    for(let i=0;i<cells.length&&spots.length<boat.cargo.length;i++){
      const cell=cells[i],p=decode(cell)
      if(!entities.some(b=>defs[b.type].unit&&!defs[b.type].air&&dist(b,p)<1.5)
        &&!spots.some(b=>dist(b,p)<1.5)) spots.push(p)
      for(const k of [cell-1,cell+1,cell-N,cell+N]){
        if(seen.has(k)||grid[k]||dist(decode(k),boat)>5)continue
        if(water(k%N,Math.floor(k/N)))continue
        seen.add(k)
        cells.push(k)
      }
    }
    if(spots.length<boat.cargo.length)return 'Buscá espacio libre para desembarcar'
    assign(boat)
    for(const u of entities)if(u.task==='board'&&u.target===id)assign(u)
    for(const u of boat.cargo){
      if(u.setup) u.setup=0
      Object.assign(u,spots.pop())
      byId.set(u.id,u)
      entities.push(u)
    }
    boat.cargo.length=0
  }
  // El frente mira al destino, independientemente del giro de cámara.
  function slots(n,shape,angle){
    const cols=Math.ceil(Math.sqrt(n)),gap=shape==='spread'?5:2.5
    const points=Array.from({length:n},(_,i)=>{
      if(shape==='line')return [i,0]
      if(shape==='column')return [0,-i]
      if(shape==='wedge'){
        const row=Math.ceil(i/2)
        return [i%2?-row:row,-row]
      }
      if(shape==='circle'){
        const a=2*Math.PI*i/n,r=Math.max(1.2,n/(2*Math.PI))
        return [r*Math.sin(a),r*Math.cos(a)]
      }
      return [i%cols,-Math.floor(i/cols)]
    })
    const mean=k=>points.reduce((sum,p)=>sum+p[k],0)/n
    const mx=mean(0),mz=mean(1),c=Math.cos(angle),s=Math.sin(angle)
    return points.map(([x,z])=>({x:gap*((x-mx)*c+(z-mz)*s),z:gap*((z-mz)*c-(x-mx)*s)}))
  }
  function postAt(u,center,offset,free=grid){
    const clamp=v=>Math.max(1,Math.min(size-1,v))
    const p={x:clamp(center.x+offset.x),z:clamp(center.z+offset.z)}
    return defs[u.type].air?p:nearestOpen(free,p)
  }
  const combatant=u=>u?.team===0&&u.hp>0&&defs[u.type].unit&&defs[u.type].hit
  const shapes=['line','column','wedge','spread','circle']
  function tactic(ids,kind,x,z,targetId,viaZ,formation){
    if(g.winner!==null)return 'Partida terminada'
    if(!['move','advance','patrol','escort','hold'].includes(kind))return 'Orden desconocida'
    if(formation&&!shapes.includes(formation))return 'Formación desconocida'
    const guide=kind==='escort'?byId.get(targetId):null
    if(kind==='escort'&&(!guide||guide.team!==0||guide.hp<=0||!defs[guide.type].unit))return 'Elegí una unidad propia para escoltar'
    const squad=[...new Set(ids)].map(id=>byId.get(id)).filter(u=>combatant(u)&&u!==guide)
    if(!squad.length)return 'Seleccioná tropas para dar la orden'
    if(kind==='hold'){
      for(const u of squad)assign(u,'hold')
      return
    }
    const goal=guide||{x,z}
    if(!Number.isFinite(goal.x)||!Number.isFinite(goal.z))return 'Marcá un destino en el mapa'
    const center=k=>squad.reduce((sum,u)=>sum+u[k],0)/squad.length
    const angle=Math.atan2(goal.x-center('x'),goal.z-center('z'))
    const offsets=slots(squad.length,formation||(guide?'circle':null),angle)
    // Cerca de un edificio varios puestos ideales pueden coincidir sobre
    // la misma salida. Reservar casillas sin modificar la grilla de caminos.
    const free=squad.length>1?grid.slice():grid
    let issued=0
    for(const [i,u] of squad.entries()){
      let offset=offsets[i]
      if(guide&&Math.hypot(offset.x,offset.z)<1.8){
        const side=formation==='column'?(i%2?3:-3):0
        offset={x:side*Math.cos(angle)-3*Math.sin(angle),z:-side*Math.sin(angle)-3*Math.cos(angle)}
      }
      const dest=postAt(u,goal,offset,free)
      if(detached(u,dest))continue
      if(free!==grid&&!defs[u.type].air){
        for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)free[code(dest.x+dx,dest.z+dz)]=1
      }
      assign(u,kind,guide,dest)
      if(formation)u.formation=formation
      if(guide)u.offset={...offset,from:{x:guide.x,z:guide.z}}
      if(kind==='patrol')u.patrol={other:{x:u.x,z:u.z},viaZ}
      if(viaZ!=null)crossingOrder(u,viaZ,dest)
      issued++
    }
    if(!issued)return 'Sin ruta terrestre hasta ese destino'
  }
  function order(ids,x,z,targetId,viaZ,formation) {
    if(g.winner!==null) return 'Partida terminada'
    const target=byId.get(targetId)
    const units=ids.map(id=>byId.get(id)).filter(u=>u&&defs[u.type].unit&&u.team===0)
    if(!units.length) return 'Seleccioná unidades'
    if(target&&hidden(target)) return 'Objetivo no visible'
    if(target&&atPeace(0,target.team))return 'Tregua en curso con esa ciudad'
    if(formation&&!target&&x!=null&&z!=null&&units.every(combatant))return tactic(ids,'move',x,z,null,viaZ,formation)
    // La escolta se queda en su sitio para no pisar ni disparar a la mina.
    if(x!=null&&z!=null&&target?.type==='mine'&&target.team>0&&!hot(target)){
      const engineers=units.filter(u=>u.type==='engineer')
      if(engineers.length){
        const u=engineers.filter(u=>!detached(u,target)).sort((a,b)=>dist(a,target)-dist(b,target))[0]
        if(!u)return 'El ingeniero debe estar en la misma costa'
        if(u.task==='disarm'&&u.target===target.id)return
        u.hold=false
        assign(u,'disarm',target)
        u.disarmProgress=0
        return
      }
    }
    const toxic=x!=null&&z!=null&&hot({x,z}),cleaner=u=>u.type==='engineer'&&toxic
    if(x!=null&&target&&hot(target)&&units.every(u=>!cleaner(u)&&(u.type==='worker'?target.amount>0:craft(u,target)))) return 'Zona radiactiva · Limpiala con un ingeniero'
    // El tiro en arco no sirve contra aeronaves: los demás atacan y el mortero espera.
    if(target?.team>0&&aloft(target)) {
      for(let i=units.length;i--;) if(lobbed(defs[units[i].type])) units.splice(i,1)
      if(!units.length) return 'El mortero no alcanza aeronaves'
    }
    if(x!=null&&z!=null&&target?.cargo&&target.team===0){
      const soldiers=units.filter(u=>infantry.includes(u.type))
      if(soldiers.length){
        const dock=landing(target)
        if(!dock)return 'Acercá la lancha a una costa libre, fuera del puente'
        const nearby=soldiers.filter(u=>!detached(u,dock))
        if(!nearby.length)return 'La infantería debe estar en la misma costa'
        const waiting=entities.filter(u=>u.task==='board'&&u.target===target.id&&!soldiers.includes(u))
        const free=defs[target.type].capacity-target.cargo.length-waiting.length
        if(free<=0)return 'Lancha completa'
        assign(target)
        for(const u of nearby.slice(0,free))assign(u,'board',target)
        return
      }
    }
    let n=0
    const cols=Math.ceil(Math.sqrt(units.length))
    // Mineros solos en terreno libre: van a excavar. Junto a otras tropas, solo acompañan.
    const prospect=units.every(u=>u.type==='worker')
    for(const u of units) {
      // Quien recibe una orden de traslado o de detención se queda ahí hasta la próxima.
      u.hold=false
      if(u.type==='worker')u.camp=null
      const job=craft(u,target)
      if(x==null||z==null) {
        assign(u)
        u.hold=true
      }
      else if(cleaner(u)) {
        assign(u,'clean')
        u.site={x,z}
      }
      else if(u.type==='worker'&&target?.amount>0) assign(u,'gather',target)
      else if(job) assign(u,job,target)
      else if(defs[u.type].hit&&(target?.team>0||target?.type==='bridge')) assign(u,'attack',target)
      else {
        const clamp=v=>Math.min(size-1,Math.max(1,v))
        const p={x:clamp(x+2*(n%cols)-(cols-1)),z:clamp(z+2*Math.floor(n/cols)-(Math.ceil(units.length/cols)-1))}
        n++
        if(prospect&&digAt(u,Math.round(p.x),Math.round(p.z))) continue
        assign(u,'move',null,defs[u.type].air?p:u.type==='boat'?sailingGoal(p):nearestOpen(grid,p))
        // Dentro de la ciudad no se excava: ahí es un simple traslado.
        const dig=prospect&&!downtown(p.x,p.z)
        u.hold=u.type!=='geologist'&&!dig
        if(dig)u.camp=u.dest
        else if(prospect)u.surveyStatus='Marcá un terreno fuera de la ciudad para excavar'
        if(u.type==='geologist')u.camp=null
      }
      if(viaZ!=null&&(u.task==='move'||u.task==='attack')) crossingOrder(u,viaZ,u.dest||target)
    }
  }
  // Tarea que un especialista puede hacer sobre un objetivo propio, o nada.
  function craft(u,v) {
    if(!v||v.hp<=0||v.team!==u.team||v===u) return
    const unit=defs[v.type].unit,tower=defense(v.type),broken=v.hp<v.maxHp
    if(u.type==='architect'&&!unit) {
      if(v.progress<1) return tower||v.type==='hq'?undefined:'build'
      return broken?'repair':undefined
    }
    if(u.type==='engineer') {
      if((tower||v.type==='hq')&&v.progress<1) return 'build'
      if(v.type==='factory'&&v.progress===1&&(v.queue.length||!broken)) return 'assemble'
      if((tower||vehicle(v.type))&&broken) return 'repair'
    }
  }
  const calm=v=>g.time-(v.hitAt??-calmTime)>=calmTime
  // Los especialistas libres atienden solos la ciudad.
  function seekWork(e) {
    const dark=e.team>0&&teams[e.team].dark
    const job=v=>{
      if(v.team!==e.team||dist(e,v)>32||hot(v)) return
      const task=craft(e,v)
      if(task==='assemble'&&!v.queue.length) return
      // El corte de energía rival es definitivo: ni reparan fuentes ni reconstruyen a oscuras.
      if(e.team>0&&task==='repair'&&(dark||isSource(v.type))) return
      if(task==='repair'&&!calm(v)) return
      if(task==='repair'&&defs[v.type].unit&&(v.task!=='idle'||dist(e,v)>14)) return
      return task
    }
    const target=nearest(e,v=>job(v)==='build')||nearest(e,v=>job(v)==='assemble')||nearest(e,v=>job(v)==='repair')
    if(target) assign(e,job(target),target)
  }
  function strike(e,v,dt) {
    e.swing=(e.swing||0)+dt
    if(e.swing<hammerTime-1e-9) return false
    e.swing-=hammerTime
    emit('hammer',e,{tx:v.x,tz:v.z})
    return true
  }
  function navigate(e,v,reach,dt) {
    if(e.via&&dist(e,e.via)<1.8){
      e.via=e.via.exit?{...e.via.exit,flank:e.via.flank}:e.via.flank||null
      e.repath=0
    }
    if(e.repath<=0||e.revision!==revision) {
      e.path=e.via?plan(e,e.via,0):plan(e,v,reach)
      e.repath=!e.via&&(e.task==='attack'||defs[v.type]?.unit)?1:15
      e.revision=revision
    }
    e.repath-=dt
    if(!e.path.length) {
      if(e.via){
        // Un edificio nuevo puede cerrar el paso a la posición de flanqueo.
        e.via=null
        e.repath=0
        return
      }
      if(e.task==='move') assign(e)
      return
    }
    // El barro frena un poco a todo lo que va por tierra.
    if(e.setup) e.setup=0
    e.walked=g.time
    let stride=dt*defs[e.type].speed*(defs[e.type].air||defs[e.type].naval?1:1-.15*g.weather.rain)
    while(e.path.length&&stride>0) {
      const p=e.path[0],d=dist(e,p)
      if(d>0) {
        e.yaw=Math.atan2(p.x-e.x,p.z-e.z)
        e.x+=(p.x-e.x)*Math.min(1,stride/d)
        e.z+=(p.z-e.z)*Math.min(1,stride/d)
      }
      if(d<=stride) e.path.shift()
      stride-=d
    }
  }
  // Las fuentes son frágiles y una capital a oscuras pierde sus defensas.
  const exposed=v=>isSource(v.type)?sourceDamage:v.type==='hq'&&teams[v.team].dark?darkDamage:1
  function round(e) {
    const b=e.burst,d=defs[e.type],v=byId.get(b.target)
    // La ráfaga se corta si el blanco cae o se aleja.
    if(!v||v.hp<=0||atPeace(e.team,v.team)||dist(e,aimPoint(e,v))>reach(e.type,g.weather.fog)+radius(v)+1.5||veil(e,v)) {
      e.burst=null
      return
    }
    const n=d.burst||1,{x,z}=aimPoint(e,v),p={x,z}
    const flight=d.cruise?.8+dist(e,p)/cruiseRules.speed:d.splash?.9+dist(e,p)*.05:0
    if(flight&&!d.cruise) lead(v,p,flight)
    emit('shot',e,{weapon:e.type,toId:v.id,tx:p.x,tz:p.z,round:n-b.left,rounds:n,...(flight?{flight:d.cluster?flight-clusterRules.fall:flight}:{})})
    // Un ascenso entre tiros entra en vigor en la próxima ráfaga.
    const power=(b.power??=attackPower(e.type,teams[e.team],e))/n
    if(flight) shells.push({x:e.x,z:e.z,tx:p.x,tz:p.z,at:g.time+flight-(d.cluster?clusterRules.fall:0),power,team:e.team,from:e.id,target:v.id,...(d.cruise?{kind:e.type,start:g.time,air:aloft(v)}:d.cluster?{kind:e.type}:{})})
    else harm(v,power*edge(e,v),e.id,{x:e.x,z:e.z,heavy:e.type==='tank'||e.type==='tower'||e.type==='para',...(e.type==='para'?{blast:blasts.rocket}:{})})
    b.wait+=d.gap||0
    if(!--b.left) e.burst=null
  }
  // Ventaja de cada arma según el blanco. El RPG no aprovecha la fragilidad de las fuentes.
  function edge(e,v) {
    if(e.type==='tower') return aloft(v)?airborne.flak:1
    if(e.type==='para') return defs[v.type].unit?airborne.soft:airborne.siege/exposed(v)
    return e.type==='tank'&&!defs[v.type].unit?1.4:1
  }
  // Hay humo entre a y b. Muy de cerca se ven igual. El avión y quien baja en paracaídas pasan por encima.
  function veil(a,b) {
    if(!clouds.length||b.type==='plane'||b.fall>0) return false
    const p=aimPoint(a,b),dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz)
    if(d-(p===b?radius(b):0)<=smokeRules.near) return false
    return clouds.some(c=>{
      const k=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/(d*d)))
      return Math.hypot(a.x+k*dx-c.x,a.z+k*dz-c.z)<cover(c,g.time)
    })
  }
  // Una tropa rival que Austral no ve: está dentro del humo, detrás de él para todos los que miran,
  // o lejos de todos en la neblina. El avión y los paracaídas se ven siempre.
  function concealed(e) {
    if(!(e.team>0)||!defs[e.type].unit||e.type==='plane'||e.fall>0) return false
    const {fog}=g.weather,limit=fog>.05?fogRules.sight/fog:Infinity
    if(limit===Infinity&&!clouds.some(c=>!c.ember)) return false
    const inside=clouds.some(c=>!c.ember&&dist(c,e)<cover(c,g.time))
    let watched=false,near=false
    for(const u of entities) {
      if(u.team!==0||u.hp<=0) continue
      const gap=dist(u,e)-radius(u)
      if(gap>limit) continue
      near=true
      if(gap>smokeRules.sight) continue
      if(!veil(u,e)) return false
      watched=true
    }
    return !near||inside||watched
  }
  function puff(e,x,z) {
    clouds.push({x,z,r:smokeRules.radius,start:g.time,until:g.time+smokeRules.time,team:e.team})
    e.smokeAt=g.time+smokeRules.charge
    emit('smoke',{...e,x,z})
  }
  // Los que ya quedan cubiertos por otra cortina guardan su carga.
  const covered=p=>clouds.some(c=>!c.ember&&c.until-g.time>smokeRules.time/3&&dist(c,p)<c.r*.8)
  function smoke(ids) {
    if(g.winner!==null) return 'Partida terminada'
    const tanks=ids.map(id=>byId.get(id)).filter(u=>u?.type==='tank'&&u.team===0&&u.hp>0)
    if(!tanks.length) return 'Seleccioná un blindado'
    const ready=tanks.filter(u=>g.time>=(u.smokeAt||0))
    if(!ready.length) return 'Humo recargando · '+Math.ceil(Math.min(...tanks.map(u=>u.smokeAt))-g.time)+' s'
    let n=0
    for(const u of ready) {
      const p={x:u.x+smokeRules.ahead*Math.sin(u.yaw),z:u.z+smokeRules.ahead*Math.cos(u.yaw)}
      if(covered(p)) continue
      puff(u,p.x,p.z)
      n++
    }
    if(!n) return 'Ya hay una cortina en ese lugar'
  }
  function thin(dt) {
    if(!clouds.length) return
    const step=blow(dt)
    for(let i=clouds.length-1;i>=0;i--) {
      const c=clouds[i]
      if(g.time>=c.until) clouds.splice(i,1)
      else if(!c.ember) {
        c.x+=step.x
        c.z+=step.z
      }
    }
  }
  // El artillero apunta adonde llegará el blanco si sigue su camino.
  function lead(v,p,flight) {
    if(!defs[v.type].unit||g.time-(v.walked??-9)>.15) return
    let left=defs[v.type].speed*flight*.9,at=v
    for(const next of v.path) {
      const d=dist(at,next),k=Math.min(1,left/(d||1))
      p.x=at.x+(next.x-at.x)*k;p.z=at.z+(next.z-at.z)*k
      left-=d
      if(left<=0) return
      at=next
    }
  }
  // El proyectil cae en el punto elegido al disparar: quien cambia de rumbo lo esquiva.
  // Pega a pleno en el centro y pierde hasta la mitad de su fuerza en el borde.
  function land(s) {
    if(s.kind==='tomahawk') return impact(s)
    if(s.kind==='cluster') return open(s)
    const bomb=s.kind==='bomblet'
    emit('blast',{x:s.tx,z:s.tz,team:s.team,id:s.from},bomb?{kind:s.kind}:{})
    const reach=defs[bomb?'cluster':'gunner'].splash,siege=bomb?clusterRules.siege:1.4
    for(const v of entities) {
      if(v.hp<=0||v.team===s.team||aloft(v)||(v.team<0&&!(v.type==='bridge'&&v.id===s.target))) continue
      const d=v.type==='bridge'?0:Math.max(0,Math.hypot(v.x-s.tx,v.z-s.tz)-radius(v))
      if(d<reach) harm(v,s.power*(1-.5*d/reach)*(defs[v.type].unit?1:siege),s.from,{x:s.tx,z:s.tz,heavy:true,blast:blasts[bomb?'bomblet':'mortar']},s.team)
    }
  }
  // El proyectil se abre sobre el blanco: una bomba al centro y el resto en espiral. El giro sale
  // del punto de caída, sin gastar el azar del clima, así una partida guardada sigue igual.
  function open(s) {
    const {bombs,spread,fall,gap}=clusterRules,turn=s.tx*3.7+s.tz*2.3,list=[]
    for(let i=0;i<bombs;i++) {
      const a=turn+i*2.4,r=spread*Math.sqrt(i/(bombs-1)),delay=fall+i*gap
      const tx=s.tx+r*Math.cos(a),tz=s.tz+r*Math.sin(a)
      list.push({tx,tz,flight:delay})
      shells.push({x:s.tx,z:s.tz,tx,tz,at:g.time+delay,power:s.power/bombs,team:s.team,from:s.from,target:s.target,kind:'bomblet'})
    }
    emit('split',{x:s.tx,z:s.tz,team:s.team,id:s.from},{bombs:list})
  }
  // El Tomahawk corrige el rumbo hasta el final. Si el blanco cae antes, sigue al último punto.
  function guide(s) {
    const v=s.kind==='tomahawk'&&byId.get(s.target)
    if(!v||v.hp<=0) return
    const {x,z}=aimPoint(s,v)
    s.tx=x;s.tz=z
    s.air=aloft(v)
  }
  // Estalla a la altura del blanco: en el aire alcanza aeronaves y en tierra, todo lo demás.
  function impact(s) {
    const {splash:reach}=defs.tomahawk
    emit('blast',{x:s.tx,z:s.tz,team:s.team,id:s.from},{kind:s.kind,air:s.air})
    for(const v of entities) {
      if(v.hp<=0||v.team===s.team||aloft(v)!==s.air||v.type==='mine'||(v.team<0&&!(v.type==='bridge'&&v.id===s.target))) continue
      const d=v.type==='bridge'?0:Math.max(0,Math.hypot(v.x-s.tx,v.z-s.tz)-radius(v))
      if(d>=reach) continue
      const bonus=s.air?cruiseRules.air:defs[v.type].unit?1:cruiseRules.siege
      harm(v,s.power*(1-.5*d/reach)*bonus,s.from,{x:s.tx,z:s.tz,heavy:true,blast:blasts.tomahawk},s.team)
    }
  }
  function reward(attacker,v,lost){
    if(v.team<0||lost<=0||v.type==='mine')return
    const u=byId.get(attacker),rank=rankOf(u)
    if(rank<0||u.hp<=0||u.team===v.team)return
    const armed=rankOf(v)>=0
    // No se premia atacar civiles, transportes ni obras sin terminar.
    if(!armed&&(defs[v.type].unit||v.progress<1))return
    const kill=armed&&v.hp<=0
    if(kill)u.kills=(u.kills||0)+1
    u.xp=Math.min(ranks.at(-1).xp,(u.xp||0)+lost*(armed?.5:.1)+(kill?25:0))
    const next=rankOf(u)
    if(next>rank)emit('promotion',u,{rank:next,unit:u.type})
  }
  function harm(v,amount,attacker,from,origin) {
    // Un mortero puede impactar después de la firma, incluso si cayó el artillero.
    const team=origin??byId.get(attacker)?.team
    if(atPeace(team,v.team))return
    v.hitAt=g.time
    v.from=from
    const before=v.hp
    v.hp-=amount*exposed(v)*resistance(v)
    if(v.type==='hq'&&team>=0&&team!==v.team&&v.hp<before)v.enemyHitAt=g.time
    if(before>0)reward(attacker,v,before-Math.max(v.hp,0))
    if(before>0&&v.hp<=0&&defs[v.type].unit){
      if(team>=0&&team!==v.team)history.data.totals[team].kills+=1+(v.cargo?.length||0)
    }
    if(v.team===0&&!defs[v.type].unit&&v.type!=='mine'&&g.time>=(v.nextDefenseAlert??0)){
      v.nextDefenseAlert=g.time+15
      emit('alert',v,{text:'¡Defiendan, boludos! · '+defs[v.type].name+' bajo ataque',
        voice:'defiendan',building:v.type,attacker})
    }else if(v.team===0&&defs[v.type].unit&&g.time-alertTime>14) {
      alertTime=g.time
      emit('alert',v,{text:defs[v.type].name+' bajo ataque',voice:'warning',unitHit:v.type})
    }
  }
  function strikeAt(id,x,z) {
    const e=byId.get(id)
    if(g.winner!==null) return 'Partida terminada'
    if(e.type!=='silo'||e.hp<=0||e.progress<1) return 'Seleccioná un silo'
    if(!e.armed) return 'Primero armá un misil'
    if(teams.some((t,i)=>t.alive&&atPeace(0,i)))return 'No se puede lanzar durante una tregua'
    if(teams[e.team].dark) return 'Sin energía para lanzar'
    if(!Number.isFinite(x)||!Number.isFinite(z)||!within(x,z)) return 'Fuera del mapa'
    e.armed=false
    missiles.push({x:e.x,z:e.z,tx:x,tz:z,start:g.time,at:g.time+strikeRules.flight,team:e.team,from:e.id})
    emit('launch',e,{tx:x,tz:z,flight:strikeRules.flight})
    // Las otras ciudades responden juntas y con todo lo que tengan listo.
    let angry=0
    for(let i=1;i<teams.length;i++) if(i!==e.team&&teams[i].alive&&!teams[i].dark) {
      teams[i].wrath=true
      teams[i].wave=Math.min(teams[i].wave,g.time+25)
      angry++
    }
    if(angry) emit('reprisal',e)
  }
  // No distingue bandos ni si el blanco vuela. Pega a pleno en el centro y un 40 % en el borde.
  function detonate(m) {
    const {radius:reach,damage,capital}=strikeRules,p={x:m.tx,z:m.tz}
    emit('nuke',{...p,team:m.team,id:m.from})
    for(const v of entities) {
      if(v.hp<=0||v.team<0&&v.type!=='bridge') continue
      const d=Math.max(0,dist(p,aimPoint(p,v))-radius(v))
      if(d>=reach) continue
      let amount=damage*(1-.6*d/reach)
      if(v.type==='hq') amount=Math.max(0,Math.min(amount,v.maxHp*capital,v.hp-1))
      harm(v,amount/exposed(v),m.from,{...p,heavy:true,blast:blasts.missile},m.team)
    }
    contaminate(p,fallout.strike)
  }
  // Solo pesa lo suficiente un blindado. Los propios conocen el campo y no las activan.
  function checkMines() {
    for(const m of entities) {
      if(m.type!=='mine'||m.hp<=0||m.progress<1) continue
      if(hidden(m)&&!atPeace(0,m.team)) {
        const scout=entities.find(u=>u.team===0&&u.hp>0&&defs[u.type].unit&&!armor(u.type)&&dist(u,m)<mineRules.sight)
        if(scout) {
          m.seen=true
          emit('spotted',m)
        }
      }
      const heavy=entities.filter(u=>armor(u.type)&&u.hp>0&&u.team!==m.team&&!atPeace(u.team,m.team)&&dist(u,m)<=mineRules.splash)
      const first=heavy.find(u=>dist(u,m)<=mineRules.trigger)
      if(!first) continue
      m.hp=0
      for(const u of heavy) harm(u,mineRules.damage*(u===first?1:.5),m.id,{x:m.x,z:m.z,heavy:true,blast:blasts.mine})
      emit('mine',m,{victim:first.team})
    }
  }
  function contaminate({x,z},{radius:r,time}) {
    zones.push({x,z,r,start:g.time,until:g.time+time,warned:false})
  }
  function irradiate(dt) {
    for(let i=zones.length-1;i>=0;i--) if(g.time>=zones[i].until) {
      const [zone]=zones.splice(i,1)
      if(zone.cleaned) emit('complete',{...zone,team:0},{text:'Zona descontaminada'})
    }
    if(!zones.length) return
    // La nube avanza con el viento y el punto marcado para limpiarla la acompaña.
    const step=blow(dt),over=p=>zones.find(z=>dist(z,p)<z.r)
    for(const u of entities) if(u.site&&over(u.site)) u.site={x:u.site.x+step.x,z:u.site.z+step.z}
    for(const z of zones) {
      z.x+=step.x
      z.z+=step.z
    }
    for(const u of entities) {
      if(!defs[u.type].unit||u.hp<=0) continue
      // Dos zonas superpuestas no duplican la dosis.
      const zone=over(u)
      if(!zone) continue
      const before=u.hp/u.maxHp
      u.hp-=u.maxHp*fallout.dose*dt*(u.task==='clean'?cleanup.suit:1)
      if(u.task==='clean'&&before>cleanup.alarm&&u.hp/u.maxHp<=cleanup.alarm) emit('exhausted',u)
      if(u.team===0&&u.task!=='clean') {
        // Vuelve a avisar si la nube alcanza a otras tropas un rato después.
        if(!zone.warned||g.time-zone.warned>20) emit('alert',u,{text:'Radiación · Sacá tus unidades de la zona',voice:'warning'})
        zone.warned=g.time
      }
    }
  }
  // Puesto libre dentro de la zona, lo más cerca posible del ingeniero.
  function cleaningPost(e,zone) {
    let best=null,min=Infinity
    for(let i=0;i<24;i++) for(const r of [zone.r-1,zone.r*.6]) {
      const a=i*Math.PI/12,p=nearestOpen(grid,{x:zone.x+r*Math.cos(a),z:zone.z+r*Math.sin(a)}),d=dist(e,p)
      if(d>=min||dist(p,zone)>zone.r-.4||detached(e,p)) continue
      if(entities.some(u=>u!==e&&u.task==='clean'&&dist(u.dest||u,p)<1.6)) continue
      best=p
      min=d
    }
    return best
  }
  function clean(e,dt) {
    const zone=zones.find(z=>dist(z,e.site)<z.r)
    if(!zone) return assign(e)
    if(!e.dest||dist(e.dest,zone)>=zone.r) {
      // Con dos zonas superpuestas, al terminar una sigue con la otra.
      e.dest=dist(e,zone)<zone.r-.4?{x:e.x,z:e.z}:cleaningPost(e,zone)
      e.repath=0
      if(!e.dest) return assign(e)
    }
    if(dist(e,e.dest)>.6) {
      e.swing=0
      navigate(e,e.dest,0,dt)
      if(!e.path.length&&dist(e,e.dest)>.6) {
        // Si lo empujaron pero sigue adentro, trabaja desde ahí.
        if(dist(e,zone)<zone.r-.2) e.dest={x:e.x,z:e.z}
        else assign(e)
      }
      return
    }
    e.path=[]
    e.yaw=Math.atan2(zone.x-e.x,zone.z-e.z)
    strike(e,zone,dt)
    zone.until-=dt*cleanup.rate
    if(!e.team) zone.cleaned=true
  }
  // Nadie dispara por su cuenta a una mina: hay que ordenarlo.
  const rival=(e,b)=>b.team>=0&&b.team!==e.team&&b.type!=='mine'&&!atPeace(e.team,b.team)&&
    !(b.team===0&&operations.diverted(e))
  // El mortero necesita distancia y un blanco en tierra. La antiaérea solo ve aeronaves y paracaidistas.
  const suits=(d,e,b)=>d.flak?aloft(b)||b.type==='para':d.rocket?!aloft(b):!d.splash||(d.cruise||!aloft(b))&&dist(e,b)-radius(b)>=d.near
  function gatherAgain(e) {
    const node=nearest(e,v=>v.type===e.resource&&v.amount>0&&!hot(v)&&!detached(e,v))
    if(node) assign(e,'gather',node)
    else assign(e)
  }
  const miners=team=>entities.filter(u=>u.team===team&&u.type==='worker'&&u.task==='gather')
  // Va a otro yacimiento del mismo recurso. Si está lleno, abre uno nuevo.
  const crowded=4
  function gatherOrDig(e) {
    gatherAgain(e)
    if(!e.team&&e.task==='gather'&&miners(0).filter(u=>u!==e&&u.target===e.target).length>=crowded) findSite(e,byId.get(e.target))
  }
  // Un minero propio sin tarea elige solo: uno en cristal cada tres en metal.
  // Si no queda nada de ese recurso a su alcance, va por el otro. Cuando el yacimiento
  // está lleno, o no hay ninguno, abre una excavación nueva.
  function seekOre(e) {
    // Lo mandaron a un terreno y ya llegó: excava cerca, o espera ahí si no se puede.
    if(e.camp){
      if(!findSite(e))e.hold=true
      return
    }
    const mates=miners(e.team)
    const crystal=mates.filter(u=>u.resource==='crystal').length
    const kinds=crystal*3<mates.length-crystal?['crystal','metal']:['metal','crystal']
    for(const kind of kinds) {
      e.resource=kind
      gatherOrDig(e)
      if(e.task!=='idle') return
    }
    if(!findSite(e)) e.look=3
  }
  // Cada salida parte del último destino indicado. No deriva por todo el mapa.
  const finds=team=>entities.filter(v=>v.foundBy===team&&v.amount>0).length
  // Tope de vetas nuevas por ciudad. Hay lugar para que el geólogo se adelante a los mineros.
  const maxFinds=6
  const fullSurvey=team=>finds(team)>=maxFinds
  // Las calles de los barrios iniciales quedan reservadas para la circulación.
  const downtown=(x,z)=>bases.some(b=>Math.max(Math.abs(x-b.x),Math.abs(z-b.z))<13)
  // Empieza a excavar en ese punto si es apto y hay lugar para trabajar al lado.
  function digAt(e,x,z) {
    if(downtown(x,z)) return false
    const digs=entities.filter(u=>u!==e&&u.task==='dig')
    if(finds(e.team)+digs.filter(u=>u.team===e.team).length>=maxFinds) return false
    if(siteError(e,'metal',x,z)||detached(e,{x,z})) return false
    if(digs.some(u=>dist(u.dest,{x,z})<4)) return false
    // El camión es más ancho que el geólogo: trabaja un poco más lejos del pozo.
    const wide=e.type==='worker',path=plan(e,{x,z},wide?3.3:3),d=dist(path.at(-1)||e,{x,z})
    if(d<(wide?2.95:2.7)||d>3.7) return false
    assign(e,'dig',null,{x,z})
    e.path=path;e.revision=revision;e.repath=15
    return true
  }
  function findSite(e,camp=e.camp||{x:e.x,z:e.z}) {
    const digging=entities.filter(u=>u!==e&&u.team===e.team&&u.task==='dig').length
    if(finds(e.team)+digging>=maxFinds){
      e.surveyStatus=fullSurvey(e.team)?'Hay '+maxFinds+' vetas activas':'Ya hay otras excavaciones en curso'
      return false
    }
    // El geólogo recorre una zona más amplia que el minero.
    for(let i=0;i<(e.type==='geologist'?84:48);i++){
      const a=(i+e.id)*Math.PI/6,r=5+3*Math.floor(i/12)
      if(digAt(e,Math.round(camp.x+r*Math.cos(a)),Math.round(camp.z+r*Math.sin(a)))) return true
    }
    e.surveyStatus='Buscá terreno libre'
    return false
  }
  function survey(e,dt) {
    if(e.team&&teams[e.team].dark){
      if(e.task!=='idle')assign(e)
      return
    }
    if(e.hold)return
    if(e.task==='dig')return excavate(e,dt)
    if(g.time<(e.nextSurvey||0))return
    e.look=(e.look||0)-dt
    if(e.look<=0){
      e.look=3
      e.camp??={x:e.x,z:e.z}
      if(findSite(e))return
      const v=studySite(e)
      if(v&&e.target!==v.id){
        const status=e.surveyStatus
        assign(e,'study',v)
        Object.assign(e,{look:3,surveyStatus:status})
      }
    }
    if(e.task!=='study')return
    const v=byId.get(e.target)
    if(hot(v))return assign(e)
    if(dist(e,v)>radius(v)+(e.swing>0?studyReach:2))return navigate(e,v,radius(v)+1.15,dt)
    e.path=[]
    e.yaw=Math.atan2(v.x-e.x,v.z-e.z)
    strike(e,v,dt)
  }
  // Se acerca como un minero y, si los camiones lo empujan, sigue trabajando detrás de ellos.
  const studyReach=3.5
  // Mientras no puede excavar, ayuda donde hay más mineros propios. A igualdad, sigue donde está.
  function studySite(e) {
    let best=null,top=-Infinity
    for(const v of entities){
      if(!(v.team<0&&v.amount>0)||hot(v)||detached(e,v))continue
      const crew=miners(e.team).filter(u=>u.target===v.id).length,d=dist(e.camp,v)
      if(d>40)continue
      const score=crew*100-d+(v.id===e.target?50:0)
      if(score>top){best=v;top=score}
    }
    return best
  }
  const studied=(team,v)=>entities.some(u=>u.type==='geologist'&&u.team===team&&u.task==='study'&&u.target===v.id&&u.hp>0&&dist(u,v)<=radius(v)+studyReach+.5)
  function excavate(e,dt) {
    const t=teams[e.team],p=e.dest
    if(hot(p)) return assign(e)
    if(dist(e,p)>3.7){
      navigate(e,p,3,dt)
      if(!e.path.length&&dist(e,p)>3.7)assign(e)
      return
    }
    e.path=[]
    e.yaw=Math.atan2(p.x-e.x,p.z-e.z)
    strike(e,p,dt)
    e.dug+=dt
    if(e.dug+1e-9<defs[e.type].digTime)return
    // Revalidar después de excavar por si llegó una unidad o se inició una obra.
    if(!siteError(e,'metal',p.x,p.z)&&!fullSurvey(e.team)){
      const kind=t.lastFind==='metal'?'crystal':'metal'
      const node=spawn(kind,-1,p.x,p.z)
      node.amount=kind==='metal'?600:350
      node.foundBy=e.team
      history.note(e.team,'Yacimiento descubierto · '+defs[kind].name)
      t.lastFind=kind
      refreshGrid()
      emit('complete',e,{text:'Nuevo yacimiento de '+defs[kind].name.toLowerCase()+' · '+node.amount+' disponibles'})
      // El minero se queda a explotar lo que encontró.
      if(e.type==='worker'){
        e.camp=null
        return assign(e,'gather',node)
      }
      e.nextSurvey=g.time+2
      e.look=0
    }
    assign(e)
  }
  const safeDrop=p=>within(p.x,p.z)&&!grid[code(p.x,p.z)]&&!hot(p)
  // Si cambió el terreno, buscar una alternativa próxima sin cruzar el mapa.
  function clearDrop(p) {
    if(safeDrop(p))return p
    for(let r=1;r<=6;r++)for(let j=0;j<16;j++){
      const a=j*Math.PI/8,q={x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)}
      if(safeDrop(q))return q
    }
  }
  // Los puntos de salto: cerca de edificios distintos y donde menos defensas los alcancen.
  function landings(n) {
    const targets=entities.filter(b=>b.team===0&&b.hp>0&&b.progress===1&&!defs[b.type].unit&&!defs[b.type].hit&&b.type!=='mine')
    if(!targets.length) targets.push(...entities.filter(b=>b.team===0&&b.hp>0&&b.type==='hq'))
    const watch=entities.filter(b=>b.team===0&&b.hp>0&&b.progress===1&&!defs[b.type].unit&&defs[b.type].hit&&rateOf(b)>0)
    const troops=entities.filter(b=>b.team===0&&b.hp>0&&defs[b.type].unit&&defs[b.type].hit)
    const options=[]
    for(const v of targets) {
      let best=null
      for(const gap of [3.5,5,6.4]) for(let i=0;i<16;i++) {
        const a=i*Math.PI/8,r=radius(v)+gap,p={x:v.x+r*Math.cos(a),z:v.z+r*Math.sin(a)}
        if(!safeDrop(p)) continue
        const seen=watch.filter(w=>dist(w,p)<=defs[w.type].range+defs.para.radius+.6).length
        const score=seen*1000+troops.filter(u=>dist(u,p)<defs[u.type].range+2).length*60+gap
        if(!best||score<best.score) best={...p,score}
      }
      if(best) options.push(best)
    }
    options.sort((a,b)=>a.score-b.score)
    const chosen=[]
    for(const apart of [9,4,0]) for(const p of options)
      if(chosen.length<n&&!chosen.includes(p)&&chosen.every(q=>dist(p,q)>=apart)) chosen.push(p)
    return chosen.map(({x,z})=>({x,z}))
  }
  // Un rival con Aeronáutica manda un avión. Paga cada paracaidista.
  function airdrop(i,t,base) {
    const [first,every,squad]=levels[g.level].drops,{metal,crystal}=defs.para
    t.nextDrop??=first+(i-1)*every/2
    if(g.time<t.nextDrop||t.dark||!t.tech.includes('flight')) return
    if(t.metal<metal*squad||t.crystal<crystal*squad||entities.some(e=>e.team===i&&e.type==='plane')) return
    const points=landings(squad)
    if(!points.length) return
    // Recorre los puntos de a uno, siempre al más cercano.
    const plane=spawn('plane',i,base.x,base.z),way=[]
    for(let at=plane;points.length;at=way.at(-1)) {
      points.sort((a,b)=>dist(at,a)-dist(at,b))
      way.push(points.shift())
    }
    plane.task='drop'
    plane.way=way
    pay(t,{metal:metal*way.length,crystal:crystal*way.length})
    t.nextDrop=g.time+every
    emit('airdrop',plane,{count:way.length})
  }
  function fly(e,dt) {
    const p=e.way?.[0]||bases[e.team],d=dist(e,p),step=dt*defs.plane.speed
    if(d>step) {
      e.yaw=Math.atan2(p.x-e.x,p.z-e.z)
      e.x+=(p.x-e.x)/d*step
      e.z+=(p.z-e.z)/d*step
    } else if(e.way?.length) {
      // Una obra o una nube radiactiva pudo ocupar el punto desde el despegue.
      const next=clearDrop(p)
      if(!next){e.way.shift();return}
      if(next!==p){e.way[0]=next;return}
      const {x,z}=e.way.shift(),u=spawn('para',e.team,x,z)
      u.yaw=e.yaw
      u.fall=airborne.fall
      u.rockets=airborne.rockets
      emit('jump',u)
    } else {
      // De vuelta en su ciudad, sale del mapa sin explotar.
      e.gone=true
      e.hp=0
    }
  }
  // El edificio más cercano al que puede llegar o tirarle desde donde está.
  const quarry=e=>!atPeace(0,e.team)&&nearest(e,b=>b.team===0&&!defs[b.type].unit&&b.type!=='mine'&&
    (!detached(e,b)||dist(e,b)<=defs.para.range+radius(b)))
  function descend(e,dt) {
    const {wind,heading}=g.weather
    const drift=airborne.drift*wind*Math.min(dt,e.fall)
    const p={x:e.x+drift*Math.cos(heading),z:e.z+drift*Math.sin(heading)}
    if(safeDrop(p))Object.assign(e,p)
    e.fall-=dt
    if(e.fall>0) return
    delete e.fall
    const landing=clearDrop(e)
    if(!landing){e.gone=true;e.hp=0;return}
    if(landing!==e)Object.assign(e,landing)
    e.landedAt=g.time
    const v=quarry(e)
    if(v) assign(e,'attack',v)
    emit('landed',e,{target:v?.type})
  }
  // Vuelve a pie a su ciudad. Si no hay camino, lo evacúan en el lugar.
  function withdraw(e,dt) {
    const home=bases[e.team]
    if(e.task!=='move') {
      if(e.burst) return
      assign(e,'move',null,nearestOpen(grid,home.post))
    }
    navigate(e,e.dest,0,dt)
    if(e.task==='move') return
    e.gone=true
    e.hp=0
  }
  // Ataca solo dentro del alcance. Conserva la ruta mientras dispara y nunca
  // usa al escoltado como blanco. Si queda atrás, prioriza volver a su lado.
  function maneuver(e,guide,range,dt){
    const escort=e.task==='escort',d=defs[e.type]
    if(escort){
      if(!guide||!e.offset){assign(e);return}
      if(dist(guide,e.offset.from)>2){
        e.offset.from={x:guide.x,z:guide.z}
        const next=postAt(e,guide,e.offset)
        if(dist(next,e.dest)>1){e.dest=next;e.repath=0}
      }
    }
    if(!escort||dist(e,e.dest)<=5){
      const enemy=nearest(e,b=>rival(e,b)&&dist(e,b)<=range+radius(b)&&suits(d,e,b)&&!veil(e,b))
      if(enemy)return enemy
    }
    if(!e.via&&dist(e,e.dest)<(escort?1.8:1)){
      e.path=[]
    }else{
      navigate(e,e.dest,0,dt)
      if(e.via||e.path.length||e.repath<=0)return
    }
    if(escort)return
    if(e.task==='patrol'&&e.patrol&&dist(e,e.patrol.other)>1){
      const end=e.dest
      e.dest=e.patrol.other
      e.patrol.other=end
      e.repath=0
      if(e.patrol.viaZ!=null)crossingOrder(e,e.patrol.viaZ,e.dest)
    }else assign(e)
  }
  function tick(e,dt) {
    if(e.hp<=0||e.team<0||e.progress<1) return
    if(operations.jammed(e)){e.burst=null;return}
    if(e.type==='plane') return fly(e,dt)
    if(e.fall>0) return descend(e,dt)
    if(e.type==='para'&&e.rockets<=0) return withdraw(e,dt)
    if(e.type==='para'&&!byId.get(e.target)?.hp) {
      const v=quarry(e)
      if(v) assign(e,'attack',v)
    }
    const t=teams[e.team],d=defs[e.type],range=d.hit?reach(e.type,g.weather.fog):0
    if(e.queue.length) produce(e,dt)
    if(e.burst) {
      e.burst.wait-=dt
      while(e.burst&&e.burst.wait<=1e-9) round(e)
    }
    // Los mineros rivales reciben su reparto en manage().
    if(e.task==='idle'&&!e.hold&&crew.includes(e.type)&&(e.type!=='worker'||!e.team)) {
      e.look=(e.look||0)-dt
      if(e.look<=0) {
        e.look=.5
        if(e.type==='worker') seekOre(e)
        else seekWork(e)
      }
    }
    let v=byId.get(e.target)
    if(v&&atPeace(e.team,v.team))return assign(e)
    if(e.target&&(!v||v.hp<=0)) {
      if(e.task==='gather') gatherOrDig(e)
      else assign(e)
      return
    }
    if(e.task==='move') {
      navigate(e,e.dest,0,dt)
      return
    }
    if(e.type==='geologist')return survey(e,dt)
    if(e.task==='dig')return excavate(e,dt)
    if(e.task==='clean')return clean(e,dt)
    if(e.task==='board'){
      if(v.task==='move')return assign(e)
      if(dist(e,v)>boardReach)return navigate(e,v,0,dt)
      return
    }
    if(crew.includes(e.type)&&v) {
      // Nadie extrae, construye ni repara dentro de la radiación.
      if(hot(v)) return assign(e)
      if(e.task==='gather') e.resource=v.type
      if(dist(e,v)>radius(v)+2) return navigate(e,v,radius(v)+1.15,dt)
      e.yaw=Math.atan2(v.x-e.x,v.z-e.z)
      e.path=[]
      if(e.task==='disarm') {
        strike(e,v,dt)
        e.disarmProgress+=dt/mineRules.disarm
        if(e.disarmProgress>=1-1e-9){
          v.gone=true
          v.hp=0
          emit('disarmed',e,{x:v.x,z:v.z})
          assign(e)
        }
      } else if(e.task==='assemble') {
        if(!v.queue.length) assign(e)
        else strike(e,v,dt)
      } else if(e.task==='gather') {
        const qty=Math.min(v.amount,dt*(v.type==='metal'?3.3:1.9)*(t.tech.includes('auto')?1.6:1)*(studied(e.team,v)?1.25:1))
        t[v.type]+=qty
        history.data.totals[e.team][v.type]+=qty
        v.amount-=qty
        if(v.amount<=0) v.hp=0
      } else if(v.progress<1) {
        if(!v.progress&&e.team===0){
          // Solo al llegar a la obra se inspecciona el terreno y se devuelve el costo.
          const m=entities.find(b=>b.type==='mine'&&b.team>0&&b.hp>0&&dist(b,v)<radius(b)+radius(v)+.5)
          if(m){
            m.seen=true
            v.gone=true
            v.hp=0
            t.metal+=defs[v.type].metal
            t.crystal+=defs[v.type].crystal
            emit('alert',m,{text:'Mina en la obra · Materiales devueltos. Desactivala con un ingeniero.'})
            return assign(e)
          }
        }
        strike(e,v,dt)
        const delta=Math.min(1-v.progress,dt/defs[v.type].time)
        v.progress+=delta
        v.hp=Math.min(v.maxHp,v.hp+delta*v.maxHp*.85)
        if(v.progress>=1) {
          emit('complete',v,{text:defs[v.type].name+' · Listo'})
          if(v.type!=='mine'){
            history.data.totals[e.team].built++
            history.note(e.team,'Construcción terminada · '+defs[v.type].name)
          }
          assign(e)
        }
      } else {
        if(!calm(v)) e.swing=0
        else if(strike(e,v,dt)) {
          const heal=Math.min(v.maxHp-v.hp,hammerHeal,t.metal*5)
          t.metal-=heal/5
          v.hp+=heal
        }
        if(v.hp>=v.maxHp) assign(e)
      }
      return
    }
    if(!d.hit||(!d.unit&&!rateOf(e))) return
    // Los vehículos consumen de la red: sin ella recargan a la mitad. La infantería no depende de ella.
    e.cool=Math.max(0,e.cool-dt*reloadRate(e,d,t))
    if(e.task==='patrol'||e.task==='escort'||e.task==='advance'){
      v=maneuver(e,v,range,dt)
      if(!v)return
    }
    // Cerca de la capital responde primero a quien la defiende, también si la neblina obliga a acercarse.
    if(e.team>0&&v?.type==='hq'&&!atPeace(e.team,v.team)&&dist(e,v)<18) {
      const guard=nearest(e,b=>b.team===v.team&&defs[b.type].hit&&b.type!=='hq'&&(d.air||!defs[b.type].flak)&&dist(e,b)<=d.range+radius(b)&&suits(d,e,b)&&!veil(e,b))
      if(guard) v=guard
    }
    const far=v&&dist(e,aimPoint(e,v))>range+radius(v),blind=v&&!far&&veil(e,v)
    if(!v||far||blind) {
      // Con humo de por medio se acerca hasta ver el blanco. El mortero espera a que se disipe.
      if(far) navigate(e,aimPoint(e,v),range*.7+radius(v),dt)
      else if(blind&&!d.splash) navigate(e,aimPoint(e,v),smokeRules.near*.7+radius(v),dt)
      if(e.cool>0) return
      v=nearest(e,b=>rival(e,b)&&dist(e,b)<=range+radius(b)&&suits(d,e,b)&&!veil(e,b))
      if(!v) return
    }
    // Entre los que ya tocaron tierra y algo que vuela, elige lo que vuela.
    if(d.flak&&e.cool<=0&&!aloft(v)) v=nearest(e,b=>rival(e,b)&&aloft(b)&&dist(e,b)<=range+radius(b)&&!veil(e,b))||v
    if(!suits(d,e,v)) {
      v=nearest(e,b=>rival(e,b)&&dist(e,b)<=range+radius(b)&&suits(d,e,b)&&!veil(e,b))
      if(!v) return
    }
    if(d.unit||e.type==='turret'||d.flak){
      const aim=aimPoint(e,v)
      e.yaw=Math.atan2(aim.x-e.x,aim.z-e.z)
    }
    if(d.setup) {
      e.setup=Math.min(1,(e.setup||0)+dt/d.setup)
      if(e.setup<1) return
    }
    if(e.cool>0) return
    e.cool=d.delay
    if(e.rockets) e.rockets--
    e.burst={target:v.id,left:d.burst||1,wait:0}
    round(e)
  }
  // El informe guarda la última posición observada, sin referencias vivas a
  // unidades de Austral. Una fuente fuera de vista puede haber desaparecido.
  function reconnaissance(i,t,base,all) {
    const contacts=new Map()
    if(Array.isArray(t.intel?.contacts))for(const c of t.intel.contacts){
      if(c&&Number.isFinite(c.at)&&c.at<=g.time&&g.time-c.at<65&&Object.hasOwn(defs,c.type))contacts.set(c.id,c)
    }
    const eyes=all.filter(u=>u.hp>0&&u.progress===1&&defs[u.type].hit&&!operations.jammed(u)&&
      (defs[u.type].unit||rateOf(u))&&!defs[u.type].raid)
    const sight=1-(1-fogRules.guard)*g.weather.fog
    for(const b of entities){
      if(b.team!==0||b.type==='mine'||b.hp<=0||b.progress<1)continue
      if(eyes.some(u=>dist(u,b)<(u.type==='drone'?27:16)*sight&&!veil(u,b))){
        contacts.set(b.id,{id:b.id,type:b.type,at:g.time,x:b.x,z:b.z})
      }
    }
    const intel=t.intel={contacts:[...contacts.values()],seenAt:null,sources:[],air:0,tanks:0,infantry:0,aa:0}
    for(const c of intel.contacts){
      intel.seenAt=Math.max(intel.seenAt,c.at)
      if(isSource(c.type))intel.sources.push(c.id)
      else if(defs[c.type].air)intel.air++
      else if(armor(c.type))intel.tanks++
      else if(infantry.includes(c.type))intel.infantry++
      else if(defs[c.type].flak)intel.aa++
    }
    // Un dron de la flota hace una pasada por el borde de la capital inicial.
    // No se crean unidades especiales ni se conoce de antemano la red rival.
    const scout=all.find(u=>u.id===t.scoutId&&u.type==='drone'&&u.hp>0)
    if(scout&&scout.task!=='attack'){
      if(scout.task==='move'&&!t.dark&&scout.hp>=.65*scout.maxHp&&g.time<t.nextScout)return
      assign(scout,'move',null,{...base.post})
    }
    t.scoutId=null
    if(t.dark||atPeace(i,0)||g.time<(t.nextScout||0)||t.wave-g.time<21||g.weather.fog>.65)return
    const drone=all.find(u=>u.type==='drone'&&(u.task==='idle'||u.task==='move')&&
      u.hp>=.8*u.maxHp&&dist(u,base)<28)
    if(!drone)return
    t.scoutId=drone.id
    t.nextScout=g.time+(t.personality==='tecnologica'?46:78)
    assign(drone,'move',null,{x:bases[0].x+17,z:bases[0].z+(i===1?-5:5)})
  }
  function vehiclePlan(t,isolated,hasDrone,fallback) {
    const {aa,tanks,air,infantry}=t.intel
    const auto=t.tech.includes('auto'),flight=t.tech.includes('flight')
    // Cruzar por aire es indispensable si se derrumbó el último puente.
    if(!isolated&&aa)return 'tank'
    if(auto&&!hasDrone&&!t.nextScout)return 'drone'
    if(air>tanks+infantry&&auto)return 'drone'
    if(flight&&(tanks+infantry>=2||t.personality==='tecnologica'))return 'heli'
    return fallback
  }
  // Sin punto de reunión, las tropas quedaban en la salida de la fábrica y
  // tapaban el paso de los obreros. Cada una conserva su puesto en la formación.
  function muster(army,post) {
    const taken=new Set(army.map(u=>u.post))
    for(const u of army) {
      if(u.task!=='idle') continue
      for(let n=0;u.post==null&&n<16;n++) if(!taken.has(n)) {
        u.post=n
        taken.add(n)
      }
      if(u.post==null) continue
      const p=nearestOpen(grid,{x:post.x+(u.post%4-1.5)*2.8,z:post.z+(Math.floor(u.post/4)-1)*2.8})
      if(dist(u,p)>2) assign(u,'move',null,p)
    }
  }
  // Vida por daño sostenido. round reparte attackPower entre los tiros de una
  // ráfaga y la recarga empieza en el primero: contar cada tiro duplicaría daño.
  const force=list=>list.reduce((n,e)=>{
    const d=defs[e.type],t=teams[e.team]
    return n+Math.max(0,e.hp)/resistance(e)*attackPower(e.type,t,e)*reloadRate(e,d,t)/d.delay
  },0)
  // La antiaérea no cuenta: no frena un ataque por tierra.
  const guards=(p,reach)=>entities.filter(b=>b.team===0&&b.hp>0&&b.progress===1&&defs[b.type].hit&&!defs[b.type].flak&&dist(b,p)<reach)
  // El edificio de Austral con menos defensa alrededor. A igual defensa, el más cercano.
  function weakSpot(from){
    let best=null,min=Infinity
    for(const b of entities){
      if(b.team!==0||b.hp<=0||b.progress<1||b.type==='mine'||defs[b.type].unit||defs[b.type].hit)continue
      const score=force(guards(b,13))+dist(b,from)*20
      if(score<min){min=score;best=b}
    }
    return best
  }
  // Una oleada que perdió la mitad de su vida ante defensores más fuertes vuelve a su
  // puesto. La siguiente cambia de blanco. La capital sola no la hace retroceder.
  function review(i,t,base,army){
    if(!t.raid)return
    const out=army.filter(u=>t.raid.ids.includes(u.id))
    const fighting=out.filter(u=>u.task==='attack')
    if(!fighting.length){
      if(!out.length)t.repelled=true
      t.raid=null
      return
    }
    const p={x:0,z:0}
    for(const u of fighting){p.x+=u.x/fighting.length;p.z+=u.z/fighting.length}
    const health=fighting.reduce((n,u)=>n+u.hp,0)/t.raid.hp
    const strategy=personalities[t.personality]
    if(health>=(strategy?.retreat??.5)&&(!strategy||health>=.9))return
    const resistance=force(guards(p,16).filter(b=>b.type!=='hq')),strength=force(fighting)
    if(resistance<=strength||health>=(strategy?.retreat??.5)&&resistance<3*strength)return
    const home=nearestOpen(grid,base.post)
    const back=fighting.filter(u=>!detached(u,home))
    if(!back.length)return
    for(const u of back)assign(u,'move',null,defs[u.type].air?{...base.post}:{...home})
    // Hasta dos blindados cubren la retirada con humo, del lado de quien los persigue.
    let cloaks=0
    for(const u of back) {
      if(cloaks>1||u.type!=='tank'||g.time<(u.smokeAt||0)) continue
      const foe=nearest(u,b=>b.team===0&&defs[b.type].hit&&!defs[b.type].flak&&dist(u,b)<smokeRules.sight)
      if(!foe) continue
      const d=dist(u,foe)||1,k=Math.min(smokeRules.ahead,d/2)/d,spot={x:u.x+(foe.x-u.x)*k,z:u.z+(foe.z-u.z)*k}
      if(covered(spot)) continue
      puff(u,spot.x,spot.z)
      cloaks++
    }
    t.repelled=true
    t.raid=null
    t.wave=Math.min(t.wave,g.time+(levels[g.level].regroup??Infinity))
    emit('retreat',{...p,team:i,id:0})
  }
  // Si Austral pierde de golpe más de la mitad de un ejército importante, atacan antes.
  function seize(i,t,base,every){
    const now=force(entities.filter(b=>b.team===0&&defs[b.type].unit&&defs[b.type].hit))
    t.seen=Math.max((t.seen||0)*.985,now)
    if(t.dark||t.seen<14000||now>t.seen*.45||g.time<(t.counterAt||0)||t.wave<g.time+30)return
    t.wave=g.time+15
    t.counterAt=g.time+every
    emit('counter',{x:base.x,z:base.z,team:i,id:0})
  }
  // Un equipo de mineros explota vetas nuevas mientras el resto sostiene
  // el suministro original. No se cambian de pozo hasta terminar el actual.
  function mineReserves(i,base,workers,limit){
    const occupied=workers.filter(w=>w.task==='gather'&&byId.get(w.target)?.foundBy===i)
    if(occupied.length>=limit)return
    const deposits=entities.filter(v=>v.foundBy===i&&v.amount>0&&!hot(v)&&dist(base,v)<40)
    for(const v of deposits){
      if(occupied.some(w=>w.target===v.id))continue
      const w=workers.find(u=>u.task==='idle'&&!detached(u,v))||
        workers.find(u=>u.task==='gather'&&u.resource===v.type&&!occupied.includes(u)&&!detached(u,v))
      if(!w)continue
      w.resource=v.type
      assign(w,'gather',v)
      occupied.push(w)
      if(occupied.length>=limit)break
    }
  }
  // Un rival en combate deja expuesto otro frente. Cada ventana se aprovecha una vez.
  function response(i,t,base,threat,every){
    if(t.dark||!levels[g.level].counter)return
    if(t.personality==='defensiva'&&threat){
      t.lastAlarm=g.time
      return
    }
    if(threat||g.time<(t.counterAt||0)||t.wave<=g.time+18)return
    if(t.personality==='defensiva'&&g.time-(t.lastAlarm??-100)<10){
      delete t.lastAlarm
    }else if(t.personality==='oportunista'){
      const other=teams[3-i].raid
      if(!other||!other.ids.some(id=>{
        const u=byId.get(id)
        return u&&dist(u,bases[0])<26&&g.time-(u.hitAt??-10)<6
      }))return
      t.opening=g.time+32
    }else return
    t.wave=g.time+12
    t.counterAt=g.time+every
    emit('counter',{x:base.x,z:base.z,team:i,id:0})
  }
  function objective(t,base){
    const capital=entities.find(b=>b.team===0&&b.type==='hq'&&b.hp>0)
    if(t.wrath)return capital
    if(!t.personality)return t.repelled&&weakSpot(base)||capital
    // Solo se desvían de la capital hacia instalaciones vistas recientemente.
    const contacts=t.intel?.contacts||[]
    const observed=contacts.map(c=>byId.get(c.id)).filter(b=>b?.team===0&&b.hp>0&&b.progress===1&&
      !defs[b.type].unit&&b.type!=='mine'&&b.type!=='hq')
    const opportunist=t.personality==='oportunista'
    const energy=t.personality==='tecnologica'||teams[0].sources===1||opportunist||t.repelled
    const raidIndustry=t.lastPlan&&!t.lastDiversion&&['militarista','expansionista','oportunista'].includes(t.personality)
    const candidates=observed.filter(b=>energy&&isSource(b.type)||t.repelled||opportunist&&g.time<t.opening||
      raidIndustry&&['barracks','factory','lab'].includes(b.type))
    // Alternar con la capital evita insistir para siempre sobre defensas reparadas.
    if(!candidates.length||t.lastDiversion&&!t.repelled)return capital
    const risk=b=>contacts.reduce((sum,c)=>{
      const d=defs[c.type]
      return sum+(d?.hit&&!d.flak&&dist(c,b)<14?d.hit/d.delay:0)
    },0)+dist(b,base)*.1+b.hp/100-(isSource(b.type)?24:0)
    return candidates.sort((a,b)=>risk(a)-risk(b))[0]
  }
  function manage(i) {
    const {every,army:[start,pace,most],group,counter,mines:field,mortars:[since,gap,limit]}=levels[g.level]
    const t=teams[i],base=bases[i],all=entities.filter(e=>e.team===i)
    const peaceful=atPeace(0,i)
    const of=type=>all.filter(e=>e.type===type)
    const hq=of('hq')[0],workers=of('worker'), lab=of('lab')[0]
    const architect=of('architect')[0],engineer=of('engineer')[0]
    if(!hq) return
    const profile=personalities[t.personality],fortify=t.personality==='defensiva'
    const expansion=t.personality==='expansionista'
    const explore=t.personality&&!t.dark&&(expansion||g.time>=150)
    if(!hq.queue.length) {
      if(!architect&&workers.length>=2) train(hq.id,'architect')
      else if(!engineer&&workers.length>=2) train(hq.id,'engineer')
      else if(workers.length<5) train(hq.id,'worker')
      else if(explore){
        if(!of('geologist').length&&!fullSurvey(i)&&t.metal>=defs.geologist.metal+(expansion?0:75))train(hq.id,'geologist')
        else if(expansion&&workers.length<7&&t.metal>=defs.worker.metal+70)train(hq.id,'worker')
      }
    }
    if(explore&&t.lastFind)mineReserves(i,base,workers,expansion?2:1)
    for(const w of workers) if(w.task==='idle') {
      w.resource=workers.filter(u=>u.task==='gather'&&u.resource==='crystal').length<2&&workers.length>=3?'crystal':'metal'
      gatherAgain(w)
    }
    // Sin red no hay obras nuevas: el apagón rival no se revierte.
    const need=t.dark?null:!of('factory').length?'factory':
      t.demand+12>t.power&&g.time>=(t.noPower||0)?'wind':
      fortify&&!of('turret').length?'turret':!lab?'lab':!of('turret').length?'turret':
      !of('tower').length?'tower':fortify&&of('turret').length<3?'turret':
      profile&&t.intel?.air>=3&&of('tower').length<2?'tower':null
    const w=defense(need)?engineer:architect
    if(need&&g.time>=t.nextBuild&&w&&!all.some(b=>b.progress<1)) {
      for(let j=0;j<32;j++){
        const a=j*2.4+2.8,r=9+j*.25
        if(!build(w.id,need,base.x+r*Math.cos(a),base.z+r*Math.sin(a))) {
          t.nextBuild=g.time+19
          break
        }
      }
    }
    if(field&&!peaceful&&!t.dark&&g.time>=(t.nextMine||0)&&t.metal>=160&&engineer&&engineer.task!=='build'&&mines(i)<field[0]&&(t.laid||0)<field[1]&&!all.some(b=>b.progress<1)
      &&entities.filter(b=>b.team===0&&armor(b.type)).length>=5) {
      t.nextMine=g.time+20
      // Sobre el camino que une las dos capitales, antes de la distancia de tiro.
      const road=route(grid,nearestOpen(grid,base),nearestOpen(grid,bases[0]),false)
      for(let j=0;j<8;j++){
        const p=road[8+2*((mines(i)+j)%8)]
        if(p&&!build(engineer.id,'mine',p.x,p.z)) {
          t.laid=(t.laid||0)+1
          break
        }
      }
    }
    if(lab&&lab.progress===1&&!lab.queue.length) {
      const key=(profile?.tech||['auto','grid','weapons','flight','shield','advanced']).find(k=>!t.tech.includes(k))
      if(key) research(lab.id,key)
    }
    if(t.personality)reconnaissance(i,t,base,all)
    // Antes de eso Austral no llega a tener laboratorio y Automatización para responder.
    if(g.time>=levels[g.level].hijack)operations.autoHijack(i)
    const roster=all.filter(b=>defs[b.type].unit&&defs[b.type].hit&&!defs[b.type].raid)
    const army=teams[0].spy?.hack?.team===i?roster.filter(u=>!operations.diverted(u)):roster
    const isolated=delta&&!openBridges.size
    const armyCap=Math.min(most,start+Math.floor(g.time/pace))+(isolated?3:0)
    // Los morteros son apoyo: no ocupan el lugar de un blindado en el ejército ni en la oleada.
    const line=roster.filter(b=>!defs[b.type].splash)
    const room=armyCap-line.length-all.reduce((n,b)=>n+b.queue.filter(q=>defs[q.key]?.hit&&!defs[q.key].splash).length,0)
    // El complejo es más rápido y deja el centro libre para los civiles.
    // En un apagón solo el centro puede seguir entrenando con su generador.
    const school=all.find(b=>b.type==='barracks'&&b.hp>0&&b.progress===1&&rateOf(b)&&!b.queue.length)
      ||(!hq.queue.length&&hq)
    const planned=key=>of(key).length+all.reduce((n,b)=>n+b.queue.filter(q=>q.key===key).length,0)
    // En el Delta priorizá la economía para aviación por si se cortan los puentes.
    // En tierra firme la infantería puede salir en paralelo con el quinto minero.
    const economyReady=workers.length>=5||!delta&&planned('worker')>=5
    // La tecnológica deja una plaza al primer explorador. Si tarda demasiado
    // el laboratorio, la libera antes de salir o al tener que defenderse.
    const reserveScout=t.personality==='tecnologica'&&!planned('drone')&&!t.nextScout&&
      !t.dark&&g.time<t.wave-25&&!t.intel.contacts.some(c=>dist(base,c)<22)
    const recruit=!!school&&room>Number(reserveScout)&&economyReady&&planned('soldier')<(i===1?2:1)
      &&!train(school.id,'soldier')
    // Llegan cuando ya hay quien los cubra.
    if(!isolated&&school&&!school.queue.length&&workers.length>=5&&
      planned('gunner')+planned('cluster')<Math.min(limit,Math.floor(line.length/3),Math.floor((g.time-since)/gap)+1)) {
      // Con Armamento I, los rivales con personalidad alternan el racimo con el mortero común.
      const racimo=profile&&planned('cluster')<planned('gunner')&&!train(school.id,'cluster')
      if(!racimo) train(school.id,'gunner')
    }
    // Un lanzador es apoyo caro: no ocupa plazas del ejército y espera a que haya quien lo cubra.
    // Las partidas clásicas, sin personalidad, conservan su ejército.
    if(profile&&!isolated&&!t.dark&&line.length>=4&&planned('tomahawk')<levels[g.level].launchers) {
      const factory=of('factory').find(b=>b.progress===1&&!b.queue.length)
      if(factory) train(factory.id,'tomahawk')
    }
    for(const factory of of('factory')) if(!factory.queue.length&&room>Number(recruit)) {
      if(isolated&&!t.tech.includes('auto'))continue
      if(reserveScout&&!t.tech.includes('auto')&&room-Number(recruit)===1)continue
      const fallback=isolated?(t.tech.includes('flight')?'heli':'drone'):line.length%3===2&&t.tech.includes('flight')?'heli':
        line.length%3===1&&t.tech.includes('auto')?'drone':'tank'
      const key=t.personality?vehiclePlan(t,isolated,planned('drone'),fallback):fallback
      train(factory.id,key)
    }
    if(!peaceful){
      airdrop(i,t,base)
      review(i,t,base,army)
      if(counter)seize(i,t,base,every)
    }
    // En la neblina ven venir los ataques más tarde, salvo que ya les estén pegando.
    const alarm=22*(all.some(b=>g.time-(b.hitAt??-9)<3)?1:1-(1-fogRules.guard)*g.weather.fog)
    const threat=nearest(base,b=>b.team>=0&&b.team!==i&&b.type!=='mine'&&!atPeace(i,b.team)&&dist(b,base)<alarm&&
      (!profile||!veil(base,b)||all.some(u=>defs[u.type].hit&&dist(u,b)<16&&!veil(u,b))))
    // Los rivales solo usan 'move' para ir a su puesto, así que siguen disponibles.
    // Las muy dañadas solo defienden: esperan reparación antes de volver a salir.
    if(profile&&!peaceful)response(i,t,base,threat,every)
    const ready=army.filter(b=>(b.task==='idle'||b.task==='move')&&(threat||b.id!==t.scoutId)&&(!isolated||threat||defs[b.type].air)&&(threat||b.hp>=b.maxHp*.4))
    const front=ready.filter(b=>!defs[b.type].splash)
    if(threat) ready.forEach(u=>{if(!lobbed(defs[u.type])||!defs[threat.type].air)assign(u,'attack',threat)})
    // Una ciudad a oscuras no puede reponer bajas: se repliega a defender.
    else if(!peaceful&&!t.dark&&g.time>=t.wave&&front.length>=(isolated?1:3)) {
      const target=objective(t,base)
      if(!target)return
      if(profile)t.lastDiversion=target.type!=='hq'
      // Conservá una escolta de infantería aun en las primeras oleadas pequeñas.
      const infantry=front.findIndex(u=>u.type==='soldier')
      if(infantry>1) front.splice(1,0,front.splice(infantry,1)[0])
      const reserve=fortify&&!isolated?1:0
      const quota=group[2]+Number(t.personality==='militarista')+Math.max(0,Math.floor((g.time-100)/group[0]))
      const wave=front.slice(0,t.wrath?front.length:Math.min(front.length-reserve,group[1],quota))
      // Los morteros acompañan a la oleada y nunca salen solos.
      wave.push(...ready.filter(u=>defs[u.type].splash))
      t.raid={ids:wave.map(u=>u.id),hp:wave.reduce((n,u)=>n+u.hp,0)}
      if(profile)t.raid.target=target.id
      if(profile||pampa){
        const plan=planRaid({team:t,base,target,wave,defs,bridges:openBridges,seed:noise})
        t.lastPlan=plan
        t.raid.target=target.id
        deployRaid(t.raid,plan,wave,target)
        const label={direct:'Avance directo',flank:'Flanqueo',split:'Ofensiva en dos frentes'}[plan.mode]
        history.note(i,label+' · '+defs[target.type].name+' · '+wave.length+' unidades')
      }else{
        // Compatibilidad con las partidas clásicas sin personalidad.
        const routes=[...openBridges]
        const n=t.front??(i===1?0:routes.length-1)
        const z=(cordillera||delta)&&routes.length?routes[n%routes.length]:null
        for(const u of wave){
          assign(u,'attack',target)
          if(z==null)continue
          crossingOrder(u,z,target)
          if(u.via&&z!==target.z)u.via.flank=nearestOpen(grid,{x:target.x+3,z:target.z+Math.sign(z-target.z)*27})
        }
        if(z!=null)t.front=(n+1)%routes.length
        history.note(i,'Ofensiva · '+wave.length+' unidades')
      }
      t.repelled=false
      t.wrath=false
      t.wave=g.time+Math.round(every*(profile?.pace??1))
    }
    muster(t.scoutId?army.filter(u=>u.id!==t.scoutId):army,base.post)
  }
  function deployRaid(raid,plan,wave,target){
    const split=plan.mode==='split'
    if(split)raid.crossings=[plan.primary,plan.secondary]
    // Una vanguardia terrestre por columna. Los morteros y aviones van detrás.
    const front=wave.filter(u=>!defs[u.type].air&&!defs[u.type].splash&&u.x>river(u.z))
    const units=front.concat(wave.filter(u=>!front.includes(u)))
    for(const [index,u] of units.entries()){
      assign(u,'attack',target)
      const second=split&&index%2===1
      const z=second?plan.secondary:plan.primary
      if(z!=null)crossingOrder(u,z,target)
      if(plan.mode==='direct')continue
      const side=split?(second?1:-1)*Math.sign(plan.secondary-plan.primary):plan.side
      const flank=nearestOpen(grid,{x:Math.max(3,target.x-5),z:Math.max(3,Math.min(size-3,target.z+side*17))})
      if(defs[u.type].air)u.via=flank
      else if(u.via)u.via.flank=flank
      else if(u.x<river(u.z)&&target.x<river(target.z))u.via=flank
    }
  }
  // Separación suave en el mismo plano, sin empujar hacia celdas bloqueadas.
  function separate(dt) {
    const units=entities.filter(e=>defs[e.type].unit&&e.hp>0&&e.type!=='plane'&&!(e.fall>0))
    for(let i=0;i<units.length;i++) for(let j=i+1;j<units.length;j++) {
      const a=units[i],b=units[j], dx=a.x-b.x,dz=a.z-b.z
      if(Math.abs(dx)>2||Math.abs(dz)>2||defs[a.type].air!==defs[b.type].air||defs[a.type].naval!==defs[b.type].naval) continue
      const d=Math.hypot(dx,dz), min=defs[a.type].air?2:1.52
      if(d>=min)continue
      const step=Math.min(dt*1.4,(min-d)/2)
      for(const u of [a,b]){
        if(u.task==='hold')continue
        const sign=u===a?1:-1
        const x=u.x+sign*step*(d?dx/d:1),z=u.z+sign*step*(d?dz/d:0)
        if(within(x,z)&&(defs[u.type].air||!mapFor(u)[code(x,z)])){u.x=x;u.z=z}
      }
    }
  }
  function cut(at){
    openBridges.delete(at)
    for(let z=at-3;z<=at+3;z++)for(let x=1;x<size;x++)
      if(water(x,z))terrain[code(x,z)]=1
  }
  function collapse(span){
    cut(span.z)
    for(const u of entities){
      const d=defs[u.type]
      if(!d.unit||d.air||d.naval)continue
      if(!(u.fall>0)&&Math.abs(u.z-span.z)<=3.5&&water(u.x,u.z))u.hp=0
      if(u.via?.z===span.z)u.via=null
      if(!openBridges.size&&u.task==='attack'&&u.team>0)assign(u)
    }
    const name=['norte','central','sur'][crossings.indexOf(span.z)]
    emit('alert',span,{text:'Puente '+name+' destruido'+(openBridges.size?'':' · Sólo quedan las vías fluvial y aérea')})
  }
  function step(dt) {
    if(g.winner!==null||!(dt>0)||!Number.isFinite(dt)) return
    if(dt>.1){while(dt>.1&&g.winner===null){step(.1);dt-=.1} if(dt>0) step(dt);return}
    g.time+=dt
    for(let i=1;i<teams.length;i++)if(teams[i].truceUntil<=g.time){
      delete teams[i].truceUntil
      if(teams[i].alive){
        const text='Fin de la tregua con '+(i===1?'Carmín':'Índigo')
        history.note(0,text)
        emit('peaceEnd',{...bases[i],team:i,id:0},{text})
      }
    }
    updateWeather()
    updateTeams()
    if(g.time>=nextAI) {
      nextAI=g.time+2
      for(let i=1;i<=2;i++) if(teams[i].alive) manage(i)
    }
    for(const e of entities) if(e.type==='factory') e.crew=0
    for(const e of entities) if(e.task==='assemble') {
      const shop=byId.get(e.target)
      if(shop&&dist(e,shop)<=radius(shop)+2) shop.crew++
    }
    for(const e of entities) tick(e,dt)
    for(let i=shells.length-1;i>=0;i--) {
      guide(shells[i])
      if(g.time>=shells[i].at) land(shells.splice(i,1)[0])
    }
    for(let i=missiles.length-1;i>=0;i--) if(g.time>=missiles[i].at) detonate(missiles.splice(i,1)[0])
    irradiate(dt)
    thin(dt)
    checkMines()
    separate(dt)
    if(delta)for(const e of entities)if(e.type==='bridge'&&e.hp<=0)collapse(e)
    let rebuild=false,casualties=false
    for(const e of entities) if(e.type==='hq'&&e.hp<=0) {
      teams[e.team].alive=false
      if(e.team===0)g.lossReason='Tu centro cívico fue destruido.'
      else{
        for(const b of entities) if(b.team===e.team) b.hp=0
        emit('alert',e,{text:'Capital rival eliminada'})
      }
    }
    for(let i=entities.length-1;i>=0;i--) {
      const e=entities[i]
      if(e.type==='siren'){
        const capital=entities.find(b=>b.team===e.team&&b.type==='hq')
        e.sounding=e.hp>0&&e.progress===1&&capitalUnderAttack(capital,g.time)
      }
      if(e.task==='board'&&e.hp>0){
        const boat=byId.get(e.target)
        if(!boat||boat.hp<=0||boat.cargo.length>=defs.boat.capacity)assign(e)
        else if(dist(e,boat)<=boardReach){
          assign(e)
          boat.cargo.push(e)
          entities.splice(i,1)
          byId.delete(e.id)
          continue
        }
      }
      if(e.hp>0) continue
      casualties=true
      if(!e.gone&&defs[e.type].unit)history.data.totals[e.team].lost+=1+(e.cargo?.length||0)
      if(e.cargo)for(const u of e.cargo)u.hp=0
      if(!defs[e.type].unit) rebuild=true
      if(e.team>0&&teams[e.team].alive&&isSource(e.type)) {
        teams[e.team].noPower=g.time+powerDelay
        const left=entities.filter(b=>b.team===e.team&&b.hp>0&&isSource(b.type)).length
        if(left) emit('energy',e,{left})
      }
      // Una central terminada que cae en combate contamina lo que la rodea.
      if(e.type==='nuclear'&&e.progress===1&&teams[e.team].alive) {
        contaminate(e,fallout.leak)
        emit('leak',e)
      }
      if(!e.gone&&(e.team>=0||e.type==='bridge')) emit('destroy',e,{kind:e.type,...(e.fall>0?{fall:e.fall}:{}),yaw:e.yaw,time:g.time,from:e.from,progress:e.progress,setup:e.setup})
      if(armor(e.type)||e.type==='worker') clouds.push({x:e.x,z:e.z,r:smokeRules.ember.radius,start:g.time,until:g.time+smokeRules.ember.time,ember:true})
      entities.splice(i,1)
      byId.delete(e.id)
    }
    if(rebuild) refreshGrid()
    if(casualties) updateTeams()
    if(!teams[0].alive) g.winner=-1
    else if(!teams[1].alive&&!teams[2].alive) g.winner=0
    else if(g.mission&&checkMission(g,defs,dt)){
      g.winner=0
      history.note(0,'Objetivo cumplido · '+missions[mapName].name)
    }
    operations.update()
    history.update()
  }
  // La copia incluye el estado interno del clima y de la IA: una partida recuperada
  // sigue exactamente igual que si nunca se hubiera interrumpido.
  function save(){
    const {time,hour,day,weather}=g
    return structuredClone({version:saveVersion,map:mapName,level:g.level,time,hour,day,weather,teams,entities,shells,missiles,zones,clouds,
      mission:g.mission,stats:history.data,bridges:[...openBridges],inner:{sky,before,skyAt,boltAt,noise,counter,revision,nextAI,alertTime}})
  }
  // Las partidas anteriores podían tener camiones: cada uno pasa a ser un minero.
  // Devuelve los pasajeros, que bajan al lado, y el costo de los que estaban en cola.
  function retire(copy){
    const riders=[],gone=new Set()
    for(const e of copy.entities){
      const waiting=e.queue.filter(q=>q.key==='truck').length
      if(waiting){
        e.queue=e.queue.filter(q=>q.key!=='truck')
        copy.teams[e.team].metal+=90*waiting
        copy.teams[e.team].crystal+=5*waiting
      }
      if(e.type!=='truck')continue
      gone.add(e.id)
      for(const u of e.cargo??[])riders.push([e,u])
      const {hp}=defs.worker
      Object.assign(e,{type:'worker',hp:Math.max(1,Math.round(hp*e.hp/e.maxHp)),maxHp:hp,task:'idle',target:null,dest:null,path:[]})
      delete e.cargo
      delete e.hold
    }
    for(const e of copy.entities)if(e.task==='board'&&gone.has(e.target))Object.assign(e,{task:'idle',target:null,path:[]})
    return riders
  }
  // La ausencia de un extremo de patrulla o una escolta dañada no debe
  // inutilizar el resto de una partida. Solo se cancela esa orden.
  function restoreTactic(u){
    const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&within(p.x,p.z,0)
    if(u.formation&&!shapes.includes(u.formation))delete u.formation
    if(!['advance','patrol','hold','escort'].includes(u.task)&&!(u.task==='move'&&u.formation))return
    if(!combatant(u)||!u.path.every(point)||(u.via&&!point(u.via))||
      (u.task!=='hold'&&!point(u.dest))||(u.task!=='escort'&&u.target!=null))return assign(u)
    if(u.task==='patrol'&&(!point(u.patrol?.other)||(u.patrol.viaZ!=null&&!crossings.includes(u.patrol.viaZ))))return assign(u)
    if(u.task==='escort'){
      const guide=byId.get(u.target)
      if(!guide||guide===u||guide.team!==0||!defs[guide.type].unit||!point(u.offset?.from)||
        !Number.isFinite(u.offset.x)||!Number.isFinite(u.offset.z))assign(u)
    }
  }
  // Reemplaza una partida recién creada. Devuelve false, sin tocar nada, si la copia no sirve.
  function load(data){
    const sound=e=>(defs[e?.type]||e?.type==='truck'||e?.type==='house')&&Array.isArray(e.path)&&Array.isArray(e.queue)&&
      [e.id,e.x,e.z,e.hp,e.maxHp,e.progress].every(Number.isFinite)&&(e.cargo??[]).every(sound)
    if(data?.version!==saveVersion||data.map!==mapName||!Number.isFinite(data.time)||data.teams?.length!==3||
      !Array.isArray(data.bridges)||!skies[data.inner?.sky]||!data.entities?.length||!data.entities.every(sound)||!hasCapital(data.entities))return false
    const copy=structuredClone(data)
    // Las viviendas de partidas anteriores pasan a ser complejos militares.
    for(const e of copy.entities)if(e.type==='house')Object.assign(e,{type:'barracks',hp:defs.barracks.hp*e.hp/e.maxHp,maxHp:defs.barracks.hp})
    for(const t of copy.teams)t.cap=maxUnits
    const riders=retire(copy)
    function restoreRank(e){
      if(rankOf(e)>=0){
        e.xp=Number.isFinite(e.xp)?Math.max(0,Math.min(ranks.at(-1).xp,e.xp)):0
        e.kills=Number.isSafeInteger(e.kills)&&e.kills>=0?e.kills:0
      }
      if(e.cargo)for(const u of e.cargo)restoreRank(u)
    }
    for(const e of copy.entities)restoreRank(e)
    ;({sky,before,skyAt,boltAt,noise,counter,nextAI,alertTime}=copy.inner)
    // Las primeras partidas guardadas no tenían dificultad: eran todas normales.
    Object.assign(g,{level:Object.hasOwn(levels,copy.level)?copy.level:'normal',time:copy.time,hour:copy.hour,day:copy.day,weather:{...g.weather,...copy.weather}})
    copy.teams.forEach((t,i)=>{
      if(typeof t.personality!=='string'||!Object.hasOwn(personalities,t.personality))delete t.personality
      // Una partida antigua conserva su IA clásica aunque se hayan elegido
      // perfiles antes de cargarla. Conservar la referencia que usa la interfaz.
      for(const key of ['personality','intel','scoutId','nextScout','opening','lastAlarm','lastDiversion','lastFind','lastPlan']){
        if(!Object.hasOwn(t,key))delete teams[i][key]
      }
      delete t.recovering
      delete t.fell
      Object.assign(teams[i],t)
      restorePact(teams[i],t,g.time)
    })
    entities.splice(0,Infinity,...copy.entities)
    shells.splice(0,Infinity,...(copy.shells??[]))
    // Las partidas anteriores al silo no tienen misiles ni radiación.
    const valid=(list,keys)=>(Array.isArray(list)?list:[]).filter(o=>o&&keys.every(k=>Number.isFinite(o[k])))
    missiles.splice(0,Infinity,...valid(copy.missiles,['x','z','tx','tz','start','at','team','from']))
    zones.splice(0,Infinity,...valid(copy.zones,['x','z','r','start','until']))
    clouds.splice(0,Infinity,...valid(copy.clouds,['x','z','r','start','until']))
    byId.clear()
    for(const e of entities){
      byId.set(e.id,e)
      if(e.rally&&(!rallyMaker(e)||!Number.isInteger(e.rally.x)||!Number.isInteger(e.rally.z)||
        !within(e.rally.x,e.rally.z)))delete e.rally
    }
    for(const e of entities)restoreTactic(e)
    events.length=0
    if(delta)for(const z of crossings)if(!copy.bridges.includes(z))cut(z)
    refreshGrid()
    for(const [truck,u] of riders){
      Object.assign(u,vacant(truck))
      entities.push(u)
      byId.set(u.id,u)
    }
    // Después de rehacer la grilla, para que nadie recalcule un camino vigente.
    revision=copy.inner.revision
    g.mission=restoreMission(copy.mission,mapName)
    history.restore(copy.stats)
    operations.restore(copy.teams[0].spy)
    operations.restoreHijacks(copy.teams)
    return true
  }
  const history=createStats(g,defs,force)
  const operations=createEspionage({g,atPeace,suits,defs,bases,assign,veil,cover,force,emit,history,dist,fogRules,detached})
  g.spy=operations.spy
  g.hijack=(id,owner)=>operations.hijack(0,id,owner)
  g.hijackBlock=id=>operations.hijackBlock(0,byId.get(id))
  bases.forEach(({x,z},i)=>{
    const s=i?-1:1
    spawn('hq',i,x,z)
    spawn('factory',i,x-8,z-5)
    spawn('barracks',i,x+7,z-5)
    spawn('wind',i,x-8,z+5)
    spawn('solar',i,x,z+7)
    const m=spawn('metal',-1,x+(pampa&&i?13:11)*s,z+6)
    const c=spawn('crystal',-1,x+12*s,z-1)
    ;[[i?11:8,i?9:6,m],[11,3,m],[9,-1,c]].forEach(([dx,dz,res])=>{
      const w=spawn('worker',i,x+dx*s,z+dz)
      assign(w,'gather',res)
      w.resource=res.type
    })
    spawn('architect',i,x+4*s,z+7.5)
    spawn('engineer',i,x-8,z-.9)
    spawn('tank',i,x-4,z+4)
    spawn('tank',i,x+4,z+4)
    if(!i) spawn('heli',i,x+3,z-7)
  })
  // Dos yacimientos por margen en cada paso, más reservas en los valles laterales.
  if(delta){
    for(const z of crossings)spawn('bridge',-1,river(z),z)
    const boat=launch()
    for(const dz of [-1,1]){
      spawn('soldier',0,boat.x-3,boat.z+dz)
      spawn('gunner',0,boat.x-5,boat.z+dz)
    }
  }
  const deposits=pampa?pampaDeposits:delta?[
    ...crossings.flatMap(z=>[-1,1].flatMap(side=>[
      [Math.round(river(z))+side*26,z-6],[Math.round(river(z))+side*27,z+7]
    ])),
    [27,29],[36,40],[27,131],[36,120],[44,63],[44,92],[123,72],[123,89],
    [143,20],[143,139],[106,19],[106,142]
  ]:cordillera?[
    ...crossings.flatMap(z=>[-1,1].flatMap(side=>[
      [Math.round(river(z))+side*13,z-6],[Math.round(river(z))+side*14,z+7]
    ])),
    [27,29],[36,40],[27,131],[36,120],[48,69],[48,92],[123,72],[123,89],
    [143,20],[143,139],[106,19],[106,142]
  ]:[[15,22],[28,28],[45,19],[50,71],[26,96],[45,100],[74,10],[87,44],[101,74],[76,108],[104,98],[68,52]]
  for(const [x,z] of deposits) {
    if(!blocked(x,z)&&entities.every(b=>dist({x,z},b)>radius(b)+2))
      spawn(z%2?'crystal':'metal',-1,x,z)
  }
  bases.forEach(({x,z},i)=>spawn('siren',i,x-1,z-7))
  refreshGrid()
  updateTeams()
  history.restore()
  return g
}
