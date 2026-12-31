export const spyRules={
  drone:{name:'Reconocimiento con dron',metal:10,crystal:5,cooldown:35,
    description:'Envía un dron libre y lo trae de vuelta. Radio 27, reducido por niebla. Informe por 60 s.'},
  satellite:{name:'Observación satelital',metal:70,crystal:35,cooldown:90,
    description:'Laboratorio y Aeronáutica. En 8 s observa un radio de 32 alrededor de la base. Informe por 60 s.'},
  jam:{name:'Interferencia de radar',metal:50,crystal:25,cooldown:90,
    description:'Laboratorio y Automatización. Interfiere las torres antiaéreas del último informe durante 20 s.'}
}

const empty=()=>({active:null,ready:{drone:0,satellite:0,jam:0},reports:{},jam:{},towers:{}})
const rival=i=>i===1||i===2
const recon=a=>a==='drone'||a==='satellite'
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p.z)

export function createEspionage({g,defs,bases,assign,veil,cover,force,emit,history,dist,fogRules}){
  const player=g.teams[0]
  function notify(team,text){
    history.note(0,text)
    emit('spy',{...bases[team],team:0,id:0},{text})
  }
  function blocked(i){
    if(g.winner!==null)return 'La partida terminó'
    if(!rival(i)||!g.teams[i].alive)return 'Elegí un rival activo'
    if(g.teams[i].truceUntil>g.time)return 'Hay una tregua vigente'
    if(player.dark||player.recovering)return 'Restablecé la energía y el centro cívico'
  }
  function spy(i,action){
    const reason=blocked(i)
    if(reason)return reason
    if(!recon(action)&&action!=='jam')return 'Operación desconocida'
    const s=player.spy??empty(),rule=spyRules[action]
    if(s.active)return 'Ya hay un reconocimiento en curso'
    if(s.ready[action]>g.time)return 'Operación en recarga'
    let active,towers
    if(action==='drone'){
      const u=g.entities.find(e=>e.team===0&&e.type==='drone'&&e.hp>0&&e.progress===1&&e.task==='idle'&&!e.hold)
      if(!u)return 'Necesitás un dron libre'
      const dest={x:bases[i].x-17,z:bases[i].z}
      active={team:i,action,until:g.time+dist(u,dest)/defs.drone.speed,droneId:u.id,home:{x:u.x,z:u.z},dest}
    }else{
      if(!g.entities.some(e=>e.team===0&&e.type==='lab'&&e.hp>0&&e.progress===1))return 'Necesitás un laboratorio terminado'
      if(action==='satellite'){
        if(!player.tech.includes('flight'))return 'Investigá Aeronáutica'
        active={team:i,action,until:g.time+8}
      }else{
        if(!player.tech.includes('auto'))return 'Investigá Automatización'
        const r=s.reports[i]
        towers=r?.contacts.filter(c=>c.type==='tower').map(c=>c.id)
        if(!towers?.length||r.until<=g.time)return 'Necesitás un informe vigente con torres antiaéreas'
      }
    }
    if(player.metal<rule.metal||player.crystal<rule.crystal)return 'Faltan recursos'
    player.metal-=rule.metal
    player.crystal-=rule.crystal
    player.spy=s
    s.ready[action]=g.time+rule.cooldown
    if(action==='jam'){
      s.jam[i]=g.time+20
      s.towers[i]=towers
      notify(i,'Interferencia de radar activa durante 20 s')
    }else{
      s.active=active
      if(active.droneId)assign(g.byId(active.droneId),'move',null,active.dest)
    }
  }
  // El informe conserva posiciones históricas, incluso si la unidad después se mueve.
  function report(action,at,contacts,strength){
    const buildings={},units={}
    for(const c of contacts){
      const counts=defs[c.type].unit?units:buildings
      counts[c.type]=(counts[c.type]||0)+1
    }
    return {action,at,until:at+60,contacts,buildings,units,strength}
  }
  function update(){
    const s=player.spy
    if(!s)return
    for(const i of [1,2]){
      if(s.reports[i]?.until<=g.time)delete s.reports[i]
      if(s.jam[i]&&(s.jam[i]<=g.time||g.teams[i].truceUntil>g.time)){
        delete s.jam[i]
        delete s.towers[i]
      }
    }
    const a=s.active
    if(!a)return
    const {team:i,action}=a,u=g.byId(a.droneId)
    let reason=blocked(i)
    if(action==='drone'){
      if(!u||u.hp<=0||u.team!==0||u.type!=='drone')reason='Dron perdido'
      else if(u.task!=='move'||!u.dest||dist(u.dest,a.dest)>.001)reason='Dron reasignado'
      else if(!reason&&dist(u,a.dest)>.75&&g.time<a.until+2)return
      else{
        if(dist(u,a.dest)>.75)reason='Destino fuera de alcance'
        assign(u,'move',null,a.home)
      }
    }else if(!reason&&g.time+1e-8<a.until)return
    s.active=null
    if(reason)return notify(i,'Reconocimiento cancelado · '+reason)
    const radius=u?27*(1-(1-fogRules.guard)*g.weather.fog):32
    const seen=g.entities.filter(e=>e.team===i&&e.hp>0&&e.progress===1&&e.type!=='mine'&&
      dist(u||bases[i],e)<=radius&&!(u?veil(u,e):g.clouds.some(c=>!c.ember&&dist(c,e)<cover(c,g.time))))
    const strength=Math.round(force(seen.filter(e=>defs[e.type].unit&&defs[e.type].hit)))
    s.reports[i]=report(action,g.time,seen.map(({id,type,x,z})=>({id,type,x,z})),strength)
    notify(i,'Informe disponible · '+seen.length+' contactos')
  }
  function jammed(e){
    return e.type==='tower'&&player.spy?.jam[e.team]>g.time&&player.spy.towers[e.team].includes(e.id)
  }
  function restore(data){
    delete player.spy
    if(!data)return
    const s=player.spy=empty()
    for(const key of Object.keys(spyRules)){
      const t=data.ready?.[key]
      if(Number.isFinite(t))s.ready[key]=Math.min(t,g.time+spyRules[key].cooldown)
    }
    for(const i of [1,2]){
      const r=data.reports?.[i]
      if(recon(r?.action)&&Number.isFinite(r.at)&&r.at<=g.time&&r.at+60>g.time&&Number.isFinite(r.strength)&&
        Array.isArray(r.contacts)&&r.contacts.every(c=>point(c)&&Number.isSafeInteger(c.id)&&typeof c.type==='string'&&Object.hasOwn(defs,c.type)&&c.type!=='mine')){
        s.reports[i]=report(r.action,r.at,r.contacts,r.strength)
      }
      if(Number.isFinite(data.jam?.[i])&&data.jam[i]>g.time&&Array.isArray(data.towers?.[i])){
        s.jam[i]=Math.min(g.time+20,data.jam[i])
        s.towers[i]=data.towers[i].filter(Number.isSafeInteger)
      }
    }
    const a=data.active
    if(rival(a?.team)&&Number.isFinite(a.until)&&a.until<=g.time+40&&a.until>=g.time-2){
      if(a.action==='satellite')s.active={action:a.action,team:a.team,until:a.until}
      if(a.action==='drone'&&Number.isSafeInteger(a.droneId)&&point(a.dest)&&point(a.home))s.active=a
    }
  }
  function onTruce(i){
    const s=player.spy
    if(!s)return
    delete s.jam[i]
    delete s.towers[i]
    if(s.active?.team===i)update()
  }
  return {spy,update,restore,jammed,onTruce}
}
