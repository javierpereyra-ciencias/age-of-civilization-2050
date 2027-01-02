import {defs,reach} from './sim.js'
import {armed} from './targets.js'

// El aviso anticipa unos dos segundos de avance hasta el alcance de tiro.
// Solo el contacto ya detectado conserva un margen al retirarse.
export function createApproach(g){
 let contact
 function near(e,hq,margin){
  if(!(e.team>0)||e.hp<=0||!armed(e)||!g.teams[e.team]?.alive||
     g.teams[e.team].truceUntil>g.time||e.type==='para'&&e.rockets<=0)return false
  const dx=e.x-hq.x,dz=e.z-hq.z
  const limit=Math.min(22,defs.hq.radius+reach(e.type,g.weather.fog)+2*defs[e.type].speed)
  return dx*dx+dz*dz<=(limit+margin)**2&&!g.concealed(e)
 }
 return hq=>{
  if(hq?.type!=='hq'||hq.team!==0||hq.hp<=0||hq.progress!==1||g.winner!==null){
   contact=null
   return false
  }
  if(contact&&g.byId(contact.id)===contact&&near(contact,hq,3))return true
  contact=g.entities.find(e=>near(e,hq,0))
  return !!contact
 }
}
