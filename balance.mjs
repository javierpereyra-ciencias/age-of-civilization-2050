import {createGame,defs,isSource} from './sim.js'
// Uso: node balance.mjs normal militarista defensiva
const level=process.argv[2]||'normal'
const [red,blue]=process.argv.slice(3)
// Estrategias deterministas. Las órdenes se revisan cada segundo y la partida avanza a 20 Hz.
for(const policy of ['pasivo','torre','ataque-inicial','asalto-temprano','asalto-preparado','asalto-energia']){
 const g=createGame()
 if(!g.setLevel(level))throw Error('Dificultad desconocida: '+level)
 if(red&&!g.setPersonalities(red,blue))throw Error('Elegí dos personalidades válidas')
 const list=(type,team=0)=>g.entities.filter(e=>e.team===team&&e.type===type)
 const unit=(type,team=0)=>list(type,team)[0]
 const army=()=>g.entities.filter(b=>!b.team&&defs[b.type].unit&&defs[b.type].hit)
 const w=unit('architect'),smith=unit('engineer'),m=unit('metal',-1),home=unit('hq')
 const info={level,red,blue,policy,attacks:[],firstAlert:null,firstDamage:null,capitalLost:[]}
 let teams=3
 for(let i=0;i<900&&g.winner===null;i++){
  if(policy==='torre'&&i===0)g.build(smith.id,'tower',35,62)
  if(policy.startsWith('asalto')){
   if(i===0) g.build(smith.id,'tower',35,62)
   if(i===34) g.build(w.id,'wind',23,48)
   for(const u of list('worker')) if(u.task==='idle') g.order([u.id],m.x,m.z,m.id)
   if(i<=1)g.train(home.id,'worker')
   const f=unit('factory')
   if(f&&!f.queue.length)g.train(f.id,'tank')
  }
  if(i%4===0&&(policy==='ataque-inicial'||policy==='asalto-temprano'&&i>40||(policy==='asalto-preparado'||policy==='asalto-energia')&&i>170)){
   const hq=unit('hq',1)??unit('hq',2)
   // El corte de energía ataca primero las fuentes de la ciudad y después su capital.
   const h=policy==='asalto-energia'&&hq&&g.entities.find(e=>e.team===hq.team&&isSource(e.type))||hq
   if(h)g.order(army().map(u=>u.id),h.x,h.z,h.id)
  }
  for(let s=0;s<20&&g.winner===null;s++){
   const prev=g.teams.map(t=>t.wave)
   g.step(.05)
   const t=+g.time.toFixed(2)
   g.teams.forEach((team,n)=>{if(n>0&&team.wave!==prev[n])info.attacks.push([t,n,g.entities.filter(e=>e.team===n&&e.target===home.id).map(e=>e.type)])})
   if(!info.firstAlert&&g.events.some(e=>e.type==='alert'&&e.team===0))info.firstAlert=t
   if(!info.firstDamage&&home.hp<home.maxHp)info.firstDamage=t
   g.teams.forEach((t,n)=>{if(n>0&&t.dark&&!info.dark?.[n])(info.dark??={})[n]=+g.time.toFixed(1)})
   const count=g.teams.filter(t=>t.alive).length
   if(count<teams){info.capitalLost.push(t);teams=count}
   g.events.length=0
  }
 }
 console.log(JSON.stringify({...info,duration:+g.time.toFixed(2),winner:g.winner,home:home.hp}))
}
