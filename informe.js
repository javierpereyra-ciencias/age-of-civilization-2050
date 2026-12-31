const metrics={
 pop:'Población',metal:'Metal extraído',crystal:'Cristal extraído',power:'Generación (MW)',demand:'Consumo (MW)',
 created:'Unidades creadas',lost:'Unidades perdidas',kills:'Bajas infligidas',built:'Edificios construidos',strength:'Poder militar'
}
const clock=s=>Math.floor((s+1e-6)/60)+':'+String(Math.floor((s+1e-6)%60)).padStart(2,'0')
const fmt=n=>Math.round(n).toLocaleString('es-AR')

export function showReport(panel,g,colors,factions,back){
 // El informe en pausa no revela la economía ni las órdenes rivales.
 const live=g.winner===null,report=g.report(),start=report.start
 const series=live?report.series.map(s=>({...s,teams:s.teams.slice(0,1)})):report.series
 const events=live?report.events.filter(e=>e.team<=0):report.events
 if(live){colors=colors.slice(0,1);factions=factions.slice(0,1)}
 const last=series.length-1
 panel.classList.add('report-view')
 panel.innerHTML='<small>Informe de campaña · '+clock(g.time)+'</small>'+
  '<div class="section-title"><h2>Estadísticas</h2><button data-back>Volver</button></div>'+
  (live?'<p>Al terminar podrás comparar los tres bandos.</p>':'')+
  (start?'<p>Datos disponibles desde '+clock(start)+' de esta partida.</p>':'')+
  '<div class="chart-controls"><select aria-label="Indicador">'+Object.entries(metrics).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+
  '</select><output></output></div><div class="legend"></div>'+
  '<svg viewBox="0 0 620 190" role="img"></svg>'+
  '<input aria-label="Momento de la partida" type="range" min="0" max="'+last+'" value="'+last+'">'+
  '<div class="chart-times"><span>'+clock(series[0].time)+'</span><span>'+clock(series[last].time)+'</span></div>'+
  '<h3>Balance acumulado</h3><table><thead><tr><th>Al '+clock(g.time)+'</th>'+
  factions.map((name,i)=>'<th style="color:'+colors[i]+'">'+name+'</th>').join('')+
  '</tr></thead><tbody>'+Object.entries(metrics).map(([key,name])=>'<tr><th>'+name+'</th>'+
   series[last].teams.map(t=>'<td>'+fmt(t[key])+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
  '<h3>Cronología</h3><ol></ol>'
 const find=k=>panel.querySelector(k)
 find('[data-back]').onclick=back
 const chart=find('svg'),select=find('select'),slider=find('input')
 if(!live)select.value='strength'
 function plot(){
  const key=select.value,point=series[+slider.value]
  const max=Math.max(2,...series.flatMap(s=>s.teams.map(t=>t[key])))
  const x=s=>68+540*(s.time-series[0].time)/(series[last].time-series[0].time||1)
  const y=t=>169-154*t[key]/max
  chart.setAttribute('aria-label',metrics[key]+' por facción')
  chart.innerHTML=[0,.5,1].map(p=>'<path d="M68 '+(169-154*p)+'h540" stroke="#284659"/><text x="60" y="'+(175-154*p)+'" text-anchor="end" font-size="15" fill="#a9c3cd">'+fmt(p*max)+'</text>').join('')+
   '<path d="M'+x(point)+' 10v164" stroke="#d6f5ff80" stroke-dasharray="4 4"/>'+
   colors.map((c,i)=>'<polyline fill="none" stroke="'+c+'" stroke-width="3" points="'+series.map(s=>x(s)+','+y(s.teams[i])).join(' ')+'"/><circle cx="'+x(point)+'" cy="'+y(point.teams[i])+'" r="5" fill="'+c+'"/>').join('')
  find('output').textContent=clock(point.time)
  find('.legend').innerHTML=factions.map((f,i)=>'<span style="color:'+colors[i]+'">'+f+' <b>'+fmt(point.teams[i][key])+'</b></span>').join('')
 }
 slider.oninput=select.onchange=plot
 plot()
 const list=find('ol')
 for(const event of events.slice().reverse()){
  const li=document.createElement('li'),b=document.createElement('b')
  b.style.color=colors[event.team]||'#bbced5'
  b.textContent=clock(event.time)+' · '+(factions[event.team]||'Mapa')
  li.append(b,document.createTextNode(event.text))
  list.append(li)
 }
 if(!events.length)list.textContent='Todavía no hay acontecimientos registrados.'
}
