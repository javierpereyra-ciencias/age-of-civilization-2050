import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {defs} from './sim.js'

const stages=[
 {name:'Núcleo',buildings:0,tech:0},
 {name:'Barrio',buildings:5,tech:0},
 {name:'Ciudad',buildings:6,tech:2},
 {name:'Metrópolis',buildings:8,tech:4}
]

// El laboratorio cuenta como edificio, pero sus proyectos recién al completarse.
export const urbanBuilding=e=>e.hp>0&&e.progress===1&&defs.architect.options.includes(e.type)
export function urbanLevel(buildings,tech){
 let level=stages.length-1
 while(level>0&&(buildings<stages[level].buildings||tech<stages[level].tech))level--
 return level
}

export function urbanStage(g,i=0){
 const team=g.teams[i],tech=team.tech.length
 let buildings=0
 for(const e of g.entities)if(e.team===i&&urbanBuilding(e))buildings++
 const level=urbanLevel(buildings,tech),goal=stages[level+1],pending=[]
 if(goal){
  const b=goal.buildings-buildings,t=goal.tech-tech
  if(b>0)pending.push(b+' edificio'+(b===1?'':'s'))
  if(t>0)pending.push(t+' tecnología'+(t===1?'':'s'))
 }
 return {level,name:stages[level].name,powered:team.alive!==false&&!team.dark,buildings,tech,
  next:goal?goal.name+' · '+pending.join(' y '):''}
}

// Coordenadas locales del Mirador del Sur (models.js). Los módulos crecen sobre
// las terrazas existentes, dentro del radio de la base y debajo de su antena.
function architecture(){
 const frame=[],windows=[],levels=[null]
 const ivory=0xe2dfce,steel=0x536774,glass=0x37617a
 function box(color,x,y,z,w,h,d){
  const geo=new T.BoxGeometry(w,h,d).translate(x,y,z)
  if(color===null)windows.push(geo)
  else{
   const tint=new T.Color(color),attribute=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
   for(let i=0;i<attribute.count;i++)attribute.setXYZ(i,tint.r,tint.g,tint.b)
   geo.setAttribute('color',attribute)
   frame.push(geo)
  }
 }
 const save=()=>levels.push([mergeGeometries(frame),mergeGeometries(windows)])
 function wing(x,y,z,w,d,n){
  const h=n*.143
  box(glass,x,y+h/2,z,w,h,d)
  for(let j=0;j<=n;j++){
   const floor=y+.143*j
   box(j===0||j===n?ivory:steel,x,floor,z,w+.045,.024,d+.044)
   if(j===n)continue
   for(const side of [-1,1]){
    box(null,x,floor+.072,z+side*d/2,w*.71,.043,.008)
    box(null,x+side*w/2,floor+.072,z+.07*(j%2?1:-1),.008,.043,d*.5)
   }
  }
  for(const s of [-1,1])for(const v of [-1,1])
   box(ivory,x+s*w/2,y+h/2,z+v*d/2,.024,h,.027)
  box(steel,x,y+h+.026,z,w*.7,.03,d*.72)
  box(0x163755,x,y+h+.047,z,w*.62,.014,d*.64)
 }
 wing(.455,1.044,-.17,.302,.49,3)
 save()
 wing(-.507,1.269,-.095,.259,.472,4)
 save()
 // Galería panorámica entre las alas, con remate escalonado y luces de gálibo.
 wing(.466,1.544,-.17,.221,.346,3)
 box(glass,-.024,1.435,.142,.987,.132,.186)
 for(const y of [1.365,1.505])box(ivory,-.024,y,.142,1.04,.021,.21)
 box(null,-.024,1.433,.238,.978,.049,.011)
 for(let j=-4;j<=4;j++)box(steel,j*.105-.024,1.435,.242,.011,.129,.012)
 for(const [x,y,z] of [[-.507,1.89,-.095],[.466,2.025,-.17]]){
  box(steel,x,y+.109,z,.018,.23,.018)
  box(null,x,y+.233,z,.032,.031,.032)
 }
 save()
 return levels
}

// Dos lotes por centro. Se reutilizan incluso al cargar otra partida.
export function cityGrowth(){
 let levels
 const structure=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.28})
 const lights=[]
 return (root,team)=>{
  levels??=architecture()
  const bulbs=lights[team]??=new T.MeshBasicMaterial()
  const frame=new T.Mesh(levels[1][0],structure),windows=new T.Mesh(levels[1][1],bulbs)
  // La superficie interactiva sigue siendo la del centro original.
  frame.raycast=windows.raycast=()=>{}
  frame.visible=windows.visible=false
  frame.receiveShadow=true
  root.add(frame,windows)
  return (level,night,powered)=>{
   frame.visible=windows.visible=level>0
   if(!level)return
   frame.geometry=levels[level][0]
   windows.geometry=levels[level][1]
   if(powered)bulbs.color.setRGB(.68+night*3,.75+night*1.65,.76+night*.44)
   else bulbs.color.setRGB(.032,.055,.069)
  }
 }
}
