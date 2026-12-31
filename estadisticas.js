// El historial no depende de que la interfaz consuma la cola de efectos.
// Al llenarse la serie se conserva el origen y se duplica el intervalo.
const maxSamples=120,maxEvents=80
const counters=()=>({metal:0,crystal:0,created:0,lost:0,kills:0,built:0})
const fields=Object.keys(counters())
const validNumber=n=>Number.isFinite(n)&&n>=0
const validTeam=(row,keys)=>row&&keys.every(k=>validNumber(row[k]))
function valid(s,time){
 if(!s||!validNumber(s.start)||s.start>time||!Number.isFinite(s.interval)||s.interval<10)return false
 const rows=(a,keys)=>Array.isArray(a)&&a.length===3&&a.every(t=>validTeam(t,keys))
 const ordered=(a,n)=>Array.isArray(a)&&a.length<=n&&a.every((entry,i)=>
  Number.isFinite(entry?.time)&&entry.time>=(i?a[i-1].time:s.start)&&entry.time<=time)
 return rows(s.totals,fields)&&ordered(s.series,maxSamples)&&s.series.length&&
  s.series.every(p=>rows(p.teams,[...fields,'pop','power','demand','strength']))&&
  ordered(s.events,maxEvents)&&s.events.every(e=>[-1,0,1,2].includes(e.team)&&
   typeof e.text==='string'&&e.text.length<=140&&!/[<>&"'\x60]/.test(e.text))
}

export function createStats(g,defs,force){
 let data
 function sample(){
  const teams=g.teams.map((t,i)=>({...data.totals[i],pop:0,power:t.power,demand:t.demand,strength:0}))
  for(const e of g.entities){
   if(e.team<0||e.hp<=0||!defs[e.type].unit)continue
   const row=teams[e.team]
   if(!defs[e.type].raid)row.pop+=1+(e.cargo?.length||0)
   if(defs[e.type].hit)row.strength+=force([e])
  }
  for(const row of teams)row.strength=Math.round(row.strength)
  return {time:g.time,teams}
 }
 function note(team,text){
  if(!data)return
  if(data.events.length>=maxEvents)data.events.splice(1,1)
  data.events.push({time:g.time,team,text})
 }
 function restore(saved){
  if(valid(saved,g.time)){data=saved;return}
  data={start:g.time,interval:10,totals:g.teams.map(counters),events:[],series:[]}
  note(-1,g.time?'Inicio del registro al reanudar':'Inicio de la partida')
  data.series.push(sample())
 }
 function update(){
  const last=data.series.at(-1)
  if(g.winner!==null)note(-1,g.winner===0?'Victoria de Austral':'Derrota de Austral')
  else if(g.time-last.time+1e-7<data.interval)return
  if(data.series.length>=maxSamples){
   data.series=data.series.filter((_,i)=>i%2===0)
   data.interval*=2
  }
  data.series.push(sample())
 }
 function report(){
  const series=data.series.slice()
  if(series.at(-1).time===g.time)series.pop()
  series.push(sample())
  return {start:data.start,series,events:data.events}
 }
 return {restore,report,update,note,get data(){return data}}
}
