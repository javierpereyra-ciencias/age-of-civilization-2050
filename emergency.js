import './emergency.css'
import {size} from './world.js'

const alerts={
 approach:{label:'Enemigo cerca',color:'#ffd065'},
 capital:{label:'Base bajo ataque',color:'#ff7964'},
 critical:{label:'Base crítica',color:'#ff4b4b'}
}

export function createEmergency({center,mini}){
 const hud=document.querySelector('#hud')
 const button=document.createElement('button')
 button.id='emergency'
 button.type='button'
 button.hidden=true
 button.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>
  <path d="M12 1v6m0 10v6M1 12h6m10 0h6"/></svg>
  <strong></strong><b></b><span>Ir a la base</span>`
 const label=button.querySelector('strong'),health=button.querySelector('b')
 hud.append(button)
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 let base,alert,previous=''
 button.onclick=()=>{if(base?.hp>0)center(base)}

 function update(level,hq,tower){
  base=hq
  alert=hq?.hp>0?alerts[level]:null
  if(!alert){
   if(previous){
    button.hidden=true
    delete hud.dataset.emergency
    previous=''
   }
   return
  }
  const pct=Math.ceil(100*hq.hp/hq.maxHp)
  const silent=!tower||tower.hp<=0||tower.progress<1
  const key=level+pct+silent
  if(key===previous)return
  previous=key
  hud.dataset.emergency=level
  button.style.setProperty('--signal',alert.color)
  button.style.setProperty('--remaining',pct+'%')
  label.textContent=alert.label
  health.textContent=pct+' %'
  button.title=alert.label+' · Centro cívico al '+pct+' %'+(silent?' · Sin torre de alarma':'')+' · Ir a la base'
  button.setAttribute('aria-label',button.title)
  button.hidden=false
 }

 // Un anillo persistente distingue la capital de los avisos breves de otras unidades.
 function mark(ctx){
  if(!alert)return
  ctx??=mini.getContext('2d')
  const pulse=motion.matches ? .5 : performance.now()/(alert===alerts.critical?800:1500)%1
  ctx.save()
  ctx.setTransform(mini.width/size,0,0,mini.height/size,0,0)
  ctx.strokeStyle=alert.color
  ctx.lineWidth=size/80
  for(let outer=0;outer<2;outer++){
   ctx.globalAlpha=outer?1-pulse:.95
   ctx.beginPath()
   ctx.arc(base.x,base.z,size*(.061+(outer?pulse*.06:0)),0,Math.PI*2)
   ctx.stroke()
  }
  ctx.restore()
 }
 return {update,mark}
}
