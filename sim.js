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
import {blocked, river, bridge, size, crossings, bases, cordillera, delta, water, halfWidth, shore} from './world.js'
const buildings = ['house','solar','wind','hydro','factory','lab','nuclear']
// Oficios a pie. Cada uno tiene tareas exclusivas.
export const crew = ['worker','architect','engineer']
export const infantry = ['soldier','gunner']
// burst es la cantidad de disparos por ráfaga y gap su separación en segundos.
// hit es el daño de la ráfaga completa: el daño sostenido no depende de burst.
const design = (name, metal, crystal, time, radius, hp, power, desc, extra={}) =>
  ({name,metal,crystal,time,radius,hp,power,desc,...extra})

export const defs = {
  hq:design('Centro cívico',0,0,18,4,1500,20,'Forma personal y aporta 10 plazas. Si cae, un ingeniero puede reconstruirlo gratis mientras quede una fuente terminada.',{options:['worker','architect','engineer','soldier','gunner'],cap:10,range:12.5,hit:15,delay:1.2,burst:3,gap:.15}),
  house:design('Residencia',85,0,8,2,340,-3,'Suma 8 plazas de población.',{cap:8}),
  factory:design('Fábrica',180,30,14,3,660,-18,'Taller de vehículos terrestres y aéreos. Necesita un ingeniero para armarlos.',{options:['tank','truck','drone','heli']}),
  lab:design('Laboratorio',145,55,12,2.5,460,-16,'Investiga mejoras permanentes para toda tu ciudad.'),
  tower:design('Torre de defensa',125,25,9,2,550,-9,'Protege un radio de 13. Su cadencia depende de la red.',{range:13,hit:27,delay:1.25,burst:2,gap:.2}),
  turret:design('Torreta automática',75,10,6,1.45,310,-5,'Defensa cercana. Alcanza 8 y dispara ráfagas de tres tiros. Necesita electricidad.',{range:8,hit:12,delay:.7,burst:3,gap:.09}),
  solar:design('Parque solar',65,0,6,2,240,34,'Genera hasta 34 MW durante el día. Las nubes reducen su aporte.'),
  wind:design('Parque eólico',90,10,8,2,285,24,'Entrega entre 14 y 24 MW, y hasta 35 con temporal.'),
  hydro:design('Hidroeléctrica',180,40,14,2,520,65,delta?'Genera 65 MW constantes. Ubicala en tierra junto a la costa.':'Genera 65 MW constantes. Ubicala junto al río, a 6–10 del eje.'),
  nuclear:design('Central nuclear',290,125,21,2,700,155,'Aporta 155 MW en forma continua.',{requires:'grid'}),
  worker:design('Minero',55,0,6,.8,75,0,'Extrae metal y cristal de los yacimientos.',{unit:true,speed:4.2}),
  architect:design('Arquitecto',70,0,8,.55,80,0,'Levanta edificios y repara estructuras a martillazos. Libre, busca solo qué arreglar.',{unit:true,speed:3.4,options:buildings}),
  engineer:design('Ingeniero',80,0,9,.55,80,0,'Construye torres y torretas. Arma y repara vehículos. Libre, atiende los pedidos.',{unit:true,speed:3.4,options:['tower','turret']}),
  soldier:design('Soldado',45,0,5,.55,90,0,'Infantería ligera. Clic derecho sobre un camión propio para subir.',{unit:true,speed:3,range:5.5,hit:8,delay:.9,burst:3,gap:.1}),
  gunner:design('Artillero',75,10,8,.55,80,0,'Infantería con lanzador. Largo alcance y disparo lento, un 40 % más de daño contra edificios. Viaja en camión.',{unit:true,speed:2.7,range:9.5,hit:26,delay:2.4}),
  truck:design('Camión blindado',90,5,8,.95,220,-2,'Transporta 4 soldados. Si lo destruyen, se pierde la tropa a bordo.',{unit:true,speed:5.6,capacity:4}),
  boat:design('Lancha de desembarco',90,10,0,1.2,240,0,'Transporta 4 soldados o artilleros. Acercala a la costa para embarcar y desembarcar.',{unit:true,naval:true,speed:7.5,capacity:4}),
  bridge:design('Puente',0,0,0,1.75,240,0,'Atacalo para cortar el paso. Al caer se pierde toda unidad terrestre que esté cruzando.'),
  tank:design('Blindado',105,10,10,.8,260,-4,'Resistente. Bonificación contra edificios.',{unit:true,speed:3.45,range:8,hit:24,delay:1.6}),
  heli:design('Helicóptero',145,55,13,.8,175,-7,'Unidad aérea rápida de largo alcance.',{unit:true,air:true,speed:6,range:10,hit:19,delay:1,burst:4,gap:.1,requires:'flight'}),
  drone:design('Dron',65,25,7,.8,92,-3,'Cruza obstáculos y responde con rapidez.',{unit:true,air:true,speed:7,range:6.5,hit:8,delay:.6,burst:2,gap:.1,requires:'auto'}),
  metal:design('Metal',0,0,0,1.6,1,0,'Asigná obreros para extraer metal.'),
  crystal:design('Cristal',0,0,0,1.6,1,0,'Asigná obreros para extraer cristal.')
}
export const techs = {
  grid:{name:'Red inteligente',metal:95,crystal:55,time:17,desc:'Aumenta la generación un 25 % y habilita la central nuclear.'},
  auto:{name:'Automatización',metal:115,crystal:60,time:18,desc:'Aumenta la extracción un 60 % y habilita drones.'},
  flight:{name:'Aeronáutica',metal:160,crystal:95,time:22,requires:'auto',desc:'Habilita la producción de helicópteros.'},
  shield:{name:'Materiales avanzados',metal:190,crystal:110,time:26,requires:'grid',desc:'Aumenta la salud de los vehículos un 35 %, incluidos los que ya tenés.'},
  weapons:{name:'Armamento I',metal:125,crystal:55,time:18,desc:'Aumenta un 20 % el daño de los soldados, vehículos y torres.'},
  advanced:{name:'Armamento II',metal:220,crystal:125,time:28,requires:'weapons',desc:'Eleva al 40 % la bonificación total de daño de los soldados, vehículos y torres.'}
}
// Un rival tarda powerDelay segundos en poder reponer una fuente destruida.
export const sourceDamage=3,darkDamage=3,powerDelay=90
export const isSource=type=>type!=='hq'&&defs[type].power>0
export function attackPower(type,team) {
  const hit=defs[type].hit||0
  if(type==='hq'||!team) return hit
  return hit*(team.tech.includes('advanced')?1.4:team.tech.includes('weapons')?1.2:1)
}
const vehicle=type=>defs[type].unit&&!crew.includes(type)&&!infantry.includes(type)
const defense=type=>type==='tower'||type==='turret'
// Clima. El cielo despejado conserva los valores de referencia de la red eléctrica.
export const skies={
  despejado:{cloud:0,rain:0,wind:.35,next:['nublado','viento']},
  nublado:{cloud:.6,rain:0,wind:.5,next:['lluvia','lluvia','viento','despejado']},
  viento:{cloud:.25,rain:0,wind:1,next:['nublado','despejado','lluvia']},
  lluvia:{cloud:.85,rain:.55,wind:.55,next:['tormenta','tormenta','tormenta','nublado']},
  tormenta:{cloud:1,rain:1,wind:.95,next:['lluvia','nublado']}
}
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
  const entities=[], events=[], byId=new Map()
  const teams=bases.map((b,i)=>({
    metal:365,crystal:125,power:0,demand:0,pop:0,cap:0,tech:[],alive:true,
    wave:(i===1?115:185)-(cordillera?10:0), nextBuild:15+i*9, reserved:0
  }))
  // Las órdenes de interfaz solo operan sobre el equipo local. Los rivales
  // llaman las mismas reglas de costo, proximidad y tiempo desde manage().
  const local=action=>(id,...args)=>byId.get(id)?.team===0?action(id,...args):'Seleccioná una entidad propia'
  teams[0].recovering=false
  const g={entities,teams,events,time:0,hour:9,day:1,winner:null,lossReason:'',step,order,buyBoat,
    weather:{kind:'despejado',cloud:0,rain:0,wind:.35},
    build:local(build),canBuild:local(canBuild),train:local(train),research:local(research),unload:local(unload),
    needs:(key,id)=>needs(0,key,id),recruit:(key,n,id)=>recruit(0,key,n,id)}
  function emit(type,e,extra={}) {
    events.push({type,x:e.x,z:e.z,team:e.team,fromId:e.id,...extra})
    if(events.length>256) events.shift()
  }
  function refreshGrid() {
    grid.set(terrain)
    revision++
    for(const e of entities) {
      if(defs[e.type].unit||e.type==='bridge') continue
      const r=radius(e)+.48
      for(let x=Math.ceil(e.x-r);x<=e.x+r;x++) for(let z=Math.ceil(e.z-r);z<=e.z+r;z++)
        if(within(x,z)&&dist(e,{x,z})<r) grid[code(x,z)]=1
    }
  }
  function spawn(type,team,x,z,progress=1) {
    const d=defs[type]
    const maxHp=Math.round(d.hp*(vehicle(type)&&teams[team].tech.includes('shield')?1.35:1))
    const e={id:counter++,type,team,x,z,yaw:0,hp:maxHp*(progress||.15),maxHp,progress,
      queue:[],task:'idle',target:null,path:[],cool:0,repath:0}
    if(team===-1&&type!=='bridge') e.amount=type==='metal'?3900:2200
    if(d.capacity) e.cargo=[]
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
    for(const p of ['cloud','rain','wind']) w[p]=skies[before][p]+(skies[sky][p]-skies[before][p])*k
    if(w.rain>.8&&g.time>=boltAt) {
      if(boltAt) emit('lightning',{x:20+(size-40)*random(),z:20+(size-40)*random(),team:-1,id:0})
      boltAt=g.time+7+8*random()
    }
  }
  function updateTeams() {
    g.hour=(9+g.time/10)%24
    g.day=Math.min(1,Math.max(0,Math.sin((g.hour-6)*Math.PI/12)*2))
    teams.forEach(t=>{t.power=t.demand=t.pop=t.cap=t.reserved=t.sources=0})
    for(const e of entities) {
      if(e.team>=0&&e.hp>0&&isSource(e.type)) teams[e.team].sources++
      if(e.team<0 || e.progress<1 || e.hp<=0) continue
      const d=defs[e.type], t=teams[e.team]
      if(d.unit) t.pop+=1+(e.cargo?.length||0)
      t.reserved+=e.type==='lab'?0:e.queue.length
      t.cap+=d.cap||0
      e.mw=e.type==='solar'?g.day*d.power*(1-.6*g.weather.cloud):
        e.type==='wind'?19+5*Math.sin(g.time*.12)+17*(g.weather.wind-.35):d.power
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
      t.cap=Math.min(t.cap,64)
      t.power=Math.round(t.power)
      t.rate=t.dark?0:Math.max(.2,Math.min(1,t.power/Math.max(1,t.demand)))
    })
  }
  // El centro cívico tiene generador propio: en un apagón funciona al mínimo.
  const rateOf=e=>e.type==='hq'?Math.max(.2,teams[e.team].rate):teams[e.team].rate
  const nearest=(a,filter)=>{
    let best=null,min=Infinity
    for(const b of entities) {
      if(b.hp<=0||!filter(b)) continue
      const d=dist(a,b)
      if(d<min){best=b;min=d}
    }
    return best
  }
  function check(e,d) {
    if(!e||!d||e.team<0||g.winner!==null||e.hp<=0||e.progress<1) return 'Selección no disponible'
    const t=teams[e.team]
    if(d.requires&&!t.tech.includes(d.requires)) return 'Requiere '+techs[d.requires].name
    if(t.metal<d.metal) return 'Falta metal'
    if(t.crystal<d.crystal) return 'Falta cristal'
  }
  function pay(t,d){t.metal-=d.metal;t.crystal-=d.crystal}
  function canBuild(id,type,x,z) {
    const e=byId.get(id),d=defs[type]
    if(type==='hq'){
      if(e?.type!=='engineer'||e.team!==0)return 'Seleccioná un ingeniero'
      if(!teams[0].recovering||entities.some(v=>v.team===0&&v.type==='hq'))return 'Ya hay un centro cívico o una obra en marcha'
    }else if(!defs[e?.type]?.unit||!defs[e.type].options?.includes(type)) return defense(type)?'Las defensas las arma un ingeniero':'Seleccioná un arquitecto'
    const err=check(e,d)
    if(err) return err
    const r=d.radius
    if(!within(x,z,r+1)) return 'Fuera del mapa'
    if(bridge(z)&&Math.abs(x-river(z))<(delta?halfWidth(z)+2:7)+r) return 'Dejá libre el puente'
    if(type==='hydro'&&(delta?shore(x,z)>6:Math.abs(x-river(z))>10||Math.abs(x-river(z))<6)) return 'La hidroeléctrica debe estar en la orilla'
    if(blocked(x,z)) return 'Terreno inaccesible'
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r
      if(blocked(px,pz)||delta&&water(px,pz)) return 'Terreno inaccesible'
    }
    if(entities.some(b=>!defs[b.type].air && dist({x,z},b)<r+radius(b)+.5)) return 'Lugar ocupado'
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
      if(!d.unit||!defs[e.type].options?.includes(key)) return 'Producción incompatible'
      if(t.pop+t.reserved>=t.cap) return t.cap>=64?'Límite de 64 unidades':'Sin plazas. Construí una residencia'
    }
    if(e.queue.length>=5) return 'Cola llena'
    pay(t,d)
    e.queue.push({key,progress:0,tech})
    if(!tech) t.reserved++
  }
  const makers=(team,key,id)=>entities.filter(e=>e.team===team&&e.hp>0&&defs[e.type].options?.includes(key)
    &&!defs[e.type].unit&&(id==null||e.id===id))
  // Todo lo que falta para pedir una unidad u obra. soft indica que el pedido entra pero queda en espera.
  function needs(team,key,id) {
    const d=defs[key],t=teams[team],list=[]
    const add=(id,short,text,soft=false)=>list.push({id,short,text,soft})
    const own=type=>entities.filter(e=>e.team===team&&e.type===type)
    if(d.unit) {
      const all=makers(team,key,id),ready=all.filter(e=>e.progress===1)
      const shop=defs.hq.options.includes(key)?'hq':'factory'
      if(!ready.length) add('maker',all.length?defs[shop].name+' en obra':'Sin '+defs[shop].name.toLowerCase(),
        shop==='hq'?(all.length?'Esperá a que termine el centro cívico':'Reconstruí el centro cívico con un ingeniero'):
          all.length?'Esperá a que termine la fábrica':'Construí una fábrica con el arquitecto')
      else if(ready.every(e=>e.queue.length>=5)) add('queue','Cola llena','La cola está llena: esperá a que salga una unidad')
      if(shop==='factory'&&!own('engineer').length) add('engineer','Sin ingeniero','Formá un ingeniero en el centro cívico para armar vehículos',true)
      if(shop==='factory'&&t.dark) add('power','Sin energía','Construí una fuente de energía',true)
      if(t.pop+t.reserved>=t.cap) add('room','Sin plazas',t.cap>=64?'Llegaste al límite de 64 unidades':'Construí una vivienda para sumar 8 plazas')
    }
    if(d.requires&&!t.tech.includes(d.requires)) {
      const steps=[]
      for(let k=d.requires;k&&!t.tech.includes(k);k=techs[k].requires) steps.unshift(techs[k].name)
      add('tech',techs[d.requires].name,(own('lab').some(e=>e.progress===1)?'Investigá ':'Construí un laboratorio e investigá ')+steps.join(' y después '))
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
  function produce(e,dt) {
    const q=e.queue[0],t=teams[e.team]
    // Los vehículos se arman a mano: sin ingeniero en el taller, el pedido espera.
    if(e.type==='factory') {
      if(!e.crew) return
      dt*=1.25+.35*(Math.min(3,e.crew)-1)
    }
    const d=q.tech?techs[q.key]:defs[q.key]
    q.progress+=dt*rateOf(e)/d.time
    if(q.progress<1) return
    if(q.tech) {
      t.tech.push(q.key)
      if(q.key==='shield') for(const b of entities) {
        if(b.team!==e.team||!vehicle(b.type)||b.hp<=0) continue
        b.maxHp=Math.round(b.maxHp*1.35)
        b.hp=Math.min(b.maxHp,b.hp*1.35)
      }
    } else {
      if(t.pop>=t.cap){q.progress=1;return}
      const p=vacant({x:e.x,z:e.z+radius(e)+1.5})
      spawn(q.key,e.team,p.x,p.z)
      t.pop++
    }
    e.queue.shift()
    emit('complete',e,{text:d.name+' · Listo',voice:q.tech?'tech':d.air?'air':'ready'})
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
    if(t.pop+t.reserved>=t.cap)return 'Sin plazas. Construí una residencia'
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
    u.task=task
    u.swing=0
    u.target=target?.id??null
    u.dest=dest
    u.path=[]
    u.repath=0
    if(u.via) u.via=null
  }
  // El punto intermedio está dentro del puente, hacia la orilla de salida.
  // La orden conserva su destino o blanco, incluso al recalcular el camino.
  function crossingOrder(u,z,goal) {
    if(!(cordillera||delta)||defs[u.type].air||defs[u.type].naval||!openBridges.has(z)||!goal)return
    const side=Math.sign(goal.x-river(goal.z))
    if(side*(u.x-river(u.z))>=0)return
    u.via={x:Math.round(river(z))+side*(delta?halfWidth(z)+1:4),z}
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
  const boardReach=v=>v.type==='boat'?3:2
  // Los pasajeros no participan de los disparos, la selección ni la separación.
  // Se conserva el objeto original para mantener su vida e identidad.
  function unload(id) {
    const truck=byId.get(id)
    if(g.winner!==null) return 'Partida terminada'
    if(!truck.cargo) return delta?'Seleccioná un transporte':'Seleccioná un camión'
    if(!truck.cargo.length) return 'No hay soldados a bordo'
    // Buscamos casillas contiguas y transitables, sin saltar orillas ni edificios.
    const dock=truck.type==='boat'?landing(truck):truck
    if(!dock)return 'Acercá la lancha a una costa libre, fuera del puente'
    const cells=[code(dock.x,dock.z)],seen=new Set(cells),spots=[]
    for(let i=0;i<cells.length&&spots.length<truck.cargo.length;i++){
      const cell=cells[i],p=decode(cell)
      if(!entities.some(b=>defs[b.type].unit&&!defs[b.type].air&&dist(b,p)<1.5)
        &&!spots.some(b=>dist(b,p)<1.5)) spots.push(p)
      for(const k of [cell-1,cell+1,cell-N,cell+N]){
        if(seen.has(k)||grid[k]||dist(decode(k),truck)>5)continue
        if(truck.type==='boat'&&water(k%N,Math.floor(k/N)))continue
        seen.add(k)
        cells.push(k)
      }
    }
    if(spots.length<truck.cargo.length)return 'Buscá espacio libre para desembarcar'
    assign(truck)
    for(const u of entities)if(u.task==='board'&&u.target===id)assign(u)
    for(const u of truck.cargo){
      Object.assign(u,spots.pop())
      byId.set(u.id,u)
      entities.push(u)
    }
    truck.cargo.length=0
  }
  function order(ids,x,z,targetId,viaZ) {
    if(g.winner!==null) return 'Partida terminada'
    const target=byId.get(targetId)
    const units=ids.map(id=>byId.get(id)).filter(u=>u&&defs[u.type].unit&&u.team===0)
    if(!units.length) return 'Seleccioná unidades'
    if(x!=null&&z!=null&&target?.cargo&&target.team===0){
      const soldiers=units.filter(u=>infantry.includes(u.type))
      if(soldiers.length){
        const dock=target.type==='boat'?landing(target):target
        if(!dock)return 'Acercá la lancha a una costa libre, fuera del puente'
        const nearby=soldiers.filter(u=>!detached(u,dock))
        if(!nearby.length)return 'La infantería debe estar en la misma costa'
        const waiting=entities.filter(u=>u.task==='board'&&u.target===target.id&&!soldiers.includes(u))
        const free=defs[target.type].capacity-target.cargo.length-waiting.length
        if(free<=0)return 'Transporte completo'
        assign(target)
        for(const u of nearby.slice(0,free))assign(u,'board',target)
        return
      }
    }
    let n=0
    const cols=Math.ceil(Math.sqrt(units.length))
    for(const u of units) {
      // Quien recibe una orden de traslado o de detención se queda ahí hasta la próxima.
      u.hold=false
      const job=craft(u,target)
      if(x==null||z==null) {
        assign(u)
        u.hold=true
      }
      else if(u.type==='worker'&&target?.amount>0) assign(u,'gather',target)
      else if(job) assign(u,job,target)
      else if(defs[u.type].hit&&(target?.team>0||target?.type==='bridge')) assign(u,'attack',target)
      else {
        const clamp=v=>Math.min(size-1,Math.max(1,v))
        const p={x:clamp(x+2*(n%cols)-(cols-1)),z:clamp(z+2*Math.floor(n/cols)-(Math.ceil(units.length/cols)-1))}
        assign(u,'move',null,defs[u.type].air?p:u.type==='boat'?sailingGoal(p):nearestOpen(grid,p))
        u.hold=true
        n++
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
      if(v.team!==e.team||dist(e,v)>32) return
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
      e.via=e.via.flank||null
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
    if(!v||v.hp<=0||dist(e,aimPoint(e,v))>d.range+radius(v)+1.5) {
      e.burst=null
      return
    }
    const n=d.burst||1,p=aimPoint(e,v)
    emit('shot',e,{weapon:e.type,toId:v.id,tx:p.x,tz:p.z,round:n-b.left,rounds:n})
    v.hitAt=g.time
    v.hp-=attackPower(e.type,teams[e.team])/n*((e.type==='tank'||e.type==='gunner')&&!defs[v.type].unit?1.4:1)*exposed(v)
    if(v.team===0&&!defs[v.type].unit&&g.time>=(v.nextDefenseAlert??0)){
      v.nextDefenseAlert=g.time+15
      emit('alert',v,{text:'¡Defiendan, boludos! · '+defs[v.type].name+' bajo ataque',
        voice:'defiendan',building:v.type,attacker:e.id})
    }else if(v.team===0&&defs[v.type].unit&&g.time-alertTime>14) {
      alertTime=g.time
      emit('alert',v,{text:defs[v.type].name+' bajo ataque',voice:'warning'})
    }
    b.wait+=d.gap||0
    if(!--b.left) e.burst=null
  }
  function gatherAgain(e) {
    const node=nearest(e,v=>v.type===e.resource&&v.amount>0)
    if(node) assign(e,'gather',node)
    else assign(e)
  }
  function tick(e,dt) {
    if(e.hp<=0||e.team<0||e.progress<1) return
    const t=teams[e.team],d=defs[e.type]
    if(e.queue.length) produce(e,dt)
    if(e.burst) {
      e.burst.wait-=dt
      while(e.burst&&e.burst.wait<=1e-9) round(e)
    }
    if(e.task==='idle'&&!e.hold&&(e.type==='architect'||e.type==='engineer')) {
      e.look=(e.look||0)-dt
      if(e.look<=0) {
        e.look=.5
        seekWork(e)
      }
    }
    let v=byId.get(e.target)
    if(e.target&&(!v||v.hp<=0)) {
      if(e.task==='gather') gatherAgain(e)
      else if(e.team>0&&e.task==='attack'&&teams[0].recovering){
        const target=assaultTarget(e)
        if(target)assign(e,'attack',target)
        else assign(e)
      }else assign(e)
      return
    }
    if(e.task==='move') {
      navigate(e,e.dest,0,dt)
      return
    }
    if(e.task==='board'){
      if(v.type==='boat'&&v.task==='move')return assign(e)
      if(dist(e,v)>boardReach(v))return navigate(e,v,0,dt)
      return
    }
    if(crew.includes(e.type)&&v) {
      if(e.task==='gather') e.resource=v.type
      if(dist(e,v)>radius(v)+2) return navigate(e,v,radius(v)+1.15,dt)
      e.yaw=Math.atan2(v.x-e.x,v.z-e.z)
      e.path=[]
      if(e.task==='assemble') {
        if(!v.queue.length) assign(e)
        else strike(e,v,dt)
      } else if(e.task==='gather') {
        const qty=Math.min(v.amount,dt*(v.type==='metal'?3.3:1.9)*(t.tech.includes('auto')?1.6:1))
        t[v.type]+=qty
        v.amount-=qty
        if(v.amount<=0) v.hp=0
      } else if(v.progress<1) {
        strike(e,v,dt)
        const delta=Math.min(1-v.progress,dt/defs[v.type].time)
        v.progress+=delta
        v.hp=Math.min(v.maxHp,v.hp+delta*v.maxHp*.85)
        if(v.progress>=1) {
          emit('complete',v,{text:defs[v.type].name+' · Listo'})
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
    e.cool=Math.max(0,e.cool-dt*(!d.unit?rateOf(e):t.dark&&d.power<0?.5:1))
    if(e.team>0&&v?.type==='hq'&&dist(e,v)<18) {
      const guard=nearest(e,b=>b.team===0&&defs[b.type].hit&&b.type!=='hq'&&dist(e,b)<=d.range+radius(b))
      if(guard) v=guard
    }
    if(!v||dist(e,aimPoint(e,v))>d.range+radius(v)) {
      if(v) navigate(e,aimPoint(e,v),d.range*.7+radius(v),dt)
      if(e.cool>0) return
      v=nearest(e,b=>b.team>=0&&b.team!==e.team&&dist(e,b)<=d.range+radius(b))
      if(!v) return
    }
    if(d.unit||e.type==='turret'){
      const aim=aimPoint(e,v)
      e.yaw=Math.atan2(aim.x-e.x,aim.z-e.z)
    }
    if(e.cool>0) return
    e.cool=d.delay
    e.burst={target:v.id,left:d.burst||1,wait:0}
    round(e)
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
  function assaultTarget(from){
    return entities.find(b=>b.team===0&&b.type==='hq'&&b.hp>0)||
      nearest(from,b=>b.team===0&&b.progress===1&&(isSource(b.type)||b.type==='engineer'))
  }
  function manage(i) {
    const t=teams[i],base=bases[i],all=entities.filter(e=>e.team===i)
    const of=type=>all.filter(e=>e.type===type)
    const hq=of('hq')[0],workers=of('worker'), lab=of('lab')[0]
    const architect=of('architect')[0],engineer=of('engineer')[0]
    if(!hq) return
    if(!hq.queue.length) {
      if(!architect&&workers.length>=2) train(hq.id,'architect')
      else if(!engineer&&workers.length>=2) train(hq.id,'engineer')
      else if(workers.length<5) train(hq.id,'worker')
    }
    for(const w of workers) if(w.task==='idle') {
      w.resource=workers.filter(u=>u.task==='gather'&&u.resource==='crystal').length<2&&workers.length>=3?'crystal':'metal'
      gatherAgain(w)
    }
    // Sin red no hay obras nuevas: el apagón rival no se revierte.
    const need=t.dark?null:t.cap-t.pop-t.reserved<=2?'house':!of('factory').length?'factory':
      t.demand+12>t.power&&g.time>=(t.noPower||0)?'wind':!lab?'lab':!of('tower').length?'tower':null
    const w=need==='tower'?engineer:architect
    if(need&&g.time>=t.nextBuild&&w&&!all.some(b=>b.progress<1)) {
      for(let j=0;j<32;j++){
        const a=j*2.4+2.8,r=9+j*.25
        if(!build(w.id,need,base.x+r*Math.cos(a),base.z+r*Math.sin(a))) {
          t.nextBuild=g.time+19
          break
        }
      }
    }
    if(lab&&lab.progress===1&&!lab.queue.length) {
      const key=['auto','grid','weapons','flight','shield','advanced'].find(k=>!t.tech.includes(k))
      if(key) research(lab.id,key)
    }
    const army=all.filter(b=>defs[b.type].unit&&defs[b.type].hit)
    const isolated=delta&&!openBridges.size
    const armyCap=Math.min(10,5+Math.floor(g.time/110))+(isolated?3:0)
    const room=armyCap-army.length-all.reduce((n,b)=>n+b.queue.filter(q=>defs[q.key]?.hit).length,0)
    const recruit=room>0&&!hq.queue.length&&workers.length>=5&&of('soldier').length<(i===1?2:1)
      &&!train(hq.id,'soldier')
    for(const factory of of('factory')) if(!factory.queue.length&&room>Number(recruit)) {
      if(isolated&&!t.tech.includes('auto'))continue
      const key=isolated?(t.tech.includes('flight')?'heli':'drone'):army.length%3===2&&t.tech.includes('flight')?'heli':
        army.length%3===1&&t.tech.includes('auto')?'drone':'tank'
      train(factory.id,key)
    }
    const threat=nearest(base,b=>b.team>=0&&b.team!==i&&dist(b,base)<22)
    // Los rivales solo usan 'move' para ir a su puesto, así que siguen disponibles.
    const ready=army.filter(b=>(b.task==='idle'||b.task==='move')&&(!isolated||threat||defs[b.type].air))
    if(threat) ready.forEach(u=>assign(u,'attack',threat))
    // Una ciudad a oscuras no puede reponer bajas: se repliega a defender.
    else if(!t.dark&&g.time>=t.wave&&ready.length>=(isolated?1:3)) {
      const target=assaultTarget(base)
      if(!target)return
      // Conservá una escolta de infantería aun en las primeras oleadas pequeñas.
      const infantry=ready.findIndex(u=>u.type==='soldier')
      if(infantry>1) ready.splice(1,0,ready.splice(infantry,1)[0])
      const wave=ready.slice(0,Math.min(7,2+Math.floor((g.time-100)/140)))
      for(const u of wave){
        assign(u,'attack',target)
        if(!(cordillera||delta)) continue
        // Alternan los tres accesos. Los flancos rodean la sierra por fuera
        // para llegar a la capital por el norte o el sur en vez de por el este.
        const z=crossings[t.front??(i===1?0:2)]
        crossingOrder(u,z,target)
        if(u.via&&z!==target.z)u.via.flank=nearestOpen(grid,{x:target.x+3,z:target.z+Math.sign(z-target.z)*27})
      }
      if(cordillera||delta)t.front=((t.front??(i===1?0:2))+1)%crossings.length
      t.wave=g.time+145
    }
    muster(army,base.post)
  }
  // Separación suave en el mismo plano, sin empujar hacia celdas bloqueadas.
  function separate(dt) {
    const units=entities.filter(e=>defs[e.type].unit&&e.hp>0)
    for(let i=0;i<units.length;i++) for(let j=i+1;j<units.length;j++) {
      const a=units[i],b=units[j], dx=a.x-b.x,dz=a.z-b.z
      if(Math.abs(dx)>2||Math.abs(dz)>2||defs[a.type].air!==defs[b.type].air||defs[a.type].naval!==defs[b.type].naval) continue
      const d=Math.hypot(dx,dz), min=defs[a.type].air?2:1.52
      if(d>=min)continue
      const step=Math.min(dt*1.4,(min-d)/2)
      for(const u of [a,b]){
        const sign=u===a?1:-1
        const x=u.x+sign*step*(d?dx/d:1),z=u.z+sign*step*(d?dz/d:0)
        if(within(x,z)&&(defs[u.type].air||!mapFor(u)[code(x,z)])){u.x=x;u.z=z}
      }
    }
  }
  function collapse(span){
    openBridges.delete(span.z)
    for(let z=span.z-3;z<=span.z+3;z++)for(let x=1;x<size;x++)
      if(water(x,z))terrain[code(x,z)]=1
    for(const u of entities){
      const d=defs[u.type]
      if(!d.unit||d.air||d.naval)continue
      if(Math.abs(u.z-span.z)<=3.5&&water(u.x,u.z))u.hp=0
      if(u.via?.z===span.z)u.via=null
      if(!openBridges.size&&u.task==='attack'&&u.team>0)assign(u)
    }
    const name=['norte','central','sur'][crossings.indexOf(span.z)]
    emit('alert',span,{text:'Puente '+name+' destruido'+(openBridges.size?'':' · Sólo quedan las vías fluvial y aérea')})
  }
  // Una fuente terminada sigue siendo útil aunque la noche apague sus paneles.
  // El centro en obra no reemplaza a la fuente ni al último ingeniero.
  function resolveAustral(){
    const team=teams[0]
    const ready=check=>entities.some(e=>e.team===0&&e.hp>0&&e.progress===1&&check(e))
    if(ready(e=>e.type==='hq')){
      if(team.recovering)updateTeams()
      team.recovering=false
      return
    }
    const power=ready(e=>isSource(e.type)),engineer=ready(e=>e.type==='engineer')
    team.recovering=power&&engineer
    if(team.recovering)return
    team.alive=false
    g.lossReason=!power&&!engineer?'Sin centro cívico, fuentes terminadas ni ingenieros.':
      !power?'Sin centro cívico ni fuentes de energía terminadas.':'Sin centro cívico ni ingenieros para reconstruirlo.'
    for(const e of entities)if(e.team===0)e.hp=0
  }
  function step(dt) {
    if(g.winner!==null||!(dt>0)||!Number.isFinite(dt)) return
    if(dt>.1){while(dt>.1&&g.winner===null){step(.1);dt-=.1} if(dt>0) step(dt);return}
    g.time+=dt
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
    separate(dt)
    if(delta)for(const e of entities)if(e.type==='bridge'&&e.hp<=0)collapse(e)
    let rebuild=false,casualties=false
    if(teams[0].recovering||entities.some(e=>e.team===0&&e.type==='hq'&&e.hp<=0))resolveAustral()
    for(const e of entities) if(e.team>0&&e.type==='hq'&&e.hp<=0) {
      teams[e.team].alive=false
      for(const b of entities) if(b.team===e.team) b.hp=0
      emit('alert',e,{text:'Capital rival eliminada'})
    }
    for(let i=entities.length-1;i>=0;i--) {
      const e=entities[i]
      if(e.task==='board'&&e.hp>0){
        const truck=byId.get(e.target)
        if(!truck||truck.hp<=0||truck.cargo.length>=defs[truck.type].capacity)assign(e)
        else if(dist(e,truck)<=boardReach(truck)){
          assign(e)
          truck.cargo.push(e)
          entities.splice(i,1)
          byId.delete(e.id)
          continue
        }
      }
      if(e.hp>0) continue
      casualties=true
      if(e.cargo)for(const u of e.cargo)u.hp=0
      if(!defs[e.type].unit) rebuild=true
      if(e.team>0&&teams[e.team].alive&&isSource(e.type)) {
        teams[e.team].noPower=g.time+powerDelay
        const left=entities.filter(b=>b.team===e.team&&b.hp>0&&isSource(b.type)).length
        if(left) emit('energy',e,{left})
      }
      if(e.team>=0||e.type==='bridge') emit('destroy',e,{kind:e.type,yaw:e.yaw,time:g.time})
      entities.splice(i,1)
      byId.delete(e.id)
    }
    if(rebuild) refreshGrid()
    if(casualties) updateTeams()
    if(!teams[0].alive) g.winner=-1
    else if(!teams[1].alive&&!teams[2].alive) g.winner=0
  }
  bases.forEach(({x,z},i)=>{
    const s=i?-1:1
    spawn('hq',i,x,z)
    spawn('factory',i,x-8,z-5)
    spawn('house',i,x+7,z-5)
    spawn('wind',i,x-8,z+5)
    spawn('solar',i,x,z+7)
    const m=spawn('metal',-1,x+11*s,z+6)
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
  const deposits=delta?[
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
  refreshGrid()
  updateTeams()
  return g
}
