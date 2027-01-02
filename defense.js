import {defs} from './sim.js'
import {armed} from './targets.js'
import {size} from './world.js'

// Conservamos coordenadas del impacto aunque el edificio desaparezca.
export function createDefense({g,byId,center,notify,active,mini,onReinforce}){
 const log=[],panel=document.querySelector('#alarms')
 let expanded=false,collapsed=false,serial=0,previous=''
 function record(e){
  const u=byId(e.fromId)
  log.unshift({key:++serial,id:e.fromId,x:e.x,z:e.z,time:g.time,
   name:defs[e.building||e.unitHit||u?.type]?.name||'Unidad'})
  if(log.length>5)log.pop()
  collapsed=false
 }
 function jump(report=log[0]){
  if(!report)return notify('Sin ataques registrados')
  center(report)
  expanded=false
  collapsed=false
  render()
 }
 function reinforce(report){
  const distance=u=>Math.hypot(u.x-report.x,u.z-report.z)
  const troops=g.entities.filter(u=>u.team===0&&armed(u)&&u.task==='idle'&&u.hp>0)
   .sort((a,b)=>distance(a)-distance(b)).slice(0,4)
  if(!troops.length)return notify('Sin tropas disponibles para reforzar')
  const err=g.tactic(troops.map(u=>u.id),'advance',report.x,report.z)
  const sent=troops.filter(u=>u.task==='advance')
  notify(err||'Refuerzos en camino · '+sent.length)
  if(!err&&sent.length){
   onReinforce?.(sent)
   jump(report)
  }
 }
 panel.onclick=ev=>{
  if(!active())return
  const b=ev.target.closest('button')
  if(!b)return
  const report=log.find(r=>r.key===Number(b.dataset.report))
  if(b.dataset.alarm==='log'){expanded=!expanded;collapsed=!expanded;render()}
  else if(report) b.dataset.alarm==='go'?jump(report):reinforce(report)
 }
 function render(){
  if(!log.length||panel.matches(':active'))return
  const compact=!expanded&&(collapsed||g.time-log[0].time>15)
  const rows=compact?'':log.slice(0,expanded?5:1).map(r=>{
   const u=byId(r.id),hp=u?Math.max(0,Math.ceil(100*u.hp/u.maxHp)):0
   const state=!hp?'Baja':hp<=30?'Crítico':hp<=60?'Peligro':'Ataque'
   const sector=['Norte','Centro','Sur'][Math.min(2,Math.floor(3*r.z/size))]
   const clock=Math.floor(r.time/60)+':'+String(Math.floor(r.time%60)).padStart(2,'0')
   return `<div class="report"><button data-alarm="go" data-report="${r.key}" title="Ir al lugar (T)">
    <strong>${r.name} · ${hp} %</strong><span class="${hp<=30?'severe':''}">${state} · ${sector} · ${clock}</span></button>
    <button data-alarm="send" data-report="${r.key}" title="Enviar hasta cuatro tropas libres">Reforzar</button></div>`
  }).join('')
  const html=rows+'<button data-alarm="log">'+(expanded?'Cerrar historial':'Alertas · '+log.length+' ▾')+'</button>'
  if(html!==previous){panel.innerHTML=previous=html;panel.hidden=false}
 }
 function mark(rally){
  if(!log.length&&!rally)return
  const ctx=mini.getContext('2d')
  ctx.save()
  ctx.setTransform(mini.width/size,0,0,mini.height/size,0,0)
  if(rally){
   ctx.fillStyle='#ffdc62'
   ctx.fillRect(rally.x-2,rally.z-2,4,4)
  }
  for(const r of log){
   const age=g.time-r.time
   if(age>15)continue
   ctx.beginPath();ctx.arc(r.x,r.z,4+age%1*5,0,Math.PI*2)
   ctx.strokeStyle='#ff3939';ctx.lineWidth=2;ctx.stroke()
  }
  ctx.restore()
 }
 return {log,record,jump,render,mark}
}
