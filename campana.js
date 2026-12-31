import {river} from './world.js'

export const missions={
 valle:{name:'El primer invierno',region:'Valle Patagónico',rivals:['expansionista','defensiva'],
  story:'Los pueblos del valle necesitan abastecerse antes de que cierre el paso. Reuní materiales y desarrollá tecnología para abrir la ruta hacia la cordillera.',
  goal:'Extraé 1.400 de metal y 420 de cristal e investigá dos tecnologías. Cuenta todo lo extraído, aunque lo gastes.',
  tip:'Sumá mineros, destiná al menos dos al cristal y construí un laboratorio.'},
 cordillera:{name:'Corredor de montaña',region:'Paso Cordillerano',rivals:['militarista','oportunista'],
  story:'Una caravana espera en la ladera occidental. Mantené despejado el acceso al puente central para que cruce en grupos.',
  goal:'Acumulá 90 segundos con dos o más combatientes terrestres en la zona señalada y sin tropas terrestres rivales dentro.',
  tip:'Pulsá la misión para centrar el paso. Marcá la zona para tus blindados y usá Mantener posición cuando lleguen.'},
 delta:{name:'Las islas a oscuras',region:'Delta del Paraná',rivals:['tecnologica','militarista'],
  story:'Dos redes eléctricas alimentan los puestos que bloquean el río. Cortá el suministro para que la flota de Austral vuelva a navegar.',
  goal:'Dejá sin fuentes de energía a las dos ciudades rivales. Una capital destruida también cuenta.',
  tip:'Reconocé las instalaciones desde Operaciones y priorizá las fuentes en Objetivos (X).'}
}
export const route=Object.keys(missions)
export const pass={x:river(80)-10,z:80,r:8}
export function control(g,defs){
 let own=0,enemy=0
 for(const e of g.entities){
  const d=defs[e.type]
  if(e.hp<=0||!d.unit||!d.hit||d.air||e.fall>0||(e.x-pass.x)**2+(e.z-pass.z)**2>pass.r**2)continue
  if(!e.team)own++
  else if(e.team>0)enemy++
 }
 return {own,enemy}
}
export function objectives(g){
 const team=g.teams[0],totals=g.stats.totals[0]
 switch(g.mission?.id){
  case 'valle':return [['Metal',Math.floor(totals.metal),1400],['Cristal',Math.floor(totals.crystal),420],['Tecnologías',team.tech.length,2]]
  case 'cordillera':return [['Paso asegurado (s)',Math.floor(g.mission.held+1e-6),90]]
  case 'delta':return [['Redes desactivadas',g.teams.slice(1).filter(t=>!t.alive||t.dark).length,2]]
  default:return []
 }
}
export function checkMission(g,defs,dt){
 const m=g.mission
 if(!m||g.teams[0].recovering)return false
 if(m.id==='cordillera'){
  const {own,enemy}=control(g,defs)
  if(own>=2&&!enemy)m.held=Math.min(90,m.held+dt)
  return m.held>=90-1e-6
 }
 return objectives(g).every(([,n,target])=>n>=target)
}
export function restoreMission(raw,map){
 if(!raw||raw.id!==map||!Object.hasOwn(missions,map))return null
 return {id:map,held:Number.isFinite(raw.held)?Math.min(90,Math.max(0,raw.held)):0}
}
const recordKey='austral-campana-1'
export function campaignLog(storage){
 let data={}
 try{data=JSON.parse(storage.getItem(recordKey))||{}}catch{}
 const best={}
 for(const id of route)if(Number.isFinite(data[id])&&data[id]>=0)best[id]=data[id]
 return {
  best,
  unlocked:id=>route.slice(0,route.indexOf(id)).every(k=>best[k]!=null),
  finish(id,time){
   best[id]=Math.min(best[id]??Infinity,time)
   try{storage.setItem(recordKey,JSON.stringify(best));return true}catch{return false}
  }
 }
}
