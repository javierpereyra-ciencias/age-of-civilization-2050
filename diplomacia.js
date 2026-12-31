// Todos los plazos se miden desde la firma, en segundos de simulación.
export const pactRules=Object.freeze({
  cost:120,crystal:40,duration:60,cooldown:180,
  give:70,receive:25,tradeDelay:45
})

export function negotiate(g,i,action){
  if(g.winner!==null)return 'Partida terminada'
  if(i!==1&&i!==2)return 'Elegí una ciudad rival'
  const player=g.teams[0],city=g.teams[i]
  if(!player.alive||player.recovering||player.dark)return 'Recuperá tu capital y su energía para negociar'
  if(!city.alive||city.dark)return 'Ciudad rival fuera de servicio'
  const {give,receive,tradeDelay,cost,crystal,duration,cooldown}=pactRules
  // Los intercambios no cuentan como extracción para los objetivos de campaña.
  if(action==='trade'){
    if(city.nextTrade>g.time)return 'Esperá para volver a comerciar'
    if(player.metal<give)return 'Falta metal para el intercambio'
    if(city.crystal<receive)return 'La ciudad rival no tiene suficiente cristal'
    player.metal-=give
    city.metal+=give
    player.crystal+=receive
    city.crystal-=receive
    city.nextTrade=g.time+tradeDelay
    return
  }
  if(action!=='truce')return 'Acción diplomática desconocida'
  if(city.truceUntil>g.time)return 'Tregua en curso'
  if(city.nextTruce>g.time)return 'Esperá para negociar otra tregua'
  if(g.missiles.length)return 'No se puede pactar con un misil en vuelo'
  if(player.metal<cost||player.crystal<crystal)return 'Faltan recursos para la tregua'
  player.metal-=cost
  city.metal+=cost
  player.crystal-=crystal
  city.crystal+=crystal
  city.truceUntil=g.time+duration
  city.nextTruce=g.time+cooldown
}

export function restorePact(city,saved,time){
  for(const [key,max] of [['truceUntil',pactRules.duration],['nextTrade',pactRules.tradeDelay],['nextTruce',pactRules.cooldown]]){
    const at=saved[key]
    if(Number.isFinite(at)&&at>time&&at<=time+max)city[key]=at
    else delete city[key]
  }
}
