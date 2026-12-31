import {hasCapital,defs,levels,personalities,skies,techs} from './sim.js'

const slots=['auto','prev1','prev2','manual1','manual2','manual3']
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const id=n=>Number.isSafeInteger(n)&&n>0
const has=(table,key)=>typeof key==='string'&&Object.hasOwn(table,key)
const numeric=(value,...keys)=>record(value)&&keys.every(k=>Number.isFinite(value[k]))
const point=p=>numeric(p,'x','z')&&Math.abs(p.x)<1024&&Math.abs(p.z)<1024
const validType=k=>has(defs,k)||k==='truck'||k==='house'
const listOf=(items,check)=>Array.isArray(items)&&items.every(check)

// El JSON no debe incorporar etiquetas ni propiedades heredadas al reconstruir el mundo.
function safe(value,depth=0){
 if(depth>24)return false
 if(typeof value==='string')return !/[<>&"'`]/.test(value)
 if(typeof value==='number')return Number.isFinite(value)
 if(!value||typeof value!=='object')return true
 return Object.keys(value).every(k=>k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&safe(k,depth+1)&&safe(value[k],depth+1))
}
function compatible(data){
 const g=data.game
 if(g.version!==1||!numeric(g,'time','hour','day')||g.time<0||
    !numeric(g.inner,'counter','noise','nextAI','revision','skyAt')||!id(g.inner.counter)||
    !has(skies,g.inner.sky)||!has(skies,g.inner.before)||!has(skies,g.weather?.kind)||
    !numeric(g.weather,'rain','cloud','wind')||!listOf(g.bridges,Number.isFinite)||
    (g.level!=null&&!has(levels,g.level)))return false
 const ids=new Set()
 function entity(e){
  if(!point(e)||!numeric(e,'hp','maxHp','progress')||!id(e.id)||ids.has(e.id)||!validType(e.type)||
     ![-1,0,1,2].includes(e.team)||!listOf(e.path,point)||typeof e.task!=='string'||
     !listOf(e.queue,q=>numeric(q,'progress')&&(q.tech?has(techs,q.key):validType(q.key))))return false
  ids.add(e.id)
  if((e.team===-1)!==['metal','crystal','bridge'].includes(e.type))return false
  if(e.burst&&(!numeric(e.burst,'wait')||!id(e.burst.target)||!id(e.burst.left)||
     !defs[e.type]?.hit||e.burst.left>(defs[e.type].burst||1)))return false
  if(e.task==='board'&&!id(e.target)||e.task==='dig'&&!point(e.dest))return false
  if(e.type==='boat'&&!Array.isArray(e.cargo))return false
  if(e.task==='move'&&!point(e.dest)||e.task==='clean'&&!point(e.site))return false
  if(e.type==='plane'&&!listOf(e.way,point))return false
  return e.cargo==null||listOf(e.cargo,entity)
 }
 if(!g.entities?.length||g.entities.length>4096||!listOf(g.entities,entity)||!hasCapital(g.entities))return false
 if(g.teams?.length!==3||!listOf(g.teams,t=>numeric(t,'metal','crystal','power','demand')&&
    listOf(t.tech,k=>has(techs,k))&&(t.personality==null||has(personalities,t.personality))&&
    (!t.raid||listOf(t.raid.ids,id))&&(!t.intel||listOf(t.intel.contacts,c=>point(c)&&validType(c.type)))))return false
 if(!listOf(g.shells??[],s=>numeric(s,'x','z','tx','tz','at','power')&&[0,1,2].includes(s.team))||
    !listOf(g.missiles??[],s=>numeric(s,'x','z','tx','tz','at','start'))||
    !listOf(g.zones??[],s=>numeric(s,'x','z','r','start','until'))||
    !listOf(g.clouds??[],s=>numeric(s,'x','z','r','start','until')))return false
 const {camera,groups,date,thumbnail}=data
 return (camera==null||point(camera)&&numeric(camera,'a','d')&&camera.d>0&&camera.d<=1000&&(camera.viaZ==null||Number.isFinite(camera.viaZ)))&&
  (groups==null||record(groups)&&Object.keys(groups).every(k=>/^[1-9]$/.test(k)&&listOf(groups[k],id)))&&
  (date==null||Number.isFinite(date)&&date>=0&&date<=8640000000000000)&&
  (thumbnail==null||typeof thumbnail==='string'&&thumbnail.length<=262144&&/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(thumbnail))
}

export function createArchive(storage,mapId){
 const prefix='austral-partida-'+mapId
 function key(slot){
  if(!slots.includes(slot))throw Error('Ranura desconocida')
  return slot==='auto'?prefix:prefix+'-'+slot
 }
 function decode(text){
  if(typeof text!=='string'||text.length>4194304)throw Error('Archivo inválido o demasiado grande')
  let data
  try{data=JSON.parse(text)}catch{throw Error('No se pudo leer el JSON de la partida')}
  if(!record(data?.game)||!safe(data))throw Error('Archivo de partida inválido')
  if(data.game.map!==mapId)throw Error('La partida corresponde a otro escenario')
  if(!compatible(data))throw Error('Partida dañada o de versión incompatible')
  return data
 }
 function encode(data){
  const text=JSON.stringify(data)
  decode(text)
  return text
 }
 function read(slot){
  try{return decode(storage.getItem(key(slot)))}catch{return null}
 }
 function put(slot,text){
  try{
   if(text===null)storage.removeItem(key(slot))
   else storage.setItem(key(slot),text)
  }catch{throw Error('No se pudo escribir en este navegador. Revisá el espacio disponible o exportá una copia.')}
 }
 function auto(data){
  const latest=encode(data)
  let old
  try{old=slots.slice(0,3).map(slot=>storage.getItem(key(slot)))}
  catch{throw Error('El navegador no permite guardar partidas')}
  // Escribir de atrás hacia adelante. La copia principal nunca se borra
  // antes de que setItem acepte el reemplazo, incluso si se agota la cuota.
  const changed=[]
  try{
   for(const i of [2,1]){
    if(!old[i-1])continue
    try{decode(old[i-1])}catch{continue}
    put(slots[i],old[i-1])
    changed.push(i)
   }
   put('auto',latest)
  }catch(err){
   for(const i of changed.reverse()){
    try{put(slots[i],old[i])}catch{/* La copia principal sigue intacta. */}
   }
   throw err
  }
 }
 return {read,encode,decode,auto,list:()=>slots.map(slot=>({slot,data:read(slot)})),
  write:(slot,data)=>put(slot,encode(data)),remove:slot=>put(slot,null)}
}
