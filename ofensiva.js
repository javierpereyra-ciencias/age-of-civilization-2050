import {river,halfWidth} from './world.js'

// La decisión usa la semilla guardada, sin consumir tiradas del clima.
// Un mismo estado produce el mismo plan después de guardar y continuar.
export function planRaid({team,base,target,wave,defs,bridges,seed}){
 const last=team.lastPlan
 let state=(seed+base.z*997+(last?.turn||0)*8191)>>>0
 const roll=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
 const ground=wave.filter(u=>!defs[u.type].air&&u.x>river(u.z))
 const routes=[]
 if(ground.length&&target.x<river(target.z)){
  for(const z of bridges){
   const x=river(z)
   const length=Math.hypot(x-base.post.x,z-base.post.z)+Math.hypot(x-target.x,z-target.z)
   // Solo cuentan contactos recientes del reconocimiento junto a las cabeceras.
   let risk=0
   for(const c of team.intel?.contacts||[]){
    const d=defs[c.type]
    if(!d?.hit||d.flak)continue
    const distance=Math.hypot(Math.max(0,Math.abs(c.x-x)-halfWidth(z)),c.z-z)
    if(distance<18)risk+=(d.unit?38:85)*(1-distance/19)
   }
   const repeated=last?.primary===z?(team.repelled?185:100):last?.secondary===z?40:0
   const cost=length+risk+repeated+roll()*55
   routes.push({z,cost})
  }
  routes.sort((a,b)=>a.cost-b.cost)
 }
 const split=routes.length>=2&&wave.length>=4&&ground.filter(u=>!defs[u.type].splash).length>=2
 const choices=['direct','flank']
 if(split)choices.push('split')
 const options=choices.filter(k=>k!==last?.mode)
 const mode=team.wrath&&split?'split':options[Math.floor(roll()*options.length)]
 const primary=routes[0]?.z,secondary=mode==='split'?routes[1].z:undefined
 const side=primary===undefined||primary===target.z?(roll()<.5?-1:1):Math.sign(primary-target.z)
 return {turn:(last?.turn||0)+1,mode,primary,...(mode==='split'?{secondary}:{}),side}
}
