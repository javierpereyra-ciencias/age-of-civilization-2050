import {levels} from './sim.js'
const names={valle:'Valle Patagónico',cordillera:'Paso Cordillerano',delta:'Delta del Paraná',pampa:'Pampa Abierta'}
const titles={auto:'Autoguardado',prev1:'Copia anterior',prev2:'Segunda copia',manual1:'Manual 1',manual2:'Manual 2',manual3:'Manual 3'}
const button=(key,label,primary=false)=>'<button data-file="'+key+'"'+(primary?' class="primary"':'')+'>'+label+'</button>'
const time=s=>Math.floor((s+1e-6)/60)+':'+String(Math.floor((s+1e-6)%60)).padStart(2,'0')
export function showArchive(panel,{archive,mapId,snapshot,playing,load,back}){
 panel.classList.add('archive')
 let pending,importSlot
 function message(text){
  const status=panel.querySelector('[role=status]')
  status.textContent=text
  if(text)status.scrollIntoView({block:'nearest'})
 }
 function draw(text=''){
  pending=null
  panel.innerHTML='<small>'+names[mapId]+'</small><div class="section-title"><h2>Partidas</h2><button data-back>Volver</button></div>'+
   '<div class="file-intro">'+(playing?button('current','Exportar actual'):'')+
   '<span>Importá una copia JSON en un espacio manual de este mapa.</span></div>'+
   '<input hidden type="file" accept=".json,application/json"><div role="status"></div><div class="slots"></div>'
  panel.querySelector('[data-back]').onclick=back
  let entries
  try{entries=archive.list()}catch{return message('No se puede acceder al almacenamiento de este navegador.')}
  const list=panel.querySelector('.slots')
  for(const {slot,data} of entries.sort((a,b)=>Number(a.slot.startsWith('prev'))-Number(b.slot.startsWith('prev')))){
   const manual=slot.startsWith('manual'),row=document.createElement('section')
   row.dataset.slot=slot
   const game=data?.game
   const stamp=data?.date?new Date(data.date).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'}):''
   row.innerHTML='<div class="preview"></div><div><strong>'+titles[slot]+'</strong><div class="file-meta"></div></div><div class="file-actions">'+
    (game?button('load','Cargar',!playing)+button('export','Exportar'):'')+
    (manual?(playing?button('save','Guardar',true):'')+button('import','Importar'):'')+
    (game&&manual?button('delete','Borrar'):'')+'</div>'
   row.querySelector('.file-meta').textContent=game?[time(game.time),levels[game.level]?.name||'Normal',stamp].filter(Boolean).join(' · '):'Vacío'
   if(data?.thumbnail){
    const img=new Image()
    img.src=data.thumbnail;img.alt=''
    row.firstChild.append(img)
   }
   list.append(row)
  }
  message(text)
 }
 function confirm(slot,label,run){
  pending=run
  const status=panel.querySelector('[role=status]')
  status.textContent=label+' · '+titles[slot]+' '
  status.insertAdjacentHTML('beforeend',button('accept','Confirmar',true)+button('cancel','Cancelar'))
  status.scrollIntoView({block:'nearest'})
 }
 function download(data,slot){
  const file=new Blob([archive.encode(data)],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='Austral-'+mapId+'-'+slot+'-'+Math.floor(data.game.time)+'s.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function save(slot,data){
  const write=()=>{archive.write(slot,data);draw('Partida guardada en '+titles[slot])}
  if(archive.read(slot))confirm(slot,'¿Reemplazar la partida guardada?',write)
  else write()
 }
 panel.onclick=ev=>{
  const key=ev.target.closest('[data-file]')?.dataset.file
  if(!key)return
  const slot=ev.target.closest('[data-slot]')?.dataset.slot
  try{
   if(key==='accept')return pending?.()
   if(key==='cancel')return draw()
   pending=null
   message('')
   if(key==='current')download(snapshot(),'actual')
   if(key==='export')download(archive.read(slot),slot)
   if(key==='save')save(slot,snapshot())
   if(key==='load'){
    if(playing)confirm(slot,'¿Salir de la partida actual y cargar esta copia?',()=>load(slot))
    else load(slot)
   }
   if(key==='import'){importSlot=slot;panel.querySelector('input').click()}
   if(key==='delete')confirm(slot,'¿Borrar esta copia?',()=>{archive.remove(slot);draw('Copia eliminada')})
  }catch(e){message(e.message||'No se pudo completar la operación.')}
 }
 panel.onchange=async ev=>{
  const input=ev.target,file=input.files?.[0],slot=importSlot
  if(!file)return
  input.value=''
  try{
   if(file.size>4*1024*1024)throw Error('La copia supera los 4 MB.')
   const data=archive.decode(await file.text())
   if(panel.contains(input))save(slot,data)
  }catch(e){if(panel.contains(input))message(e.message||'Archivo inválido.')}
 }
 draw()
}
