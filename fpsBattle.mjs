import {createGame,defs} from './sim.js'
import {blocked,water,bases} from './world.js'

// Se parte de una partida real de noche y con lluvia y se suman dos ejércitos enfrentados.
export function battle(fixed=true){
 let seed=1974
 const random=()=>fixed?(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296:Math.random()
 const g=createGame(0)
 g.step(112)
 const save=g.save(),hq=save.entities.find(e=>!e.team&&e.type==='hq')
 save.entities=save.entities.filter(e=>!(defs[e.type].unit&&defs[e.type].hit))
 const roster=[['tank',14],['soldier',6],['gunner',4],['heli',3],['drone',3]]
 const enemy=[['tank',16],['soldier',4],['heli',4],['drone',4]]
 const place=(list,team,x0)=>{
  let n=0
  for(const [type,count] of list)for(let i=0;i<count;i++){
   let x,z
   do{x=x0+(n%5)*2.1*(team?1:-1);z=bases[0].z-12+Math.floor(n/5)*2.6;n++}while(blocked(x,z)||water(x,z))
   // Uno de cada tres cae como siempre. El resto resiste para sostener la carga.
   const hp=defs[type].hp*(i%3?12:1)
   save.entities.push({id:save.inner.counter++,type,team:team&&1+i%2,x,z,yaw:0,hp,maxHp:hp,progress:1,queue:[],
    task:team?'attack':'idle',target:team?hq.id:null,path:[],cool:random(),repath:0})
  }
 }
 place(roster,0,bases[0].x+15)
 place(enemy,1,bases[0].x+20)
 for(const t of save.teams.slice(1))t.wave=save.time+500
 return JSON.stringify({game:save,camera:{x:bases[0].x+15,z:bases[0].z,a:.55,d:39},groups:{}})
}
