import {missions,route,objectives,control} from './campana.js'
import {defs,personalities,levels} from './sim.js'
import {urbanStage} from './evolucion.js'
import {spyRules,hijackRules} from './espionaje.js'
import {pactRules as pact} from './diplomacia.js'

const clock=s=>Math.floor(s/60)+' min '+Math.floor(s%60)+' s'
export function showCampaign(panel,log,level,choose,back){
 panel.classList.add('strategy')
 panel.innerHTML='<small>Proyecto Austral · '+levels[level].name+'</small><h2>Campaña</h2>'+
 '<p>Completá el objetivo o destruí ambas capitales. Cada victoria abre el siguiente mapa.</p>'+
 route.map((id,i)=>{
  const m=missions[id],open=log.unlocked(id)
  return '<section><small>0'+(i+1)+' · '+m.region+'</small><h3>'+m.name+'</h3><p>'+m.story+'</p><b>'+m.goal+'</b><p>'+m.rivals.map(k=>personalities[k].name).join(' · ')+'</p>'+
   (open?'<button class="primary" data-mission="'+id+'">'+(log.best[id]!=null?'Repetir':'Iniciar misión')+'</button> '+(log.best[id]!=null?'Mejor tiempo · '+clock(log.best[id]):''):'Completá «'+missions[route[i-1]].name+'»')+'</section>'
 }).join('')+'<button data-back>Volver</button>'
 panel.onclick=e=>{
  const b=e.target.closest('button')
  if(b?.hasAttribute('data-back'))back()
  else if(b?.dataset.mission)choose(b.dataset.mission)
 }
}
export function missionText(g){
 if(!g.mission)return ''
 const m=missions[g.mission.id]
 return '<section><small>Misión · '+m.name+'</small><p>'+m.goal+'</p><b>'+objectives(g).map(([key,n,max])=>key+' '+n+'/'+max).join(' · ')+'</b><p>'+(g.winner===null?m.tip:'')+'</p></section>'
}
export function missionButton(g){
 const pass=g.mission.id==='cordillera'
 const status=pass?control(g,defs):null
 return '<button class="objective" data-act="'+(pass?'pass':'operations')+'">'+
 (pass?(status.enemy?'En disputa':status.own>=2?'Controlado':'Tropas '+status.own+'/2')+' · '+objectives(g)[0][1]+'/90 s':
 objectives(g).map(([k,n,max])=>(k==='Redes desactivadas'?'Redes':k[0])+' '+Math.min(n,max)+'/'+max).join(' · '))+'</button>'
}
export function showOperations(panel,g,factions,back){
 panel.classList.add('strategy')
 const t=g.teams[0],city=urbanStage(g)
 const left=end=>end>g.time?Math.ceil(end-g.time)+' s':''
 const button=(id,k,label,cost,wait)=>'<button data-team="'+id+'" data-op="'+k+'" '+(wait?'disabled':'')+'>'+label+'<span>'+(wait||cost)+'</span></button>'
 function operation(i,k,a){
  const s=t.spy,other=3-i,cost=a.metal+' M · '+a.crystal+' C'
  let wait=left(g.teams[i].truceUntil)||left(s?.active?.until)||left(s?.ready[k])
  if(k!=='hack')return button(i,k,a.name,cost,wait)
  const target=g.teams[other]
  if(!target.alive)wait='Sin objetivo'
  else if(left(target.truceUntil))wait='Tregua · '+left(target.truceUntil)
  return button(i,k,'Hackeo · atacar a '+factions[other],cost,wait)
 }
 function hackStatus(){
  const h=t.spy?.hack
  if(!left(h?.until))return ''
  const count=h.ids.length
  return '<p data-hack-status><b>Hackeo activo · '+factions[h.team]+' → '+factions[3-h.team]+'</b> · '+
   count+(count===1?' unidad':' unidades')+' · '+left(h.until)+' restantes</p>'
 }
 function card(i){
  const rival=g.teams[i],s=t.spy,r=s?.reports[i],peace=left(rival.truceUntil)
  const title='<small>'+factions[i]+' · '+(personalities[rival.personality]?.name||'Clásica')+'</small>'
  if(!rival.alive)return '<section>'+title+'Capital destruida</section>'
  return '<section>'+title+'<h3>'+(peace?'Tregua · '+peace:'Diplomacia')+'</h3>'+
   button(i,'truce','Tregua '+pact.duration+' s',pact.cost+' M · '+pact.crystal+' C',peace||left(rival.nextTruce))+
   button(i,'trade','Trueque',pact.give+' M → '+pact.receive+' C',left(rival.nextTrade))+
   '<h3>Espionaje</h3>'+Object.entries(spyRules).map(([k,a])=>operation(i,k,a)).join('')+
   button(i,'hijack',hijackRules.name,hijackRules.metal+' M · '+hijackRules.crystal+' C',peace||(t.hijack?.link?'Enlace en curso':left(t.hijack?.ready)))+
   (left(s?.jam[i])?'<p>Interferencia · '+left(s.jam[i])+'</p>':'')+
   (r&&left(r.until)?'<p><b>Informe de '+clock(r.at)+' · válido '+left(r.until)+'</b></p>'+[r.buildings,r.units].map(group=>Object.entries(group).map(([k,n])=>defs[k].name+' × '+n).join(' · ')).join('<br>'):'')+'</section>'
 }
 function render(message=''){
  panel.innerHTML='<small>Austral · '+Math.floor(t.metal)+' metal · '+Math.floor(t.crystal)+' cristal</small><h2>Operaciones</h2>'+
   '<p><b>'+city.name+' · '+city.buildings+' edificios · '+city.tech+' tecnologías</b> '+(city.next?'<br>Para llegar a '+city.next:'')+'</p>'+
   (t.spy?.active?'<p>Operación en curso · '+factions[t.spy.active.team]+' · '+left(t.spy.active.until)+'</p>':'')+
   hackStatus()+
   '<div class="opbar"><button class="primary" data-back>Volver</button><span role="status"></span></div>'+
   '<div class="rival-grid">'+card(1)+card(2)+'</div>'+
   '<p>La tregua suspende el combate bilateral y bloquea el espionaje. El tiempo avanza al volver al mapa.</p>'+
   [...Object.values(spyRules),hijackRules].map(a=>'<p><b>'+a.name+'</b> · '+a.description+'</p>').join('')+missionText(g)
  panel.querySelector('[role=status]').textContent=message
 }
 panel.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.hasAttribute('data-back'))return back()
  const {op,team}=b.dataset
  const error=op==='hijack'?g.hijack(null,+team):spyRules[op]?g.spy(+team,op):g.diplomacy(+team,op)
  const messages={truce:'Tregua firmada',trade:'Trueque realizado',jam:'Interferencia activa',hijack:'Hackeo de vehículo en marcha',hack:'Ataque desviado hacia '+factions[3-team]}
  render(error||factions[team]+' · '+(messages[op]||'Reconocimiento iniciado'))
 }
 render()
}
