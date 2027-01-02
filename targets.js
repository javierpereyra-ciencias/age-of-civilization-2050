import {defs,crew,isSource} from './sim.js'

export const armed=u=>defs[u.type].unit&&Boolean(defs[u.type].hit)&&!crew.includes(u.type)
const order=['wind','solar','hydro','nuclear','silo','tower','turret','siren','barracks','factory','lab','hq']

// Un objetivo por tipo y ciudad: el más cercano a la tropa. Primero las fuentes de energía.
export function targets(g,from){
 const list=[]
 for(const v of g.entities){
  if(!(v.team>0)||v.hp<=0||!order.includes(v.type))continue
  const key=v.type+v.team,d=Math.hypot(v.x-from.x,v.z-from.z),old=list.find(o=>o.key===key)
  if(!old)list.push({key,type:v.type,team:v.team,id:v.id,source:isSource(v.type),count:1,d})
  else{old.count++;if(d<old.d){old.d=d;old.id=v.id}}
 }
 return list.sort((a,b)=>a.team-b.team||order.indexOf(a.type)-order.indexOf(b.type))
}
