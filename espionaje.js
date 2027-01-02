export const spyRules={
  drone:{name:'Reconocimiento con dron',metal:10,crystal:5,cooldown:35,
    description:'Envía un dron libre y lo trae de vuelta. Radio 27, reducido por niebla. Informe por 60 s.'},
  satellite:{name:'Observación satelital',metal:70,crystal:35,cooldown:90,
    description:'Laboratorio y Aeronáutica. En 8 s observa un radio de 32 alrededor de la base. Informe por 60 s.'},
  jam:{name:'Interferencia de radar',metal:50,crystal:25,cooldown:90,
    description:'Laboratorio y Automatización. Interfiere las torres antiaéreas del último informe durante 20 s.'},
  hack:{name:'Hackeo de mando',metal:120,crystal:65,cooldown:180,duration:45,limit:4,
    description:'Laboratorio, Automatización e informe vigente. Hasta cuatro tropas detectadas atacan la otra capital durante 45 s. Una tregua con cualquiera de las dos ciudades cancela la orden.'}
}

// Vale igual para Austral y para los rivales. El enlace tarda y se corta si el vehículo se aleja.
export const hijackRules={name:'Hackeo de vehículo',metal:150,crystal:70,cooldown:120,link:4,firewall:120,range:14,slack:4,types:['tank','heli'],
  description:'Laboratorio y Automatización. Toma un blindado o helicóptero enemigo a menos de 14 de tus unidades o edificios y lo vuelve contra su ciudad. El enlace tarda 4 s y se corta si el vehículo se aleja a más de 18. Después, esa ciudad queda protegida 120 s. Los rivales también pueden hacértelo.'}

const empty=()=>({active:null,hack:null,ready:{drone:0,satellite:0,jam:0,hack:0},reports:{},jam:{},towers:{}})
const rival=i=>i===1||i===2
const recon=a=>a==='drone'||a==='satellite'
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p.z)

export function createEspionage({g,atPeace,suits,defs,bases,assign,veil,cover,force,emit,history,dist,fogRules,detached}){
  const player=g.teams[0]
  const city=i=>i===1?'Carmín':'Índigo'
  const capital=i=>g.entities.find(e=>e.team===i&&e.type==='hq'&&e.hp>0)
  function eligible(u,i){
    const d=u&&defs[u.type]
    return u?.team===i&&u.hp>0&&u.progress===1&&d.unit&&d.hit&&!d.raid&&!d.naval
  }
  function diverted(u){
    const h=player.spy?.hack
    return h?.team===u.team&&h.ids.includes(u.id)
  }
  function updateHack(s){
    const h=s.hack
    if(!h)return
    h.ids=h.ids.filter(id=>eligible(g.byId(id),h.team))
    if(h.ids.length&&h.until>g.time&&!blocked(1)&&!blocked(2))return
    for(const id of h.ids){
      const u=g.byId(id)
      u.burst=null
      assign(u)
    }
    s.hack=null
    notify(h.team,'Fin del hackeo de mando · '+city(h.team))
  }
  function notify(team,text){
    history.note(0,text)
    emit('spy',{...bases[team],team:0,id:0},{text})
  }
  function blocked(i){
    if(g.winner!==null)return 'La partida terminó'
    if(!rival(i)||!g.teams[i].alive)return 'Elegí un rival activo'
    if(g.teams[i].truceUntil>g.time)return 'Hay una tregua vigente'
    if(player.dark||!player.alive)return 'Restablecé la energía'
  }
  function spy(i,action){
    const reason=blocked(i)
    if(reason)return reason
    if(!recon(action)&&action!=='jam'&&action!=='hack')return 'Operación desconocida'
    const s=player.spy??empty(),rule=spyRules[action]
    if(s.active)return 'Ya hay un reconocimiento en curso'
    if(s.ready[action]>g.time)return 'Operación en recarga'
    let active,towers,squad,target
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
        if(action==='hack'){
          target=capital(3-i)
          if(blocked(3-i)||!target)return 'Necesitás dos rivales activos sin tregua'
          if(!r||r.until<=g.time)return 'Reconocé primero la ciudad que dará la orden'
          squad=[...new Set(r.contacts.map(c=>c.id))].map(id=>g.byId(id))
            .filter(u=>eligible(u,i)&&!detached(u,target))
            .sort((a,b)=>dist(a,target)-dist(b,target)).slice(0,rule.limit)
          if(!squad.length)return 'El informe no tiene tropas disponibles con ruta a la otra capital'
        }else{
          towers=r?.contacts.filter(c=>c.type==='tower').map(c=>c.id)
          if(!towers?.length||r.until<=g.time)return 'Necesitás un informe vigente con torres antiaéreas'
        }
      }
    }
    if(player.metal<rule.metal||player.crystal<rule.crystal)return 'Faltan recursos'
    player.metal-=rule.metal
    player.crystal-=rule.crystal
    player.spy=s
    s.ready[action]=g.time+rule.cooldown
    if(action==='hack'){
      s.hack={team:i,ids:squad.map(u=>u.id),until:g.time+rule.duration}
      for(const u of squad){
        if(g.teams[i].scoutId===u.id)g.teams[i].scoutId=null
        u.burst=null
        assign(u,'attack',target)
      }
      notify(i,'Hackeo de mando · '+city(i)+' ataca a '+city(3-i)+' · '+squad.length+' en marcha')
    }else if(action==='jam'){
      s.jam[i]=g.time+20
      s.towers[i]=towers
      notify(i,'Interferencia de radar activa durante 20 s')
    }else{
      s.active=active
      if(active.droneId)assign(g.byId(active.droneId),'move',null,active.dest)
    }
  }
  // Estado por ciudad en g.teams[i].hijack: {ready, link:{id,until}}. La víctima guarda firewall, hasta cuándo está protegida.
  const names=['Austral','Carmín','Índigo']
  const transmitter=(team,u,range)=>g.entities.some(e=>e.team===team&&e.hp>0&&e.progress===1&&e.type!=='mine'&&dist(e,u)<=range)
  // Motivo por el que una ciudad no puede tomar ese vehículo, o undefined si puede.
  function hijackBlock(team,u,linked=false){
    const t=g.teams[team],rule=hijackRules
    if(g.winner!==null)return 'La partida terminó'
    if(!t?.alive)return 'Ciudad destruida'
    if(!u||u.hp<=0||u.progress!==1||u.team<0||u.team===team||!rule.types.includes(u.type))return 'Elegí un blindado o helicóptero enemigo'
    if(atPeace(team,u.team))return 'Hay una tregua vigente'
    if(t.dark)return 'Restablecé la energía'
    if(!g.entities.some(e=>e.team===team&&e.type==='lab'&&e.hp>0&&e.progress===1))return 'Necesitás un laboratorio terminado'
    if(!t.tech.includes('auto'))return 'Investigá Automatización'
    if(!linked){
      if(t.hijack?.link)return 'Ya hay un enlace en curso'
      if(t.hijack?.ready>g.time)return 'En recarga · '+Math.ceil(t.hijack.ready-g.time)+' s'
      if(g.teams.some(o=>g.byId(o.hijack?.link?.id)?.team===u.team))return 'Otra ciudad ya la está hackeando'
      if(g.teams[u.team].firewall>g.time)return 'Protegida · '+Math.ceil(g.teams[u.team].firewall-g.time)+' s'
      if(t.pop+t.reserved>=t.cap)return 'Llegaste al límite de unidades'
    }
    if(!transmitter(team,u,rule.range+(linked?rule.slack:0)))return linked?'El vehículo se alejó':'Acercá una unidad a menos de '+rule.range
    if(!linked&&(t.metal<rule.metal||t.crystal<rule.crystal))return 'Faltan recursos'
  }
  // Vehículo enemigo al alcance, primero el más sano. Con owner, solo los de esa ciudad.
  function prey(team,owner){
    let best=null
    for(const u of g.entities)if(hijackRules.types.includes(u.type)&&(owner===undefined||u.team===owner)&&
      (!best||u.hp>best.hp)&&!hijackBlock(team,u)&&!(team===0&&g.concealed(u)))best=u
    return best
  }
  function hijack(team,id,owner){
    const u=id==null?prey(team,owner):g.byId(id)
    if(!u&&id==null){
      // Explicar el requisito que falta antes que la falta de blancos.
      const sample=g.entities.find(e=>e.team===owner&&hijackRules.types.includes(e.type)&&e.hp>0&&e.progress===1)
      return sample?hijackBlock(team,sample)||'No hay vehículos a la vista':'Esa ciudad no tiene blindados ni helicópteros'
    }
    const reason=hijackBlock(team,u)
    if(reason)return reason
    const t=g.teams[team]
    t.metal-=hijackRules.metal
    t.crystal-=hijackRules.crystal
    t.hijack={ready:g.time+hijackRules.cooldown,link:{id:u.id,until:g.time+hijackRules.link}}
    if(!team)emit('hijack',u,{phase:'link',by:0,text:'Hackeando '+defs[u.type].name.toLowerCase()+' de '+names[u.team]+' · '+hijackRules.link+' s'})
    else if(!u.team)emit('hijack',u,{phase:'warning',by:team,text:names[team]+' está hackeando tu '+defs[u.type].name.toLowerCase()+' · Alejalo'})
  }
  function capture(team,u){
    const former=u.team,what=defs[u.type].name.toLowerCase()
    if(g.teams[former].scoutId===u.id)g.teams[former].scoutId=null
    g.teams[former].firewall=g.time+hijackRules.firewall
    u.team=team
    u.burst=null
    assign(u)
    // Los nuevos compañeros dejan de tirarle y los viejos, de escoltarlo o repararlo.
    for(const e of g.entities)if(e!==u&&(e.team===team||e.team===former)){
      if(e.team===team&&e.burst?.target===u.id)e.burst=null
      if(e.target===u.id)assign(e)
    }
    let target=null,best=18
    for(const e of g.entities){
      const far=dist(u,e)
      if(e.team===former&&e.hp>0&&e.type!=='mine'&&far<best&&suits(defs[u.type],u,e)&&!detached(u,e)){target=e;best=far}
    }
    target??=capital(former)
    if(target&&!detached(u,target))assign(u,'attack',target)
    const text=team===0?'Hackeo logrado · '+defs[u.type].name+' de '+names[former]+' pelea para vos':
      former===0?names[team]+' te hackeó un '+what+' · Ahora pelea contra vos':
      names[team]+' le hackeó un '+what+' a '+names[former]
    history.note(0,text)
    emit('hijack',u,{phase:'done',by:team,from:former,text})
  }
  function updateHijacks(){
    g.teams.forEach((t,team)=>{
      const link=t.hijack?.link
      if(!link)return
      const u=g.byId(link.id),reason=hijackBlock(team,u,true)
      if(!reason&&g.time+1e-8<link.until)return
      t.hijack.link=null
      if(!reason)return capture(team,u)
      if(!u){if(!team)notify(1,'Hackeo cortado · El vehículo fue destruido');return}
      if(!team)emit('hijack',u,{phase:'cut',by:0,text:'Hackeo cortado · '+reason})
      else if(!u.team)emit('hijack',u,{phase:'cut',by:team,text:'Se cortó el hackeo de '+names[team]})
    })
  }
  // La IA usa la misma orden, con los mismos costos y requisitos.
  function autoHijack(team){
    const t=g.teams[team]
    if(t.hijack?.link||t.hijack?.ready>g.time||t.metal<hijackRules.metal||t.crystal<hijackRules.crystal||!t.tech.includes('auto'))return
    const u=prey(team)
    if(u)hijack(team,u.id)
  }
  function restoreHijacks(list){
    g.teams.forEach((t,i)=>{
      const h=list[i]?.hijack
      delete t.hijack
      delete t.firewall
      if(Number.isFinite(list[i]?.firewall))t.firewall=Math.min(list[i].firewall,g.time+hijackRules.firewall)
      if(!h||!Number.isFinite(h.ready))return
      const link=h.link&&Number.isSafeInteger(h.link.id)&&Number.isFinite(h.link.until)&&g.byId(h.link.id)?
        {id:h.link.id,until:Math.min(h.link.until,g.time+hijackRules.link)}:null
      t.hijack={ready:Math.min(h.ready,g.time+hijackRules.cooldown),link}
    })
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
    updateHijacks()
    const s=player.spy
    if(!s)return
    updateHack(s)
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
    const h=data.hack
    if(rival(h?.team)&&Array.isArray(h.ids)&&Number.isFinite(h.until)&&h.until>g.time&&!blocked(1)&&!blocked(2)){
      const target=capital(3-h.team)
      const ids=[...new Set(h.ids)].filter(id=>{
        const u=g.byId(id)
        return target&&eligible(u,h.team)&&u.task==='attack'&&u.target===target.id
      }).slice(0,spyRules.hack.limit)
      if(ids.length){
        s.hack={team:h.team,ids,until:Math.min(h.until,g.time+spyRules.hack.duration)}
        s.ready.hack=Math.max(s.ready.hack,s.hack.until)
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
    updateHack(s)
    delete s.jam[i]
    delete s.towers[i]
    if(s.active?.team===i)update()
  }
  return {spy,update,restore,jammed,onTruce,diverted,hijack,hijackBlock,autoHijack,restoreHijacks}
}
