// Partidas completas con un mismo plan de defensa y asalto. Uso:
// node misil-balance.mjs [normal|dificil] [semilla] [modo] ['{"time":75,"metal":300,"crystal":225}']
// Modos: sin (sin silo), pasivo (sin silo ni asalto), espera (asalta después del impacto),
// ataca (asalta y suma el misil cuando llega) y nolanza (igual que ataca, sin lanzarlo).
import {createGame,defs,isSource,techs} from './sim.js'
const [level='normal',seed='0',mode='espera',tweak='{}']=process.argv.slice(2),k0=JSON.parse(tweak)
for(const k of ['time','metal','crystal'])if(k0[k])defs.missile[k]=k0[k]
if(k0.power)defs.missile.power=k0.power
if(k0.research)techs.ballistic.time=k0.research
if(k0.silo)defs.silo.time=k0.silo
for(const useMissile of [!['sin','pasivo'].includes(mode)]){
 const g=createGame(+seed),log={},t=g.teams[0]
 g.setLevel(level)
 const L=(type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type),note=k=>log[k]??=Math.round(g.time)
 const plan=['house','lab','tower','tower','turret','house','tower','nuclear','house','tower','tower',...(useMissile?['silo']:[]),'house','house','tower','tower']
 let hits=0,k=0,shots=0,nextShot=0
 for(let i=0;i<1200&&g.winner===null;i++){
  const hq=L('hq')[0],lab=L('lab')[0],f=L('factory')[0],silo=L('silo')[0]
  if(hq&&!hq.queue.length&&L('worker').length<8)g.train(hq.id,'worker')
  for(const type of ['architect','engineer'])if(hq&&hq.queue.length<2&&!L(type).length)g.train(hq.id,type)
  const type=plan[k],w=L(['tower','turret'].includes(type)?'engineer':'architect')[0]
  if(w&&type&&w.task!=='build')for(let j=0;j<50;j++){
   const a=j*2.4+(type==='tower'?k:2),r=(type==='nuclear'?16:type==='tower'?11:8)+j*.3
   if(!g.build(w.id,type,28+r*Math.cos(a),60+r*Math.sin(a))){k++;break}
  }
  const keys=['grid','weapons','auto','advanced',...(useMissile?['ballistic']:[]),'shield']
  if(lab?.progress===1&&!lab.queue.length)for(const key of keys)if(!g.research(lab.id,key))break
  const saving=useMissile&&t.tech.includes('ballistic')&&!shots&&t.metal<450
  if(f&&f.queue.length<2&&k>=4&&!saving)g.train(f.id,'tank')
  const target=L('hq',1)[0]??L('hq',2)[0],army=g.entities.filter(e=>!e.team&&defs[e.type].unit&&defs[e.type].hit)
  if(L('nuclear')[0]?.progress===1)note('central')
  if(t.tech.includes('ballistic'))note('programa')
  if(silo?.queue.length)note('arma')
  if(silo?.armed)note('listo')
  if(silo?.progress===1){
   note('silo');g.train(silo.id,'missile')
   if(mode!=='nolanza'&&silo.armed&&target&&!g.launch(silo.id,target.x,target.z)){shots++;note('primer lanzamiento');nextShot=g.time+14}
  }
  // El ataque sale con doce blindados. Con misil, espera al impacto.
  const go=army.length>=12||log.asalto&&army.length>=5
  if(target&&i%4===0&&go&&mode!=='pasivo'&&(mode!=='espera'||shots&&g.time>nextShot)){
   note('asalto')
   g.order(army.map(u=>u.id),target.x,target.z,target.id)
  }
  for(let s=0;s<20&&g.winner===null;s++)g.step(.05)
  if(!L('hq',1).length)note('cae Carmín')
  if(!L('hq',2).length)note('cae Índigo')
  hits+=g.events.filter(e=>e.type==='mine'&&!e.victim).length;g.events.length=0
 }
 console.log(level,seed,mode,tweak,'gana',g.winner,'a los',Math.round(g.time),'s · misiles',shots,JSON.stringify(log),'pisadas',hits)
}
