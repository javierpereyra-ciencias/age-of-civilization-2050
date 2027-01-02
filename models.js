import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {surface} from './archSurface.js'
export {modelLight} from './archSurface.js'

// Prototipos compartidos. Cada bloque rígido se hornea en una única malla.
const cache = new Map()
const P = Math.PI, white = 0xe0ded2, ice = 0xb1b9b8, dark = 0x37444b, glass = 0x254455
const steel = 0x8c9ca1, ink = 0x121a20, gold = 0xf4a82b, tire = 0x191d22
const curtain=0x395575, photovoltaic=0x4772b4, concrete=0xb6ad99, trim=0xd9b075
const mineral=[0x245779,0x4da7cb,0x94dded,0x286491]
const copper=[0xae5834,0xe79461,0xe3a777,0x91472c]
const teamPaint=[0x00b0a3,0xe04034,0x8d54db]
// Acabados propios de la pieza que se está armando: color → [acabado, suciedad].
// 11 tela de camuflaje, 12 chapa camuflada, 13 chaleco y correaje, 14 pintura del bando, 15 pintura civil.
const coats=new Map()
let airborne=false
function finishFor(c,lit){
  if(lit)return [.32,.08,3,0]
  if(coats.has(c)){
    const [kind,mud]=coats.get(c)
    return [kind===11?.95:kind===13?.86:.58,kind===11||kind===13?0:.16,kind,mud]
  }
  if(c===curtain)return [.094,.18,1,0]
  if(c===photovoltaic)return [.21,.24,2,0]
  if(c===glass)return [.12,.21,6,0]
  if(c===steel||c===trim)return [.265,.74,0,.83]
  if(copper.includes(c))return [.38,.57,7,.71]
  if([0x544d46,0x696156,0x4e5454,0x625949,0x989487].includes(c))return [.83,.04,8,.68]
  if(teamPaint.includes(c))return [.36,.17,5,.34]
  if(mineral.includes(c))return [.16,.23,4,.29]
  if(c===concrete||c===tire)return [.91,0,0,1]
  if(c===white||c===ice)return [.54,.19,0,.72]
  return [.49,.23,0,.41]
}
const V = (x,y,z) => new T.Vector3(x,y,z)
const cube = new T.BoxGeometry()
function batch(parent){
  const parts = []
  function put(g,c,x,y,z,w,h,d,rotation,lit=false){
    // Mantener los índices originales permite reutilizar vértices con idénticos
    // atributos, sin soldar aristas, UV ni normales distintas.
    const geo = g.clone()
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    if(!geo.hasAttribute('uv'))geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
    geo.scale(w,h,d)
    if(rotation) geo.applyQuaternion(rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    geo.translate(x,y,z)
    const count = geo.attributes.position.count, color = new T.Color(c)
    const values = new Float32Array(count*3), params=new Float32Array(count*4)
    const coating=finishFor(c,lit), {position,normal}=geo.attributes
    for(let i=0;i<count;i++){
      const height=position.getY(i)
      const contact=airborne?.9:.54+.46*T.MathUtils.smoothstep(height,.04,.41)
      const ao=lit?1:contact*(.83+.17*normal.getY(i))
      values.set([color.r*ao,color.g*ao,color.b*ao],3*i)
      params.set(coating,4*i)
    }
    geo.setAttribute('color',new T.BufferAttribute(values,3))
    geo.setAttribute('finish',new T.BufferAttribute(params,4))
    parts.push(geo)
  }
  const b = (...args)=>put(cube,...args)
  const lamp = (c,x,y,z,w,h,d,r)=>b(c,x,y,z,w,h,d,r,true)
  function cyl(c,x,y,z,r,h,n=12,top=r,rot){
    put(new T.CylinderGeometry(top,r,h,n),c,x,y,z,1,1,1,rot)
  }
  function beam(c,start,end,r,n=6){
    const a = V(...start), delta = V(...end).sub(a), mid = a.addScaledVector(delta,.5)
    cyl(c,mid.x,mid.y,mid.z,r,delta.length(),n,r,new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize()))
  }
  function ring(c,x,y,z,r,t,rot=[P/2,0,0],lit=false){
    put(new T.TorusGeometry(r,t,5,24),c,x,y,z,1,1,1,rot,lit)
  }
  function dome(c,x,y,z,w,h,d){
    put(new T.SphereGeometry(1,14,7,0,P*2,0,P/2),c,x,y,z,w,h,d)
  }
  // Estratos [elevación, ancho, fondo, chaflán, centro X, centro Z].
  // Se mantienen aristas duras y UV continuas a escala de la fachada.
  function loft(c,levels,pitch=.088,segments=1){
    const pts=[],uv=[]
    function tri(a,b,c,u,v,w){
      pts.push(...a,...b,...c);uv.push(...u,...v,...w)
    }
    function corners([y,w,d,r,x=0,z=0]){
      const X=w*.5,Z=d*.5
      // Los arcos son tangentes a los paños rectos. El chaflán simple
      // corresponde al caso de un único segmento por esquina.
      r=Math.min(r,X*.98,Z*.98)
      const path=[]
      for(let j=0;j<4;j++){
        const cx=x+(j<2?1:-1)*(X-r),cz=z+(j===0||j===3?1:-1)*(Z-r)
        for(let i=0;i<=segments;i++){
          const a=(1-j-i/segments)*P/2
          path.push([cx+r*Math.cos(a),y,cz+r*Math.sin(a)])
        }
      }
      path.unshift(path.pop())
      return path
    }
    let lower=corners(levels[0])
    for(let i=1;i<levels.length;i++){
      const upper=corners(levels[i])
      const baseY=levels[0][0],v=(levels[i-1][0]-baseY)/(8*pitch),t=(levels[i][0]-baseY)/(8*pitch)
      for(let j=0;j<lower.length;j++){
        const k=(j+1)%lower.length,a=lower[j],b=lower[k],c=upper[k],d=upper[j]
        const u=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/(pitch*.67)))/8
        tri(a,b,c,[0,v],[u,v],[u,t]);tri(a,c,d,[0,v],[u,t],[0,t])
      }
      const horizontal=p=>[p[0]*1.7,p[2]*1.7]
      for(let j=1;j<lower.length-1;j++){
        if(i===1)tri(lower[0],lower[j+1],lower[j],horizontal(lower[0]),horizontal(lower[j+1]),horizontal(lower[j]))
        if(i===levels.length-1)tri(upper[0],upper[j],upper[j+1],horizontal(upper[0]),horizontal(upper[j]),horizontal(upper[j+1]))
      }
      lower=upper
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    put(g,c,0,0,0,1,1,1)
  }
  function finish(){
    if(!parts.length)return
    const mesh = new T.Mesh(mergeGeometries(parts),surface)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
  }
  return {b,cyl,lamp,beam,ring,dome,finish,put,loft}
}

const radii = {hq:4, factory:3, lab:2.5, barracks:2, solar:2, wind:2, hydro:2, nuclear:2, silo:2.4, tower:2, turret:1.45, siren:1.25, mine:.6,
  worker:.8,tank:.85,tomahawk:1.05,drone:.8,heli:1.6,metal:1.6,crystal:1.6,soldier:.85,gunner:.85,cluster:.85,boat:1,para:.85,plane:2.5,architect:.85,engineer:.85,geologist:.85}
function build(type,team){
  const root = new T.Group()
  const teamColor = teamPaint[team] ?? steel
  coats.clear()
  airborne=type==='heli'||type==='drone'||type==='plane'
  const coat=(kind,mud,...colors)=>colors.forEach(c=>coats.set(c,[kind,mud]))
  if(type==='tank'||type==='tomahawk'||type==='worker'){
    coat(12,1,0x66705a,0x77806a)
    coat(14,1,teamColor)
    if(type==='worker')coat(15,1,gold,white,0xbb6a1b,0xbf7022,0xbd7919)
  }
  if(airborne){
    coat(12,0,0x425458,0x47565c,0x59645a,0x4c574e)
    coat(14,0,teamColor)
  }
  const light = [0x53fff8,0xff755f,0xd799ff][team] ?? 0xffdb80
  const {b,cyl,lamp,beam,ring,dome,finish,put,loft} = batch(root)
  function spin(x,y,z,axis,speed,draw,drive=false){
    const group = new T.Group()
    group.position.set(x,y,z)
    group.userData = {axis,speed,drive}
    const part = batch(group)
    draw(part)
    part.finish()
    root.add(group)
  }
  function plinth(c,x,y,z,w,h,d,ch=.044){
    const bevel=Math.min(.006,h*.19,ch*.16)
    const round=['hq','worker'].includes(type)
    const base=[y,w,d,ch,x,z],top=[y+h,w,d,ch,x,z]
    const profile=round&&c!==curtain&&c!==glass?
      [base,[y+h-bevel,w,d,ch,x,z],[y+h,w-2*bevel,d-2*bevel,ch-bevel,x,z]]:[base,top]
    loft(c,profile,.088,round?3:1)
  }
  function fence(x,y,z,n,dx,dz,h=.077){
    for(let j=0;j<=n;j++)b(ice,x+j*dx,y+h*.5,z+j*dz,.007,h,.007)
    for(const f of [.43,1])b(steel,x+n*dx*.5,y+h*f,z+n*dz*.5,Math.abs(n*dx)+.006,.006,Math.abs(n*dz)+.006)
  }
  function planter(x,y,z,w,d){
    b(0x37342d,x,y+.008,z,w+.021,.016,d+.02)
    b(concrete,x,y+.023,z,w,.039,d)
    b(0x343627,x,y+.044,z,w-.012,.005,d-.012)
    const n=Math.max(3,Math.floor(w/.044))
    for(let i=0;i<n;i++){
      const dx=w*((i+.5)/n-.5)
      const h=.039+.021*Math.sin(i*2.65+x*16)
      const offset=.171*d*Math.sin(i*2.15)
      put(new T.IcosahedronGeometry(1),[0x77802b,0xa4a752,0x41542b,0x647632][i%4],x+dx,y+.048+h*.3,z+offset,w/n*.79,h,d*.398,[.05,i,.18])
      if(i%2===0)put(new T.IcosahedronGeometry(1),0x8f932e,x+dx,y+.068+h*.42,z-offset,w/n*.49,h*.61,d*.252,[.29,i,.33])
    }
  }
  // Losas de acceso, juntas, drenajes, pilonas de iluminación y señalética vial.
  function apron(){
    const rural=type==='wind'||type==='solar'
    const core=type==='hq'||type==='lab'
    const c=rural?.26:.108
    loft(concrete,[[-.215,1.74,1.7,c],[.07,1.697,1.65,c],[.09,1.66,1.61,c]])
    plinth(rural?0x847f68:core?0x918f84:0x5a6060,0,.09,0,1.636,.015,1.584,c)
    for(const s of [-1,1]){
      b(steel,.737*s,.106,0,.044,.006,1.17)
      for(let i=-3;i<=3;i++) b(ink,.737*s,.112,i*.164,.035,.007,.024)
      if(!rural){
        for(let j=-1;j<=1;j++)b(concrete,s*.724,.124,j*.393,.115,.032,.377)
        for(const t of [-1,1]){
          const x=s*.692,z=t*.676
          b(dark,x,.177,z,.033,.137,.033)
          b(steel,x,.244,z,.054,.012,.046)
          lamp(0xffe0a3,x,.226,z,.041,.021,.039)
        }
      }
    }
    b(core?concrete:0x535655,0,.067,.808,.52,.076,.415,[.328,0,0])
    for(const s of [-1,1]){
      b(ice,.248*s,.111,.811,.016,.022,.423,[.328,0,0])
      if(core)planter(.461*s,.11,.661,.312,.127)
    }
    if(core){
      for(let i=0;i<6;i++)b(0x746d5f,0,.154-.0182*i,.684+i*.054,.469,.003,.006,[.328,0,0])
    }else for(let i=0;i<4;i++)b(white,0,.155-.025*i,.684+i*.073,.018,.009,.043,[.328,0,0])
    if(!rural&&type!=='hq'){
      // Cartel luminoso bajo, conserva la identidad durante el ciclo nocturno.
      b(ink,-.488,.18,.749,.244,.146,.022)
      b(teamColor,-.488,.188,.762,.23,.115,.008)
      for(let i=0;i<3;i++)lamp(light,-.538+i*.05,.192,.77,.017,.069,.01,[0,0,-.45])
    }
  }
  function antenna(x,y,z,h){
    cyl(steel,x,y+h*.5,z,.013,h,6,.0045)
    cyl(white,x,y+h*.32,z,.018,h*.36,6)
    if(type==='hq'){
      cyl(dark,x,y+.017,z,.031,.035,8)
      for(const s of [-1,1]){
        const u=x+s*.026
        b(steel,x,y+h*.38,z,.067,.011,.01)
        b(ice,u,y+h*.4,z,.013,h*.266,.019)
        beam(steel,[x+s*.067,y,z],[x,y+h*.3,z],.003,4)
      }
      cyl(0xd12e16,x,y+h*.839,z,.011,.06,6)
    }
    lamp(0xff3821,x,y+h,z,.021,.024,.021)
  }
  function block(x,y,z,w,d,floors,step=.15){
    const top=y+floors*step,ch=Math.min(.063,w*.12,d*.12)
    loft(curtain,[[y,w,d,ch,x,z],[top,w,d,ch,x,z]],step*.5,type==='hq'?3:1)
    for(let i=1;i<=floors;i++){
      plinth(i===floors?white:ice,x,y+i*step-.014,z,w+.024,.017,d+.024,ch)
    }
    for(const s of [-1,1]){
      b(white,x+s*(w/2-ch),y+floors*step/2,z,.017,floors*step,d+.027)
      for(let j=-2;j<=2;j++)b(steel,x+s*w*.5,y+floors*step/2,z+j*(d-2*ch)*.194,.007,floors*step,.005)
    }
    plinth(type==='hq'?steel:teamColor,x,top,z,w+.014,.03,d+.014,ch)
    plinth(white,x,top+.033,z,w+.046,.035,d+.048,ch)
    plinth(dark,x,top+.068,z,w-.04,.012,d-.04,ch)
    return top+.08
  }
  function helipad(x,y,z,r){
    cyl(dark,x,y,z,r,.036,24)
    ring(white,x,y+.021,z,r*.93,.005)
    for(let i=0;i<8;i++){
      const a=i*P/4
      lamp(0xffb23a,x+Math.cos(a)*r*.99,y+.024,z+Math.sin(a)*r*.99,.013,.012,.013)
    }
    for(const s of [-1,1])b(white,x+s*r*.23,y+.023,z,r*.125,.012,r*.75)
    b(white,x,y+.023,z,r*.46,.013,r*.12)
  }
  function vent(x,y,z){
    b(ink,x,y+.006,z,.248,.014,.247)
    b(white,x,y+.05,z,.21,.1,.22)
    cyl(ink,x,y+.103,z,.081,.013,20)
    cyl(steel,x,y+.114,z,.021,.014)
    for(let j=0;j<4;j++)b(dark,x,y+.112,z,.016,.006,.138,[0,j*P/4,0])
    for(let j=-2;j<=2;j++)b(steel,x,y+.058+j*.012,z+.111,.145,.006,.006)
  }
  if(radii[type]>=2&&type!=='plane')apron()
  switch(type){
    case 'hq': {
      // Mirador del Sur. Doble piel de vidrio y dos pórticos inclinados.
      // La torre central se estrecha y desplaza hacia el río en la coronación.
      plinth(white,0,.106,-.03,1.397,.059,1.208,.171)
      plinth(curtain,0,.165,-.035,1.292,.204,1.132,.142)
      plinth(teamColor,0,.348,-.035,1.338,.036,1.172,.139)
      plinth(white,0,.384,-.035,1.398,.031,1.213,.146)
      plinth(0x55534c,0,.416,-.035,1.314,.013,1.147,.142)
      for(const s of [-1,1]){
        b(0x252728,s*.424,.433,-.126,.451,.011,.809)
        b(ice,s*.602,.448,.356,.014,.052,.159)
      }
      const tiers=[
        [.402,.685,.63,.146,-.039,-.207],
        [.923,.652,.614,.139,-.057,-.19],
        [1.429,.571,.565,.124,-.09,-.168],
        [1.933,.475,.512,.099,-.106,-.194],
        [2.09,.441,.474,.091,-.107,-.211]
      ]
      loft(curtain,tiers,.063,3)
      for(let i=0;i<tiers.length;i++){
        const [y,w,d,c,x,z]=tiers[i]
        if(i===3||i===4||i===0){
          plinth(i===3?teamColor:white,x,y,z,w+.039,i===3?.049:.031,d+.039,c)
          plinth(dark,x,y-.018,z,w+.018,.018,d+.019,c)
        }else plinth(steel,x,y,z,w+.006,.006,d+.006,c)
        if(i===0)continue
        const [Y,W,D,C,X,Z]=tiers[i-1]
        for(const s of [-1,1]){
          const point=(u,v)=>[x+s*(w/2-u),y,z+v]
          const prev=(u,v)=>[X+s*(W/2-u),Y,Z+v]
          beam(white,prev(C,D/2),point(c,d/2),.02,8)
          beam(white,prev(0,-D/2+C),point(0,-d/2+c),.016,8)
          for(const angle of [.39,.78,1.17]){
            const u=1-Math.sin(angle),v=1-Math.cos(angle)
            beam(steel,prev(C*u,D/2-C*v),point(c*u,d/2-c*v),.003,4)
          }
          beam(white,prev(C,-D/2),point(c,-d/2),.018)
          for(const f of [.02,.23,.49,.75,.98]){
            beam(steel,prev(0,D/2-C-(D-2*C)*f),point(0,d/2-c-(d-2*c)*f),.0034,4)
          }
        }
        for(const f of [-.32,-.16,0,.16,.32]){
          beam(steel,[X+(W-2*C)*f,Y,Z+D/2],[x+(w-2*c)*f,y,z+d/2],.0035,4)
        }
      }
      // Corona técnica, antenas asimétricas y balizas aeronáuticas.
      plinth(steel,-.107,2.121,-.211,.397,.048,.414,.091)
      plinth(glass,-.107,2.169,-.211,.342,.085,.345,.087)
      plinth(white,-.107,2.254,-.211,.371,.022,.373,.091)
      plinth(0x827b71,-.107,2.276,-.211,.336,.007,.341,.089)
      for(let i=0;i<12;i++){
        const a=i*P/6
        const x=-.107+.174*Math.cos(a),z=-.211+.174*Math.sin(a)
        b(steel,x,2.299,z,.005,.041,.005)
      }
      ring(steel,-.107,2.319,-.211,.174,.003)
      lamp(light,-.107,2.235,-.036,.191,.016,.012)
      antenna(-.152,2.277,-.263,.407)
      antenna(-.027,2.277,-.158,.184)
      for(let i=0;i<3;i++)b(ice,-.199,2.315,-.174+i*.054,.043,.075,.031)
      // Alas independientes con terrazas y salas técnicas.
      const west=block(-.481,.428,-.095,.343,.686,6,.128)
      const east=block(.433,.428,-.178,.399,.69,4,.135)
      for(const s of [-1,1]){
        const x=s<0?-.481:.433,y=s<0?west:east,z=s<0?-.095:-.178
        vent(x,y,z-.108)
        fence(x-.113,y,z-.31,4,.056,0)
        fence(x+s*.15,y,z-.246,6,0,.08)
        planter(x,y,z+.18,.269,.131)
        for(let i=0;i<4;i++)b(white,x-.119+i*.08,y+.047,z+.244,.006,.073,.006)
        b(steel,x,y+.083,z+.244,.255,.005,.006)
        for(let j=0;j<3;j++)b(steel,x+.132*s,y+.032,z-.181+.08*j,.035,.063,.064)
      }
      // Helipuerto, marquesina y escalinata de ingreso.
      helipad(-.293,.451,.342,.252)
      for(let j=0;j<4;j++)b(ice,0,.121+j*.021,.678-j*.046,.412-j*.018,.037,.056)
      b(glass,0,.255,.563,.329,.152,.113)
      for(let i=-2;i<=2;i++)b(dark,.077*i,.261,.624,.007,.139,.011)
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const x=s*(.354+j*.054),y=.112+j*.048
          b(concrete,x,y,.657,.046,.079+j*.096,.195)
          planter(x,y+.04+j*.048,.663,.045,.152)
        }
        fence(s*.648,.431,-.442,7,0,.119)
      }
      b(teamColor,0,.348,.631,.511,.03,.214)
      for(let i=-3;i<=3;i++)b(0x54928b,i*.07,.365,.631,.004,.006,.212)
      lamp(0xffebbf,0,.33,.732,.457,.012,.011)
      for(const s of [-1,1]){
        beam(white,[s*.179,.143,.686],[s*.229,.349,.659],.012)
        b(steel,s*.083,.26,.624,.014,.131,.012)
      }
      for(const s of [-1,1]){
        for(let i=0;i<4;i++)planter(.673*s,.143,.315-i*.184,.086,.168)
        b(steel,.712*s,.196,.038,.006,.006,.746)
        for(let j=0;j<5;j++)b(ice,.712*s,.17,.401-j*.18,.008,.055,.008)
      }
      planter(.411,.432,.439,.325,.111)
      for(let i=0;i<3;i++){
        b(steel,.247+i*.117,.449,.289,.077,.044,.087)
        b(photovoltaic,.247+i*.117,.477,.289,.102,.024,.133,[.27,0,0])
      }
      break
    }
    case 'barracks': {
      // Dos pabellones de techo curvo, torre de vigilancia, polígono y mástil.
      const olive=0x5d6547,khaki=0x8a8260
      for(const [x,z,w,d] of [[-.36,-.2,.58,1.02],[.33,-.38,.52,.62]]){
        plinth(concrete,x,.106,z,w+.05,.05,d+.05,.03)
        plinth(khaki,x,.156,z,w,.25,d,.03)
        // Bóveda en tramos: cada escalón achica el ancho.
        for(let k=0;k<6;k++){
          const at=a=>[.4+.2*Math.sin(a),w*Math.max(.05,Math.cos(a))+.03,d+.05,.004,x,z]
          loft(olive,[at(k/6*P/2),at((k+1)/6*P/2)])
        }
        const n=Math.round(d/.17)
        for(let k=0;k<=n;k++)for(const s of [-1,1])b(steel,x+s*(w/2+.012),.28,z-d/2+k*d/n,.02,.26,.022)
        for(let k=0;k<n;k++)for(const s of [-1,1])lamp(0xffd79a,x+s*(w/2+.004),.3,z-d/2+(k+.5)*d/n,.008,.062,.09)
        b(ink,x,.27,z+d/2+.006,.2,.22,.016)
        b(teamColor,x,.4,z+d/2+.014,w*.8,.045,.02)
        lamp(0xffdda5,x,.45,z+d/2+.018,.11,.016,.014)
      }
      for(const s of [-1,1])for(const t of [-1,1])beam(steel,[.55+s*.11,.1,.22+t*.11],[.55+s*.075,.82,.22+t*.075],.012)
      for(let k=0;k<3;k++)for(const s of [-1,1])beam(steel,[.45,.16+k*.22,.22+s*.1],[.64,.36+k*.22,.22+s*.085],.006,4)
      b(khaki,.55,.86,.22,.27,.1,.27)
      b(ink,.55,.95,.22,.22,.09,.22)
      plinth(teamColor,.55,.99,.22,.31,.035,.31,.03)
      lamp(light,.55,.9,.362,.1,.03,.012)
      antenna(.62,1.02,.16,.3)
      // Bolsas de arena, cajones y blancos de práctica.
      for(let k=0;k<7;k++)for(let y=0;y<2;y++)b(0x9a8a62,-.03+k*.078+(y?.03:0),.128+y*.042,.56,.07,.038,.06)
      for(const [x,z,h] of [[.12,.06,.1],[.23,.07,.07],[.14,.17,.07]])b(olive,x,.106+h/2,z,.1,h,.09)
      for(let k=0;k<3;k++){
        b(0x6b4c2c,.08+k*.13,.18,.38,.014,.15,.014)
        cyl(white,.08+k*.13,.27,.38,.05,.014,16)
        cyl(0xc93a26,.08+k*.13,.279,.38,.026,.012,12)
      }
      cyl(ice,-.62,.5,.5,.01,.8,8)
      b(teamColor,-.51,.82,.5,.21,.13,.008)
      break
    }
    case 'factory': {
      // Naves con cubierta dentada, pasarelas de servicio y andenes.
      plinth(concrete,0,.106,-.081,1.289,.432,1.063,.083)
      plinth(curtain,0,.538,-.081,1.292,.118,1.065,.077)
      plinth(teamColor,0,.656,-.081,1.332,.051,1.102,.076)
      for(let j=-3;j<=3;j++){
        for(const s of [-1,1]){
          b(steel,s*.653,.402,j*.125-.061,.027,.566,.032)
          b(steel,s*.663,.511,j*.125-.061,.029,.021,.127)
        }
      }
      for(const s of [-1,1]){
        const x=s*.317
        b(dark,x,.312,.468,.501,.397,.039)
        b(ink,x,.296,.498,.448,.363,.032)
        for(let i=0;i<8;i++)b(steel,x,.305+i*.026,.517,.411,.021,.022)
        for(const t of [-1,1]){
          b(gold,x+t*.212,.217,.524,.027,.215,.037)
          b(ink,x+t*.212,.244,.525,.031,.055,.042)
          b(gold,x+t*.205,.111,.663,.018,.01,.303)
        }
        b(ice,x,.532,.514,.529,.022,.125)
        lamp(0xffc16e,x,.503,.561,.328,.019,.018)
        b(steel,x,.713,-.062,.612,.027,1.179)
        for(let i=0;i<5;i++){
          const z=-.491+i*.218
          b(ice,x,.778,z,.593,.025,.234,[.403,0,0])
          b(glass,x,.772,z-.104,.56,.081,.021)
          b(steel,x,.827,z-.104,.601,.011,.029)
          for(let j=-1;j<=1;j++)b(steel,x+j*.174,.796,z,.017,.011,.219,[.403,0,0])
        }
      }
      for(const x of [-.551,-.346]){
        cyl(dark,x,.627,-.601,.103,1.017)
        cyl(ice,x,.908,-.601,.078,.81,16,.058)
        for(let i=0;i<3;i++)cyl(0xac4733,x,1.041+i*.102,-.601,.076-i*.004,.052)
        cyl(ink,x,1.315,-.601,.046,.012)
        lamp(0xff4439,x,1.328,-.55,.012,.016,.015)
      }
      for(let i=0;i<2;i++){
        const x=.185+i*.277
        cyl(steel,x,.582,-.609,.127,.91,16)
        dome(ice,x,1.037,-.609,.127,.089,.127)
        cyl(teamColor,x,.925,-.609,.133,.055,16)
        beam(steel,[x,1.12,-.61],[x,1.12,-.337],.026)
        beam(steel,[x,1.12,-.337],[x,.74,-.337],.026)
        cyl(ink,x,1.133,-.609,.043,.022,12)
        ring(white,x,1.047,-.609,.126,.009)
      }
      b(dark,0,.863,-.461,1.249,.023,.119)
      fence(-.582,.876,-.409,12,.098,0,.112)
      for(const s of [-1,1]){
        b(steel,.692*s,.425,-.399,.087,.018,.352)
        fence(.733*s,.434,-.564,4,0,.082,.087)
        for(const x of [.05,.12])b(steel,(.567+x)*s,.64,-.408,.012,.497,.012)
        for(let j=0;j<8;j++)b(ice,.652*s,.463+j*.055,-.408,.082,.009,.012)
      }
      break
    }
    case 'lab': {
      cyl(concrete,0,.19,0,.703,.16,24,.661)
      cyl(curtain,0,.519,0,.611,.514,32)
      for(let i=0;i<24;i++){
        const a=i*P/12
        beam(ice,[.66*Math.cos(a),.203,.66*Math.sin(a)],[.62*Math.cos(a+.129),.786,.62*Math.sin(a+.129)],.012)
      }
      for(const y of [.277,.454,.624,.777])cyl(y===.624?teamColor:white,0,y,0,.656,.039,32)
      cyl(steel,0,.811,0,.615,.04,32)
      dome(glass,0,.829,0,.481,.481,.481)
      const point=(angle,slope)=>[.484*Math.cos(angle)*Math.cos(slope),.834+.484*Math.sin(slope),.484*Math.sin(angle)*Math.cos(slope)]
      for(let i=0;i<12;i++){
        const a=i*P/6
        for(let j=0;j<4;j++){
          const k=j*P/8,t=(j+1)*P/8
          beam(ice,point(a,k),point(a,t),.009,4)
          if(j<3)beam(steel,point(a,k),point(a+P/6,t),.006,4)
        }
      }
      for(const k of [1,2,3])ring(steel,0,.834+.484*Math.sin(k*P/8),0,.484*Math.cos(k*P/8),.011)
      ring(light,0,.832,0,.548,.011,undefined,true)
      plinth(glass,0,.109,.602,.443,.243,.238,.044)
      plinth(teamColor,0,.352,.602,.503,.036,.279,.056)
      spin(0,1.302,0,'y',.67,({cyl,beam,dome})=>{
        cyl(steel,0,.057,0,.065,.13)
        dome(white,0,.135,0,.173,.059,.173)
        cyl(steel,0,.207,0,.177,.034,16,.19)
        beam(ice,[0,.207,0],[0,.269,.033],.013)
      })
      break
    }
    case 'solar': {
      for(const s of [-1,1])fence(s*.772,.105,-.598,8,0,.149,.18)
      for(const z of [-.51,0,.51]){
        for(const x of [-.36,.36]){
          for(const s of [-1,1]){
            cyl(steel,x+.185*s,.23,z,.019,.247,8)
            beam(steel,[x+.185*s,.209,z],[x+.185*s,.389,z-.127],.013)
          }
          b(ice,x,.383,z,.706,.031,.464,[.45,0,0])
          for(let j=-1;j<=1;j++){
            b(photovoltaic,x+j*.229,.403,z+.011,.218,.016,.443,[.45,0,0])
          }
          b(steel,x,.417,z+.014,.693,.011,.008,[.45,0,0])
          b(teamColor,x,.292,z+.209,.692,.023,.015,[.45,0,0])
        }
      }
      b(ice,.689,.217,.714,.156,.229,.129)
      b(dark,.689,.248,.781,.128,.089,.016)
      lamp(light,.698,.241,.795,.043,.018,.009)
      break
    }
    case 'wind': {
      for(const s of [-1,1]){
        fence(.731*s,.105,-.484,6,0,.162,.161)
        fence(.24*s,.105,.69,2,s*.147,0,.161)
        b(ice,s*.491,.264,.424,.142,.304,.228)
        for(let i=0;i<6;i++)b(dark,s*.491,.235+i*.024,.541,.116,.011,.012)
      }
      for(let i=0;i<12;i++){
        const a=i*P/6
        cyl(steel,.258*Math.cos(a),.241,.258*Math.sin(a),.018,.027,6)
      }
      cyl(concrete,0,.169,0,.381,.128,20,.322)
      cyl(teamColor,0,.32,0,.16,.191,20,.123)
      cyl(white,0,1.49,0,.123,2.183,20,.058)
      for(let i=0;i<4;i++)cyl(ice,0,.671+i*.543,0,.121-i*.0162,.021,20)
      loft(white,[[2.478,.18,.381,.042,0,-.061],[2.571,.224,.51,.058,0,-.017],[2.701,.194,.489,.043,0,-.02]])
      b(teamColor,0,2.612,-.262,.145,.087,.013)
      for(let j=-2;j<=2;j++)b(steel,0,2.705,-.083+j*.038,.153,.016,.021)
      lamp(0xff531c,0,2.726,-.218,.029,.045,.029)
      spin(0,2.59,.267,'z',1.27,({put,cyl})=>{
        for(let i=0;i<3;i++){
          const a=2*P*i/3
          const blade=(c,r,t,w,q)=>{
            const g=new T.CylinderGeometry(q,w,t-r,8).scale(1,1,.366).rotateY(.262)
            put(g,c,-Math.sin(a)*(r+t)/2,Math.cos(a)*(r+t)/2,0,1,1,1,[0,0,a])
          }
          blade(ice,.046,.193,.034,.041)
          blade(white,.189,.366,.041,.071)
          blade(white,.364,1.117,.071,.023)
          blade(teamColor,1.115,1.237,.023,.009)
        }
        cyl(ice,0,0,0,.103,.165,16,.034,[P/2,0,0])
      })
      block(-.405,.11,-.43,.399,.34,1)
      b(dark,.024,.258,.149,.087,.207,.024)
      break
    }
    case 'hydro': {
      fence(-.646,.745,.21,12,.108,0,.099)
      fence(-.609,1.027,-.552,10,.121,0,.092)
      plinth(concrete,0,.111,-.197,1.462,.601,.842,.092)
      plinth(curtain,0,.712,-.299,1.339,.223,.502,.056)
      plinth(teamColor,0,.935,-.299,1.374,.045,.536,.064)
      plinth(ice,0,.98,-.299,1.447,.047,.57,.073)
      for(const s of [-1,1]){
        b(concrete,.692*s,.437,.312,.122,.651,.753)
        b(steel,.692*s,.772,.312,.143,.036,.773)
      }
      for(let i=-2;i<=2;i++){
        const x=.289*i
        b(concrete,x,.41,.427,.072,.336,.854,[.723,0,0])
        b(white,x,.844,-.052,.042,.213,.043)
        b(steel,x,.861,.134,.032,.201,.036)
        if(i<2){
          b(0x166784,x+.144,.395,.42,.233,.193,.793,[.723,0,0])
          b(0x36869c,x+.144,.46,.479,.228,.023,.766,[.723,0,0])
          b(0xc2e9e6,x+.144,.213,.787,.231,.027,.102,[.723,0,0])
          for(let j=0;j<4;j++)b(j%2?0x9fd0cd:0x73afbe,x+.071+.046*j,.463,.496,.016,.03,.564-.078*Math.sin(i+j),[.723,0,0])
        }
      }
      b(gold,0,.967,.134,1.318,.046,.041)
      b(steel,0,.886,.134,1.301,.024,.022)
      for(const x of [-.44,0,.44])vent(x,1.027,-.285)
      break
    }
    case 'nuclear': {
      // Perfil de revolución de las torres de refrigeración.
      for(const x of [-.369,.369]){
        const profile=[[.364,.196],[.345,.341],[.274,.688],[.224,.988],[.218,1.117],[.225,1.241],[.245,1.398],[.297,1.641],[.268,1.641],[.219,1.398],[.202,1.241]]
        put(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),concrete,x,0,-.268,1,1,1)
        for(let j=0;j<12;j++){
          const a=j*P/6
          b(steel,x+.289*Math.cos(a),1.685,-.268+.289*Math.sin(a),.006,.057,.006)
        }
        ring(steel,x,1.712,-.268,.289,.004)
        cyl(ink,x,1.236,-.268,.203,.011,24)
        ring(white,x,1.645,-.268,.283,.019)
        for(let i=0;i<16;i++){
          const a=i*P/8
          beam(steel,[x+.374*Math.cos(a),.11,-.268+.374*Math.sin(a)],[x+.35*Math.cos(a+.236),.223,-.268+.35*Math.sin(a+.236)],.017)
        }
        ring(teamColor,x,1.492,-.268,.267,.018)
        ring(ice,x,.346,-.268,.345,.016)
        lamp(0xff3d1e,x,1.68,-.006,.027,.034,.026)
        for(const side of [-1,1]){
          b(ink,x+side*.23,.235,.004,.079,.039,.045)
          lamp(0xffc463,x+side*.23,.233,.031,.059,.022,.012)
        }
      }
      cyl(steel,-.303,.334,.39,.335,.45,24)
      cyl(teamColor,-.303,.556,.39,.341,.073,24)
      dome(white,-.303,.592,.39,.331,.312,.331)
      ring(ice,-.303,.41,.39,.334,.024)
      block(.363,.117,.425,.527,.48,2)
      vent(.361,.497,.424)
      for(let i=0;i<3;i++)beam(steel,[-.31,.273+i*.074,.697],[.313,.273+i*.074,.697],.023)
      break
    }
    case 'mine': {
      // Surco excavado, borde irregular de terrones húmedos y grava más clara.
      // Se hornea junto al plato. La vista omite el conjunto si está oculto.
      cyl(0x493628,0,.015,0,.97,.06,18,.87)
      const clod=new T.IcosahedronGeometry(1)
      for(let i=0;i<31;i++){
        const a=i*2.39996,r=.73+.39*((i*7)%17)/16
        const s=.14+.07*Math.cos(i*1.37),h=.10+.055*Math.sin(i*3.9)
        put(clod,[0x8d6944,0x76593e,0x503722,0x69523c,0xaa8d65][i%5],r*Math.cos(a),.041,r*Math.sin(a),s,h,s*1.4,[.13,-a,.24])
      }
      cyl(0x46513a,0,.09,0,.74,.18,20,.68)
      cyl(dark,0,.2,0,.42,.06,20,.38)
      ring(teamColor,0,.19,0,.56,.045)
      for(let i=0;i<6;i++){
        const a=i*P/3
        cyl(steel,.47*Math.cos(a),.19,.47*Math.sin(a),.031,.03,6)
      }
      lamp(light,0,.25,0,.12,.05,.12)
      break
    }
    case 'silo': {
      // Pozo reforzado, dos compuertas corridas, torre de servicio y misil a la vista cuando está listo.
      cyl(concrete,0,.17,0,.72,.17,24,.68)
      cyl(ink,0,.262,0,.41,.02,24)
      ring(steel,0,.27,0,.43,.035)
      ring(light,0,.3,0,.5,.012,undefined,true)
      for(const s of [-1,1]){
        b(dark,.6*s,.31,0,.33,.075,.72)
        b(teamColor,.6*s,.352,0,.25,.014,.6)
        for(let j=-2;j<=2;j++)b(gold,.462*s,.352,j*.13,.045,.016,.06,[0,.6,0])
      }
      for(const x of [-.13,.13])for(const z of [-.66,-.5])beam(steel,[x,.2,z],[x,1.42,z],.018)
      for(let j=0;j<6;j++){
        const y=.3+j*.2
        beam(steel,[-.13,y,-.5],[.13,y+.2,-.5],.011)
        beam(steel,[-.13,y,-.66],[-.13,y+.2,-.5],.011)
        beam(steel,[.13,y+.2,-.66],[.13,y,-.5],.011)
      }
      b(teamColor,0,1.44,-.58,.34,.05,.24)
      b(steel,0,1.2,-.42,.07,.04,.2)
      lamp(0xff3d1e,0,1.49,-.58,.05,.06,.05)
      plinth(white,.52,.17,.56,.36,.26,.27,.03)
      b(teamColor,.52,.44,.56,.38,.03,.29)
      const missile=new T.Group(),part=batch(missile)
      missile.name='misil'
      part.cyl(white,0,.72,0,.125,.86,16)
      part.cyl(0xc8452f,0,1.29,0,.125,.29,16,.008)
      part.cyl(teamColor,0,1.02,0,.13,.06,16)
      for(let j=0;j<4;j++)part.b(0xc8452f,.17*Math.cos(j*P/2),.36,.17*Math.sin(j*P/2),j%2?.02:.13,.2,j%2?.13:.02)
      part.finish()
      missile.visible=false
      root.add(missile)
      break
    }
    case 'turret': {
      // Plataforma fija, cuatro estabilizadores y corona giratoria independiente.
      cyl(concrete,0,.064,0,.966,.148,12,.914)
      cyl(dark,0,.164,0,.78,.089,12,.73)
      cyl(teamColor,0,.236,0,.703,.058,16,.687)
      cyl(steel,0,.305,0,.607,.095,20,.57)
      cyl(ink,0,.374,0,.545,.086,20)
      for(const s of [-1,1])for(const k of [-1,1]){
        const x=.528*s,z=.528*k
        b(dark,x,.205,z,.294,.134,.342,[0,k*s*P/4,0])
        beam(steel,[x,.239,z],[x*.56,.355,z*.56],.063)
        lamp(light,x,.282,z,.116,.026,.054,[0,k*s*P/4,0])
      }
      const head=new T.Group(),part=batch(head)
      head.name='turretHead'
      part.loft(0x425451,[[.396,1.062,.795,.135,0,-.058],[.603,1.149,.91,.148,0,-.085],[.811,.839,.755,.151,0,-.121]])
      part.loft(teamColor,[[.81,.824,.737,.148,0,-.12],[.862,.775,.661,.131,0,-.127]])
      part.b(ink,0,.92,-.037,.314,.146,.336)
      part.b(glass,0,.925,.143,.286,.118,.047)
      part.lamp(light,0,.929,.171,.202,.042,.014)
      for(let j=-2;j<=2;j++)part.b(steel,j*.072,.867,-.346,.042,.021,.163)
      for(const s of [-1,1]){
        const x=s*.276
        part.b(teamColor,s*.512,.648,-.109,.127,.237,.504,[0,0,s*.277])
        part.cyl(ink,x,.621,.411,.145,.325,12,.145,[P/2,0,0])
        part.cyl(steel,x,.621,.737,.075,.422,12,.075,[P/2,0,0])
        part.cyl(dark,x,.621,.973,.106,.189,12,.106,[P/2,0,0])
        part.cyl(ink,x,.621,1.073,.069,.023,12,.069,[P/2,0,0])
        for(let j=0;j<3;j++)part.cyl(dark,x,.621,.58+.057*j,.092,.029,10,.092,[P/2,0,0])
        part.lamp(light,s*.42,.55,-.51,.099,.043,.034)
      }
      part.finish()
      root.add(head)
      break
    }
    case 'siren': {
      // Bastidor de cuatro patas y gabinete de control.
      plinth(concrete,0,-.23,0,1.47,.4,1.47,.17)
      plinth(teamColor,0,.17,0,1.36,.12,1.36,.14)
      b(dark,0,.6,0,.82,.62,.81)
      b(ice,0,.6,.42,.74,.51,.04)
      for(let i=0;i<4;i++)b(ink,0,.51+i*.06,.445,.46,.025,.02)
      const corner=(i,j)=>{
        const r=.48-j*.075
        return [i&1?r:-r,.28+j*.56,i&2?r:-r]
      }
      for(let i=0;i<4;i++){
        beam(white,corner(i,0),corner(i,4),.056,8)
        for(let j=0;j<4;j++){
          beam(steel,corner(i,j),corner(i^(j%2?1:2),j+1),.027)
        }
      }
      for(let j=1;j<=4;j++){
        const side=1.04-j*.15
        b(j%2?teamColor:dark,0,.28+j*.56,0,side,.085,side)
      }
      cyl(dark,0,2.56,0,.385,.12)
      cyl(teamColor,0,2.91,0,.195,.66)
      // Cuatro bocinas huecas. La curva interior vuelve hasta el diafragma.
      const shell=profile=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),16)
      const horn=shell([[.083,.16],[.1,.39],[.21,.61],[.33,.78],[.33,.82],[.3,.82]])
      const throat=shell([[.3,.82],[.18,.62],[.068,.39]])
      for(let i=0;i<4;i++){
        const a=i*P/2,x=Math.cos(a),z=Math.sin(a)
        const rot=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(x,0,z))
        put(horn,white,0,2.93,0,1,1,1,rot)
        put(throat,dark,0,2.93,0,1,1,1,rot)
        cyl(ink,.39*x,2.93,.39*z,.07,.02,12,.07,rot)
        cyl(gold,.28*x,2.93,.28*z,.118,.1,12,.118,rot)
      }
      cyl(dark,0,3.27,0,.27,.09)
      cyl(0x98111b,0,3.43,0,.204,.24)
      dome(0x98111b,0,3.55,0,.204,.11,.204)
      break
    }
    case 'tower': {
      cyl(concrete,0,.206,0,.571,.199,12,.513)
      cyl(teamColor,0,.339,0,.517,.071,12,.472)
      cyl(dark,0,.812,0,.309,.941,12,.163)
      for(let i=0;i<8;i++){
        const a=i*P/4
        beam(ice,[.448*Math.cos(a),.36,.448*Math.sin(a)],[.261*Math.cos(a),1.23,.261*Math.sin(a)],.045)
        beam(steel,[.448*Math.cos(a),.36,.448*Math.sin(a)],[.261*Math.cos(a+P/4),1.23,.261*Math.sin(a+P/4)],.018)
      }
      cyl(white,0,1.212,0,.312,.127,16,.471)
      cyl(curtain,0,1.406,0,.423,.256,16,.448)
      cyl(white,0,1.565,0,.5,.092,16)
      ring(light,0,1.264,0,.449,.013,undefined,true)
      // Afuste giratorio con dos cañones dobles que se elevan. El radar chico gira aparte.
      const head=new T.Group(),mount=batch(head),guns=new T.Group(),arms=batch(guns)
      head.name='afuste';guns.name='canones'
      head.position.y=1.61
      guns.position.y=.27
      mount.cyl(ink,0,.03,0,.4,.06,20)
      mount.cyl(teamColor,0,.085,0,.35,.06,20,.32)
      mount.loft(0x425451,[[.11,.44,.6,.09,0,-.05],[.42,.34,.46,.08,0,-.08]])
      mount.b(teamColor,0,.435,-.08,.3,.03,.4)
      mount.cyl(steel,0,.5,-.1,.03,.14,8)
      for(const s of [-1,1])mount.b(dark,s*.23,.25,-.02,.05,.24,.24)
      arms.cyl(steel,0,0,0,.06,.86,12,.06,[0,0,P/2])
      for(const s of [-1,1]){
        const x=s*.36
        arms.loft(teamColor,[[-.1,.17,.46,.04,x,-.06],[.1,.15,.42,.04,x,-.06]])
        arms.b(dark,x,.115,-.1,.11,.03,.26)
        for(const k of [-1,1]){
          const y=k*.05
          arms.cyl(ink,x,y,.24,.042,.2,10,.042,[P/2,0,0])
          arms.cyl(steel,x,y,.6,.024,.62,10,.024,[P/2,0,0])
          arms.cyl(dark,x,y,.92,.038,.09,10,.038,[P/2,0,0])
        }
        arms.lamp(light,x,0,-.3,.09,.04,.02)
      }
      arms.finish();mount.finish()
      head.add(guns);root.add(head)
      spin(0,2.17,0,'y',1.9,({b,cyl,lamp})=>{
        cyl(steel,0,.02,0,.04,.05)
        b(teamColor,0,.12,-.02,.42,.16,.04,[-.2,0,0])
        b(dark,0,.125,.006,.39,.13,.015,[-.2,0,0])
        lamp(light,0,.13,.02,.3,.014,.01)
      })
      break
    }
    case 'architect':
    case 'geologist':
    case 'engineer': {
      // Especialistas con casco, chaleco reflectante y martillo. El color del casco
      // distingue el oficio y las bandas, la ciudad.
      const plans=type==='architect',geo=type==='geologist'
      const cloth=plans?0x3d5878:0x6a4c33,vest=geo?0x76b13b:plans?0xe9e4d2:0xf08a24,helmet=geo?0x4098e9:plans?0xf6f5ee:0xf5b81f
      coat(13,1,cloth,vest)
      plinth(ink,0,.70,0,.335,.12,.219,.048)
      loft(cloth,[[.81,.32,.22,.046],[1.17,.404,.255,.066,0,.03],[1.24,.25,.19,.042,0,.04]])
      plinth(vest,0,.86,.01,.40,.33,.30,.07)
      for(const y of [.93,1.08])b(teamColor,0,y,.01,.413,.045,.313)
      for(const s of [-1,1]){
        const hip=new T.Group(),knee=new T.Group()
        hip.position.set(s*.104,.762,0)
        hip.userData.leg=s
        const thigh=batch(hip),calf=batch(knee)
        thigh.beam(cloth,[0,.77,0],[0,.405,.039],.091,8)
        thigh.finish()
        hip.children[0].position.y=-.762
        knee.position.set(0,-.357,.039)
        calf.beam(cloth,[0,.424,0],[0,.106,-.039],.071,8)
        calf.b(0x6b4a2b,0,.075,.004,.148,.15,.225)
        calf.finish()
        knee.children[0].position.y=-.405
        hip.add(knee);root.add(hip)
        b(teamColor,s*.226,1.151,.02,.11,.12,.16,[0,0,s*.25])
      }
      // Brazo izquierdo fijo: tubo de planos o caja de herramientas.
      beam(cloth,[-.204,1.159,.02],[-.29,.93,.05],.068,8)
      beam(cloth,[-.29,.93,.05],[-.25,.80,.2],.058,8)
      if(plans)beam(0xf4efe0,[-.27,.72,.02],[-.23,.94,.42],.055,10)
      else{b(0xb3322a,-.27,.63,.18,.13,.16,.33);b(steel,-.27,.73,.18,.03,.05,.2)}
      // Brazo derecho articulado en el hombro, con el martillo en la mano.
      const arm=new T.Group()
      arm.position.set(.215,1.15,.02)
      arm.userData.hammer=true
      const limb=batch(arm)
      limb.beam(cloth,[0,0,0],[.05,-.2,.09],.068,8)
      limb.beam(0xc79a76,[.05,-.2,.09],[.03,-.24,.31],.052,8)
      limb.beam(0x8b5a2f,[.03,-.36,.31],[.03,.12,.37],.024,8)
      if(geo){
        for(const side of [-1,1])limb.beam(steel,[.03,.14,.38],[.03,.05,.38+side*.29],.036,6)
        limb.b(ink,.03,.14,.38,.1,.11,.14)
      }else{
        limb.b(ink,.03,.13,.38,.1,.11,.25)
        limb.b(steel,.03,.13,.51,.11,.12,.035)
      }
      limb.finish()
      root.add(arm)
      cyl(0xc79a76,0,1.325,.05,.105,.2,12)
      dome(helmet,0,1.405,.05,.158,.15,.178)
      cyl(helmet,0,1.405,.062,.188,.026,14)
      b(teamColor,0,1.49,.05,.05,.11,.335)
      break
    }
    case 'soldier':
    case 'para':
    case 'gunner':
    case 'cluster': {
      // El de racimo viste arena con chaleco ocre, sombrero de ala ancha y detalles naranjas.
      const racimo=type==='cluster',heavy=racimo||type==='gunner'
      // Infantería. La mochila y el visor permiten reconocer el frente desde arriba.
      const jumper=type==='para'
      const cloth=racimo?0xd2b981:heavy?0x86734f:jumper?0x8a8160:0x6c7a52,armor=racimo?0xb5894a:heavy?0x5f5038:jumper?0x5d4c34:0x46543a
      coat(11,1,cloth);coat(13,1,armor)
      plinth(ink,0,.70,0,.345,.12,.229,.048)
      loft(cloth,[[.81,.32,.22,.046],[1.17,.414,.265,.066,0,.048],[1.24,.25,.19,.042,0,.06]])
      plinth(armor,0,.91,.059,.405,.27,.293,.078)
      b(teamColor,0,1.135,.209,.267,.054,.018)
      plinth(armor,0,.87,-.17,.307,.342,.186,.056)
      b(teamColor,0,1.093,-.269,.247,.061,.017)
      beam(ink,[-.126,1.14,-.196],[-.151,1.49,-.249],.009)
      for(const s of [-1,1]){
        b(cloth,s*.104,.975,.216,.099,.126,.062)
        b(dark,s*.164,.814,-.031,.104,.136,.174)
        // Cadera y rodilla con pivotes independientes. Se conservan coordenadas
        // de modelo para el sombreado de contacto al hornear las mallas.
        const hip=new T.Group(),knee=new T.Group()
        hip.position.set(s*.104,.762,0)
        hip.userData.leg=s
        const thigh=batch(hip),calf=batch(knee)
        thigh.beam(cloth,[0,.77,0],[0,.405,.039],.091,8)
        thigh.b(armor,s*.077,.582,.012,.062,.177,.128)
        thigh.finish()
        hip.children[0].position.y=-.762
        knee.position.set(0,-.357,.039)
        calf.beam(cloth,[0,.424,0],[0,.106,-.039],.071,8)
        calf.b(dark,0,.405,.063,.129,.142,.073)
        calf.b(ink,0,.132,-.04,.143,.148,.134)
        calf.b(tire,0,.054,.009,.148,.105,.237)
        calf.finish()
        knee.children[0].position.y=-.405
        hip.add(knee);root.add(hip)
        const elbow=[s*.284,.929,s<0?.14:.011],hand=[.083,1.057,s<0?.453:.222]
        beam(cloth,[s*.204,1.159,.053],elbow,.071,8)
        beam(armor,elbow,hand,.061,8)
        b(teamColor,s*.229,1.151,.06,.122,.144,.193,[0,0,s*.25])
        b(ink,...hand,.089,.097,.102)
      }
      cyl(ink,0,1.316,.074,.111,.201,10)
      cyl(glass,0,1.365,.102,.117,.084,12)
      lamp(light,0,1.373,.217,.132,.024,.012)
      dome(armor,0,1.405,.075,.152,.143,.163)
      cyl(teamColor,0,1.409,.075,.151,.046,12)
      b(teamColor,0,1.538,.074,.066,.022,.118)
      if(racimo){
        const orange=0xff7a1c
        cyl(0xd2b981,0,1.425,.07,.3,.026,18,.285)
        cyl(0xd2b981,0,1.5,.07,.168,.14,14,.135)
        cyl(teamColor,0,1.452,.07,.174,.045,14)
        b(teamColor,0,1.574,.07,.14,.016,.2)
        b(orange,0,1.345,.19,.21,.062,.05)
        // Bandolera con granadas a la vista.
        for(let i=0;i<5;i++)put(new T.SphereGeometry(.045,8,6),orange,-.15+i*.075,.83+i*.068,.225,1,1,1)
        for(const s of [-1,1])b(orange,s*.104,.66,.1,.11,.045,.04)
      }
      if(heavy){
        // El racimo usa un tubo más corto y grueso, oscuro y con anillos naranjas.
        const paint=racimo?0x2c3135:0x4d5a3c,band=racimo?0xff7a1c:teamColor,fat=racimo?1.5:1
        // Plegado, el tubo viaja cruzado en la espalda y se distingue desde arriba.
        const pack=new T.Group(),carried=batch(pack)
        pack.name='tubo'
        carried.beam(paint,[-.36,.78,-.36],[.36,1.62,-.36],.088*fat,12)
        carried.beam(ink,[.3,1.55,-.36],[.4,1.67,-.36],.112*fat,12)
        carried.beam(band,[.02,1.22,-.36],[.14,1.36,-.36],.1*fat,12)
        carried.finish();root.add(pack)
        // Desplegado: placa base, tubo inclinado y bípode. El origen es el punto de apoyo.
        const mortar=new T.Group(),barrel=new T.Group(),base=batch(mortar),tube=batch(barrel)
        mortar.name='mortero';barrel.name='cano'
        mortar.position.set(0,0,.62)
        base.cyl(ink,0,.035,0,.25,.07,14)
        base.b(steel,0,.08,0,.2,.05,.2)
        for(const s of [-1,1])base.beam(steel,[s*.06,.74,.3],[s*.33,.02,.62],.026,8)
        base.beam(steel,[-.2,.38,.46],[.2,.38,.46],.018,6)
        base.finish()
        tube.beam(paint,[0,.07,0],[0,1.13,.5],.095*fat,14)
        tube.beam(ink,[0,1.07,.47],[0,1.18,.524],.122*fat,14)
        tube.beam(band,[0,.62,.26],[0,.78,.335],.107*fat,14)
        tube.finish()
        mortar.add(barrel);root.add(mortar)
        for(const s of [-1,1])beam(racimo?0xff7a1c:0x7c8a55,[s*.08,.92,-.31],[s*.08,1.25,-.31],.05,8)
      }else if(jumper){
        // RPG al hombro: tubo, bocina trasera y granada cónica en la boca.
        beam(0x4d5a3c,[.2,1.31,-.38],[.2,1.31,.5],.082,12)
        beam(0x6b4a2b,[.2,1.31,-.12],[.2,1.31,.16],.1,12)
        put(new T.CylinderGeometry(.062,.098,.16,12),ink,.2,1.31,-.44,1,1,1,[P/2,0,0])
        put(new T.CylinderGeometry(.04,.085,.17,12),0x5d6b35,.2,1.31,.58,1,1,1,[P/2,0,0])
        put(new T.CylinderGeometry(.008,.085,.2,12),0x5d6b35,.2,1.31,.76,1,1,1,[P/2,0,0])
        // Campana con gajos alternados y cuerdas. Solo se ve durante la caída.
        const canopy=new T.Group(),silk=batch(canopy)
        canopy.name='paracaidas'
        for(let i=0;i<12;i++){
          const gore=new T.SphereGeometry(1.75,4,7,i*P/6,P/6,0,P*.43)
          silk.put(gore,i%2?0xe8e2cf:teamColor,0,2.75,0,1,.72,1)
          const under=new T.SphereGeometry(1.72,4,7,i*P/6,P/6,0,P*.43)
          under.index.array.reverse();under.computeVertexNormals()
          silk.put(under,i%2?0xbdb7a4:teamColor,0,2.75,0,1,.72,1)
          const x=Math.cos(i*P/6),z=Math.sin(i*P/6)
          silk.beam(0xd8d2c0,[.16*x,1.2,.1*z],[1.7*x,3.02,1.7*z],.011,4)
        }
        silk.finish();root.add(canopy)
        // Un único destino de morph compartido por equipo. Las costuras quedan
        // fijas bajo tensión mientras se abomban los paños entre las cuerdas.
        const fabric=canopy.children[0],geo=fabric.geometry,bulge=geo.attributes.position.clone()
        for(let i=0;i<bulge.count;i++){
          const x=bulge.getX(i),y=bulge.getY(i),z=bulge.getZ(i)
          if(y<3.01)continue
          const puff=.085*Math.abs(Math.sin(6*Math.atan2(z,x)))*Math.min(1,Math.hypot(x,z))
          bulge.setXYZ(i,x*(1+puff),y+puff,z*(1+puff))
        }
        geo.morphAttributes.position=[bulge]
        fabric.updateMorphTargets()
      }else{
        // Minigun M134: cajón con motor eléctrico, seis cañones que giran y cinta desde la mochila.
        b(ink,.083,1.1,.25,.15,.15,.3)
        b(steel,.083,1.19,.2,.085,.07,.2)
        beam(ink,[.083,1.19,.3],[.083,1.27,.16],.018,6)
        lamp(light,.083,1.17,.37,.05,.03,.02)
        b(0x59613c,0,.95,-.36,.4,.4,.2)
        b(teamColor,0,1.16,-.36,.41,.035,.21)
        const belt=[[.2,.99,-.34],[.37,.93,-.16],[.38,.93,.06],[.17,1.06,.22]]
        for(let i=0;i<3;i++)beam(0xc79a3f,belt[i],belt[i+1],.036,6)
        const cluster=new T.Group(),gun=batch(cluster)
        cluster.name='canones'
        cluster.position.set(.083,1.1,.4)
        for(let i=0;i<6;i++){
          const x=.055*Math.cos(i*P/3),y=.055*Math.sin(i*P/3)
          gun.beam(i%2?0x6b7278:0x3d4347,[x,y,0],[x,y,.56],.019,6)
        }
        gun.beam(ink,[0,0,0],[0,0,.07],.085,12)
        gun.beam(ink,[0,0,.28],[0,0,.32],.08,12)
        gun.beam(ink,[0,0,.49],[0,0,.53],.08,12)
        gun.finish();root.add(cluster)
      }
      break
    }
    case 'boat': {
      // Lancha de desembarco de fondo plano, rampa de proa y dos fuera de borda.
      loft(ink,[[-.28,1.23,3.26,.24],[.16,1.72,3.65,.24]],.15,3)
      loft(teamColor,[[.16,1.72,3.65,.24],[.24,1.74,3.67,.24]],.15,3)
      loft(steel,[[.24,1.74,3.67,.24],[.28,1.74,3.67,.24]],.15,3)
      b(dark,0,.29,.14,1.38,.04,2.93)
      for(let j=0;j<8;j++)b(steel,0,.323,1.5-j*.28,1.33,.023,.035)
      for(const side of [-1,1]){
        const x=side*.77
        b(dark,x,.47,0,.17,.42,3.25)
        b(teamColor,x,.69,0,.18,.05,3.26)
        for(const z of [-1.11,-.35,.41,1.17])b(tire,x*1.15,.415,z,.13,.4,.16)
        lamp(side===1?0x28ff8e:0xff362a,x,.75,1.41,.085,.068,.14)
        b(ink,side*.42,.22,-1.96,.31,.71,.38,[-.18,0,0])
        b(steel,side*.42,.58,-1.90,.34,.11,.4)
        b(teamColor,side*.42,.5,-2.1,.31,.06,.04)
        beam(steel,[side*.57,.73,-1.29],[side*.57,1.49,-1.29],.036)
        beam(steel,[side*.57,.73,-.66],[side*.57,1.49,-.72],.036)
        ring(gold,x*1.14,.59,-.88,.19,.05,[0,P/2,0])
      }
      b(steel,0,.53,1.665,1.4,.54,.1,[.21,0,0])
      b(gold,0,.8,1.72,1.42,.06,.12)
      b(ice,0,.54,-.97,1.31,.51,.94)
      b(glass,0,1.09,-.99,1.14,.57,.73,[-.13,0,0])
      b(white,0,1.47,-1.02,1.4,.085,1.13)
      b(teamColor,0,1.523,-1.02,.37,.031,1.12)
      cyl(ink,.44,1.93,-1.27,.019,.88)
      lamp(light,0,1.61,-.88,.24,.11,.14)
      for(let i=0;i<4;i++){
       const passenger=new T.Group(),part=batch(passenger)
       passenger.name='infante'+i
       passenger.position.set((i%2?1:-1)*.37,.33,i<2?.87:.04)
       part.b(0x50583e,0,.26,0,.4,.49,.36)
       part.b(teamColor,0,.38,.19,.32,.085,.04)
       part.cyl(ink,0,.61,0,.14,.21)
       part.dome(0x5e674e,0,.68,0,.18,.18,.2)
       part.beam(ink,[.19,.22,.14],[.19,.56,.48],.042)
       part.finish();root.add(passenger)
      }
      break
    }
    case 'worker':
    case 'tank': {
      const civil=type==='worker'
      for(const z of [-.617,-.046,.587]){
        spin(0,.269,z,'x',14,({cyl,b})=>{
          for(const s of [-1,1]){
            cyl(tire,s*.591,0,0,.269,.258,14,.269,[0,0,P/2])
            cyl(dark,s*.721,0,0,.181,.03,10,.181,[0,0,P/2])
            cyl(steel,s*.743,0,0,.129,.029,8,.129,[0,0,P/2])
            cyl(ink,s*.758,0,0,.067,.023,8,.067,[0,0,P/2])
            b(ice,s*.762,.097,0,.018,.049,.035)
            for(let j=0;j<8;j++){
              const a=j*P/4
              b(0x272b2a,s*.604,.266*Math.cos(a),.266*Math.sin(a),.24,.022,.091,[a,0,.021])
            }
          }
        },true)
      }
      loft(dark,[[.168,1.041,1.562,.182],[.373,1.227,1.796,.148],[.517,1.187,1.758,.147]])
      for(const s of [-1,1]){
        b(dark,s*.571,.588,0,.307,.107,1.736)
        for(let j=0;j<3;j++){
          const z=-.569+j*.568
          b(civil?gold:teamColor,s*.61,.637,z,.218,.068,.538)
          b(steel,s*.708,.642,z,.046,.103,.364)
          b(ink,s*.681,.299,z-.237,.105,.305,.043,[.193,0,0])
        }
        lamp(0xfff9df,s*.483,.466,.877,.164,.079,.042)
        lamp(0xff3022,s*.516,.516,-.881,.174,.066,.037)
        b(steel,s*.619,.353,.846,.106,.241,.106)
      }
      if(civil){
        // Caja nervada, respaldo de cabina y peldaños de acceso.
        plinth(teamColor,0,.51,.496,1.065,.251,.779,.093)
        loft(glass,[[.761,.984,.676,.094,0,.497],[1.081,.863,.545,.074,0,.432]],.088,3)
        b(0x827567,0,.682,-.391,.951,.052,.918)
        for(let j=-2;j<=2;j++)b(0x575147,j*.159,.711,-.391,.021,.015,.884)
        b(ice,0,1.17,.533,.492,.038,.218)
        for(let j=-2;j<=2;j++)b(dark,j*.077,1.192,.532,.039,.013,.166)
        plinth(white,0,1.08,.432,.97,.077,.621,.077)
        b(ink,0,.595,.893,.558,.197,.027)
        for(let i=0;i<3;i++)b(steel,0,.54+i*.052,.913,.517,.017,.026)
        plinth(steel,0,.613,-.393,1.054,.101,.999,.075)
        for(const s of [-1,1]){
          b(gold,s*.497,.858,-.396,.106,.398,1.047,[-.096,0,0])
          b(gold,s*.497,1.066,-.397,.155,.064,1.076,[-.096,0,0])
          for(let j=0;j<4;j++)b(0xbf7022,s*.559,.823+j*.015,-.771+j*.221,.041,.371,.042,[-.096,0,0])
          beam(ice,[s*.418,.752,.832],[s*.368,1.093,.695],.037)
          beam(ice,[s*.428,.752,.197],[s*.37,1.093,.162],.033)
          beam(dark,[s*.407,.946,.697],[s*.631,.946,.718],.022)
          b(dark,s*.651,.952,.716,.103,.173,.049)
          b(steel,s*.639,.629,.238,.203,.077,.218)
          b(ink,s*.569,.786,.245,.112,.035,.126)
          beam(ink,[s*.299,.785,.845],[s*.158,.894,.798],.011,4)
          b(0xc58f41,s*.505,.827,-.923,.079,.288,.069)
          lamp(0xf54420,s*.419,.718,-.946,.122,.044,.054)
          b(0xbd7919,s*.462,1.087,-.395,.144,.025,.926,[-.096,0,0])
          lamp(0xffbf39,s*.283,1.205,.318,.151,.069,.089)
        }
        b(gold,0,.874,-.878,1.044,.381,.094,[.14,0,0])
        b(0xbb6a1b,0,.866,.093,1.062,.502,.071)
        b(steel,0,1.165,.314,.84,.043,.152)
        beam(steel,[0,.787,.829],[0,1.087,.69],.022)
      }else{
        // Blindado de reconocimiento. Carrocería facetada y sensores ópticos.
        loft(0x66705a,[[.416,1.245,1.798,.211],[.646,1.293,1.676,.221],[.793,1.083,1.351,.18,0,-.086]])
        plinth(teamColor,0,.77,-.094,1.107,.046,1.372,.194)
        loft(teamColor,[[.813,.933,.952,.214,0,.043],[1.034,.83,.701,.159,0,-.062],[1.091,.721,.647,.162,0,-.079]],.088,2)
        loft(glass,[[.854,.819,.883,.172,0,.052],[1.107,.719,.665,.152,0,-.063]],.088,2)
        plinth(0x77806a,0,1.108,-.063,.751,.045,.693,.15)
        for(const s of [-1,1]){
          beam(steel,[s*.238,.851,.493],[s*.206,1.123,.271],.026)
          b(dark,s*.476,.836,-.163,.115,.11,.462)
          b(ice,s*.48,.891,-.17,.066,.012,.343)
          b(teamColor,s*.266,1.169,-.094,.04,.046,.489)
        }
        b(ink,.116,1.198,.041,.206,.135,.239)
        b(glass,.116,1.223,.168,.157,.066,.02)
        lamp(light,.135,1.218,.188,.033,.034,.021)
        b(dark,0,.684,.851,.478,.103,.08)
        for(let j=-2;j<=2;j++)b(ink,j*.076,.689,.893,.037,.081,.02)
        cyl(steel,-.13,1.159,-.042,.122,.061,10)
        cyl(dark,-.13,1.197,-.042,.104,.029,10)
        b(ink,0,.939,.422,.503,.131,.16,[.17,0,0])
        for(const s of [-1,1]){
          lamp(light,s*.122,.948,.517,.164,.043,.022)
          for(let j=0;j<4;j++){
            b(steel,s*.614,.708,-.615+j*.345,.156,.157,.311,[0,0,-s*.491])
            b(0x445756,s*.631,.725,-.615+j*.345,.151,.079,.274,[0,0,-s*.491])
          }
          b(ice,s*.298,.647,.766,.148,.071,.166,[.471,0,0])
        }
        for(let i=0;i<4;i++)b(ink,0,.833,-.681+i*.063,.625,.035,.034)
        antenna(-.359,.816,-.484,.524)
      }
      break
    }
    case 'tomahawk': {
      // Chasis blindado de cuatro ejes, cabina adelante y contenedor de cuatro tubos.
      for(const z of [-.76,-.33,.24,.67])spin(0,.215,z,'x',16,({cyl,b})=>{
        for(const s of [-1,1]){
          cyl(tire,s*.5,0,0,.215,.2,14,.215,[0,0,P/2])
          cyl(steel,s*.608,0,0,.115,.024,10,.115,[0,0,P/2])
          cyl(ink,s*.622,0,0,.055,.02,8,.055,[0,0,P/2])
          for(let j=0;j<8;j++){
            const a=j*P/4
            b(0x272b2a,s*.505,.211*Math.cos(a),.211*Math.sin(a),.19,.02,.07,[a,0,0])
          }
        }
      },true)
      loft(dark,[[.19,.72,1.86,.1],[.36,.8,2,.1],[.45,.8,2,.1]])
      loft(0x66705a,[[.43,1.16,2.02,.13],[.56,1.2,2.06,.14],[.64,1.1,1.96,.14]])
      for(const s of [-1,1]){
        b(teamColor,s*.565,.6,-.1,.1,.065,1.72)
        b(0x66705a,s*.6,.47,-.045,.055,.17,.3)
        b(steel,s*.632,.47,-.045,.014,.11,.22)
        // Patas estabilizadoras.
        b(steel,s*.5,.3,-1,.09,.34,.08)
        b(dark,s*.5,.13,-1,.17,.035,.15)
        lamp(0xff3022,s*.38,.53,-1.035,.14,.05,.025)
        lamp(0xfff9df,s*.4,.52,1.035,.15,.07,.03)
      }
      // Cabina facetada con parabrisas estrecho y visera.
      loft(0x66705a,[[.62,1.06,.66,.1,0,.67],[.84,1.02,.62,.1,0,.66],[1.06,.84,.44,.09,0,.6]])
      loft(glass,[[.85,1.03,.63,.1,0,.66],[.99,.91,.51,.09,0,.625]],.088,2)
      plinth(teamColor,0,1.05,.6,.8,.045,.42,.08)
      for(const s of [-1,1])beam(steel,[s*.17,.85,.975],[s*.14,1.05,.83],.018)
      b(ink,0,.6,1.02,.42,.09,.04)
      // Radar de guiado y antena.
      cyl(steel,.22,1.13,.56,.05,.09,10)
      b(dark,.22,1.22,.58,.2,.13,.06,[-.25,0,0])
      lamp(light,.22,1.225,.615,.12,.05,.012,[-.25,0,0])
      antenna(-.3,1.08,.5,.5)
      b(dark,0,.69,-.72,.66,.12,.34)
      const launcher=new T.Group(),part=batch(launcher)
      launcher.name='lanzador'
      // El eje está atrás: al desplegar se levanta la boca de los tubos.
      launcher.position.set(0,.8,-.82)
      part.b(0x77806a,0,.16,.56,.82,.44,1.16)
      part.b(teamColor,0,.16,.2,.84,.46,.1)
      part.b(teamColor,0,.16,.95,.84,.46,.1)
      for(const s of [-1,1]){
        part.b(steel,s*.425,.16,.56,.02,.05,1.1)
        for(let j=0;j<3;j++)part.b(dark,s*.42,.16,.34+j*.22,.018,.34,.03)
      }
      for(const x of [-.2,.2])for(const y of [.055,.265]){
        part.cyl(dark,x,y,1.15,.096,.05,16,.096,[P/2,0,0])
        part.cyl(ink,x,y,1.172,.082,.02,16,.082,[P/2,0,0])
        // Ojiva a la vista en cada tubo.
        part.put(new T.SphereGeometry(.066,12,8),white,x,y,1.17,1,1,1.3)
        part.put(new T.SphereGeometry(.03,8,6),0xc8452f,x,y,1.237,1,1,1)
        part.cyl(ink,x,y,-.03,.08,.03,12,.08,[P/2,0,0])
      }
      part.finish()
      root.add(launcher)
      break
    }
    case 'heli': {
      // Fuselaje, cabina acristalada, góndolas y estabilizadores.
      put(new T.SphereGeometry(1,18,12),0x425458,0,.042,.095,.309,.312,.685)
      put(new T.SphereGeometry(1,16,10),glass,0,.061,.448,.296,.274,.401)
      put(new T.SphereGeometry(1,14,7),teamColor,0,-.092,.241,.309,.157,.566)
      beam(white,[0,.321,.414],[0,.231,.773],.017)
      beam(white,[0,.231,.773],[0,-.026,.855],.017)
      put(new T.CylinderGeometry(.051,.138,.922,10),teamColor,0,.159,-.768,1,1,1,[-1.417,0,0])
      b(0x47565c,0,.328,-1.113,.064,.543,.213,[-.434,0,0])
      b(teamColor,0,.562,-1.223,.079,.071,.215,[-.434,0,0])
      b(ice,0,.211,-.945,.671,.043,.136)
      for(const s of [-1,1]){
        b(dark,s*.291,.061,-.065,.041,.227,.151)
        b(glass,s*.311,.093,-.065,.026,.142,.112)
        b(steel,s*.314,-.031,.048,.022,.018,.067)
        beam(steel,[s*.304,.19,.005],[s*.304,-.059,.005],.011)
        beam(steel,[s*.233,.218,.346],[s*.309,-.069,.329],.013)
        beam(steel,[s*.31,-.057,-.132],[s*.309,-.069,.33],.013)
        for(let j=0;j<5;j++)b(ink,s*.145,.357,-.137+.043*j,.096,.018,.024)
        b(dark,s*.337,.235,-.944,.02,.145,.131,[-.34,0,0])
        lamp(s===1?0xff4435:0x52ff83,s*.335,.302,-.958,.024,.018,.074)
        cyl(steel,s*.143,.264,.015,.092,.597,12,.081,[P/2,0,0])
        cyl(ink,s*.143,.264,-.292,.071,.032,12,.071,[P/2,0,0])
        cyl(dark,s*.143,.264,.317,.061,.018,12,.061,[P/2,0,0])
        beam(steel,[s*.168,-.135,.273],[s*.292,-.371,.217],.024)
        beam(steel,[s*.168,-.135,-.155],[s*.292,-.371,-.214],.024)
        beam(dark,[s*.292,-.371,-.314],[s*.292,-.371,.406],.023)
        beam(dark,[s*.292,-.371,.406],[s*.292,-.307,.496],.023)
        b(glass,s*.285,.093,.161,.057,.165,.274)
        b(teamColor,s*.286,-.021,.129,.063,.052,.397)
        beam(ice,[s*.215,.246,.406],[s*.301,.045,.482],.022)
        beam(ice,[s*.301,.045,.482],[s*.271,-.091,.512],.019)
        lamp(s===1?0xff4435:0x52ff83,s*.308,.091,.051,.028,.025,.059)
      }
      cyl(steel,0,.387,0,.048,.246)
      put(new T.SphereGeometry(1,10,6),ice,0,-.181,.612,.085,.077,.091)
      cyl(glass,0,-.184,.699,.05,.026,10,.044,[P/2,0,0])
      cyl(dark,0,.426,0,.112,.046)
      spin(0,.514,0,'y',25,({b,cyl})=>{
        cyl(steel,0,.017,0,.089,.061)
        for(const a of [0,P/2]){
          b(ink,0,0,0,.072,.017,2.244,[0,a,0])
          for(const s of [-1,1])b(gold,s*1.073*Math.sin(a),.012,s*1.073*Math.cos(a),.074,.009,.081,[0,a,0])
        }
      })
      spin(.061,.33,-1.119,'x',42,({b})=>{
        for(const a of [0,P/2])b(ink,0,0,0,.028,.041,.439,[a,0,0])
      })
      break
    }
    case 'plane': {
      // Bimotor de carga: fuselaje ancho, ala alta, rampa trasera y deriva única.
      put(new T.CylinderGeometry(.21,.21,1.15,16),0x59645a,0,.02,.05,1,1,1,[P/2,0,0])
      put(new T.SphereGeometry(.21,16,12),0x59645a,0,.02,.625,1,1,1.35)
      put(new T.CylinderGeometry(.06,.21,.72,16),0x59645a,0,.075,-.875,1,1,1,[-P/2+.14,0,0])
      put(new T.SphereGeometry(.15,14,8),glass,0,.1,.71,1,.62,1)
      b(teamColor,0,.02,.2,.428,.07,.2)
      b(dark,0,-.115,-.52,.23,.03,.36,[-.3,0,0])
      b(0x4c574e,0,.225,.12,2.7,.045,.33)
      for(const s of [-1,1]){
        b(teamColor,s*1.22,.231,.12,.24,.05,.335)
        put(new T.CylinderGeometry(.075,.06,.42,12),0x59645a,s*.52,.18,.24,1,1,1,[P/2,0,0])
        lamp(s===1?0xff4435:0x52ff83,s*1.36,.225,.18,.03,.03,.07)
        for(let i=0;i<3;i++)b(glass,s*.205,.08,.36-i*.2,.02,.06,.07)
        b(ink,s*.17,-.2,.02,.07,.09,.24)
        spin(s*.52,.18,.47,'z',s*31,({b,cyl})=>{
          cyl(steel,0,0,0,.035,.05,10,.02,[P/2,0,0])
          for(const a of [0,P/2])b(ink,0,0,0,.035,.5,.012,[0,0,a])
        })
      }
      b(0x4c574e,0,.13,-1.12,.92,.03,.2)
      b(0x59645a,0,.36,-1.13,.035,.46,.25,[-.28,0,0])
      b(teamColor,0,.54,-1.19,.04,.12,.2,[-.28,0,0])
      break
    }
    case 'drone': {
      loft(dark,[[-.19,.392,.723,.113,0,.031],[.013,.704,1.055,.158],[.171,.498,.853,.117]])
      plinth(teamColor,0,.094,0,.623,.082,.975,.155)
      plinth(white,0,.177,0,.484,.066,.826,.132)
      for(let j=0;j<4;j++)b(ink,0,.248,-.237+j*.078,.304,.011,.037)
      cyl(steel,0,-.146,.409,.143,.189,12,.146,[P/2,0,0])
      cyl(glass,0,-.146,.516,.106,.044,12,.101,[P/2,0,0])
      lamp(light,0,.103,.492,.213,.034,.035)
      for(const s of [-1,1])for(const t of [-1,1]){
        const x=.644*s,z=.626*t
        beam(steel,[s*.11,0,.273*t],[x,0,z],.063)
        beam(ink,[s*.121,-.054,.264*t],[x,-.047,z],.042)
        ring(dark,x,.068,z,.349,.039)
        ring(teamColor,x,.091,z,.369,.019)
        for(let j=0;j<3;j++){
          const a=j*P*2/3+.146
          beam(steel,[x,-.025,z],[x+.337*Math.sin(a),.046,z+.337*Math.cos(a)],.019,4)
        }
        cyl(teamColor,x,.041,z,.103,.184)
        cyl(steel,x,.139,z,.071,.036)
        lamp(t===1?light:0xff5332,x,.067,z+t*.357,.091,.035,.076)
        spin(x,.119,z,'y',34*t*s,({b})=>{
          for(let j=0;j<3;j++){
            const a=j*P*2/3
            b(ink,.167*Math.sin(a),0,.167*Math.cos(a),.057,.023,.273,[0,a,.201])
          }
        })
      }
      break
    }
    case 'metal':
    case 'crystal': {
      const ore=type==='metal'
      // Superficie fracturada y vetas. Semilla estable para reproducir capturas.
      let seed=ore?89:148
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      for(let i=0;i<26;i++){
        const a=i*2.399,r=.166*Math.sqrt(i)
        const x=r*Math.sin(a)*1.12-.088
        const z=r*Math.cos(a)*.612+.366*x+.144*Math.cos(6*x)
        const w=.168+.211*rand(),h=(1-r)*(.487+.305*rand())+.063
        const rock=new T.IcosahedronGeometry(1,i<15?1:0)
        const pos=rock.attributes.position
        for(let j=0;j<pos.count;j++){
          const X=pos.getX(j),Y=pos.getY(j),Z=pos.getZ(j)
          const k=1+.185*Math.sin(13*X+17*Y+5*Z+i)
          pos.setXYZ(j,X*k+.19*Y,Math.round(Y*k*8)/8,Z*k+.13*Y)
        }
        rock.computeVertexNormals()
        put(rock,[0x544d46,0x696156,0x4e5454,0x625949][i%4],x,h*.392,z,w,h,.18+rand()*.138,[.12,a,.1])
        if(ore){
          if(i%6===3)continue
          put(rock,copper[i%4],x+.013,h*.958,z-.017,w*.801,h*.514,.128+rand()*.062,[.116,-.514,.379])
          if(i<10)put(rock,copper[(i+1)%4],x+.098,h*.739,z+.131,w*.461,h*.698,.056,[.254,-.462,.511])
        }else if(i<15){
          const height=(1.13-r)*(.582+.527*rand())
          const rot=[z*.824-.047,.261*a,-x*.824+.154],radius=.103+rand()*.084
          const y=h*.848+height*.357
          // Fractura oblicua, inclusiones y estratos de cuarzo en una sola pieza.
          const prism=new T.CylinderGeometry(radius*.61,radius,height+radius,7,4).toNonIndexed()
          const p=prism.attributes.position
          for(let j=0;j<p.count;j++){
            const u=p.getX(j),v=p.getY(j),w=p.getZ(j)
            const scale=1+.23*Math.sin(u*17+v*8+w*23+i)
            p.setXYZ(j,u*scale+.14*v,v+.78*u+.46*w,w*scale)
          }
          prism.computeVertexNormals()
          put(prism,mineral[i%4],x,y,z,1,1,1,rot)
          put(rock,0x989487,x+.081,y*.893,z+.028,radius*.858,height*.51,radius*.779,rot)
        }
      }
      break
    }
    default: throw new Error('Tipo de modelo desconocido '+type)
  }
  finish()
  if(['worker','tank','tomahawk','heli','plane','boat','drone','turret','tower','nuclear','factory','hq','barracks','lab','silo','hydro'].includes(type)){
    const paint=['worker','tank','tomahawk','heli','plane','boat','drone','turret','tower'].includes(type)
    root.traverse(o=>{
      const attr=o.geometry?.attributes.finish
      if(!attr)return
      for(let i=0;i<attr.count;i++){
        if(attr.getZ(i)!==0)continue
        if(paint&&attr.getX(i)<.9)attr.setZ(i,9)
        if(!paint&&attr.getY(i)<.2)attr.setZ(i,10)
      }
    })
  }
  root.scale.setScalar(radii[type])
  return root
}

const foam=new T.MeshBasicMaterial({color:0xdeffff,transparent:true,opacity:.48,depthWrite:false})
const streak=new T.PlaneGeometry(.15,3.6)
// Halo compartido sin luces dinámicas. El núcleo recorre el borde de la baliza.
let beaconMaterial
function addBeacon(root){
  if(!beaconMaterial){
    const size=64,data=new Uint8Array(size*size*4)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const d=Math.hypot(x-31.5,y-31.5)/32,core=Math.exp(-65*d*d)
      data.set([255,4+128*core,3+62*core,255*Math.max(0,1-d)**2],(y*size+x)*4)
    }
    const map=new T.DataTexture(data,size,size)
    map.magFilter=T.LinearFilter
    map.needsUpdate=true
    beaconMaterial=new T.SpriteMaterial({map,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})
  }
  const glow=new T.Sprite(beaconMaterial)
  glow.visible=false
  glow.raycast=()=>{}
  root.add(glow)
  root.userData.signal=(active,time)=>{
    glow.visible=!!active
    if(!active)return
    const angle=time*2*P
    glow.position.set(.24*Math.sin(angle),3.57,.24*Math.cos(angle))
    glow.scale.setScalar(2+.58*Math.cos(angle))
  }
}
export function model(type,team=0){
  const key = type+'_'+team
  if(!cache.has(key))cache.set(key,build(type,team))
  const root = cache.get(key).clone()
  if(type==='siren')addBeacon(root)
  if(type==='boat'){
    const passengers=Array.from({length:4},(_,i)=>root.getObjectByName('infante'+i))
    const wake=new T.Group()
    for(const side of [-1,1]){
      const strip=new T.Mesh(streak,foam)
      strip.rotation.order='YXZ';strip.rotation.set(-P/2,-side*.31,0)
      strip.position.set(side*1.42,.115,-1.61);wake.add(strip)
    }
    root.add(wake)
    root.userData.sail=(t,moving,count)=>{
      passengers.forEach((o,i)=>o.visible=i<count)
      wake.visible=moving
      root.rotation.z=.024*Math.sin(t*2.7)
      root.rotation.x=moving?-.035:.016*Math.cos(t*2.18)
    }
  }
  if(type==='silo'){
    const missile=root.getObjectByName('misil')
    // Asoma mientras se arma y queda completo al terminar.
    root.userData.load=k=>{
      missile.visible=k>.05
      missile.position.y=.95*(k-1)
    }
  }
  if(type==='tower'){
    const head=root.getObjectByName('afuste'),guns=root.getObjectByName('canones')
    root.userData.aim=(yaw,pitch)=>{head.rotation.y=yaw;guns.rotation.x=-pitch}
    root.userData.aim(0,.35)
  }
  if(type==='turret'){
    const head=root.getObjectByName('turretHead')
    root.userData.aim=yaw=>{head.rotation.y=yaw}
  }
  if(type==='soldier'||type==='para'||type==='gunner'||type==='cluster'||type==='architect'||type==='engineer'||type==='geologist'){
    const arm=root.children.find(o=>o.userData.hammer)
    const legs=root.children.filter(o=>o.userData.leg)
    root.userData.animate=(time,moving,swing=-1)=>{
      // Alza el martillo despacio y lo descarga justo cuando la simulación marca el golpe.
      if(arm)arm.rotation.x=swing<0?.12:swing<.72?.35-2.1*Math.sin(swing/.72*Math.PI/2):-1.75+2.1*((swing-.72)/.28)**2
      for(const leg of legs){
        const side=leg.userData.leg,cycle=time*13+root.id
        leg.rotation.x=moving?-.44*side*Math.sin(cycle):side*.105
        leg.children[1].rotation.x=moving ? .52*Math.max(0,side*Math.cos(cycle)) : 0
      }
    }
  }
  if(type==='soldier'){
    const barrels=root.getObjectByName('canones')
    // age son los segundos desde la última bala. Tras la ráfaga el motor se frena de a poco.
    root.userData.spin=(age,dt)=>{barrels.rotation.z+=24*dt*Math.exp(-3*Math.max(0,age-.35))}
  }
  if(type==='tomahawk'){
    const launcher=root.getObjectByName('lanzador')
    root.userData.deploy=(p,kick)=>{
      launcher.rotation.x=-.82*p*p*(3-2*p)
      launcher.position.z=-.82-.07*kick
    }
    root.userData.deploy(0,0)
  }
  if(type==='gunner'||type==='cluster'){
    const mortar=root.getObjectByName('mortero'),barrel=root.getObjectByName('cano'),pack=root.getObjectByName('tubo')
    const legs=root.children.filter(o=>o.userData.leg)
    // p va de 0 (plegado) a 1 (listo). kick es el retroceso de 1 a 0 tras el disparo.
    root.userData.deploy=(p,kick)=>{
      pack.visible=p<.35
      mortar.visible=p>=.2
      if(!mortar.visible)return
      const k=Math.min(1,(p-.2)/.8),low=.24*k
      mortar.scale.set(1,.25+.75*k,1)
      barrel.position.set(0,-.12*kick,-.05*kick)
      // Rodilla en tierra. El mortero compensa la bajada del cuerpo.
      root.position.y-=low
      mortar.position.y=low/root.scale.x
      for(const leg of legs){
        const front=leg.userData.leg>0
        leg.rotation.x=(front?-1.15:.12)*k
        leg.children[1].rotation.x=(front?1.2:1.35)*k
      }
    }
    root.userData.deploy(0,0)
  }
  if(type==='para'){
    const canopy=root.getObjectByName('paracaidas')
    const legs=root.children.filter(o=>o.userData.leg)
    // k recorre el descenso. Al tocar tierra flexiona las rodillas y la
    // campana pierde tensión, se pliega y cae detrás de la mochila.
    root.userData.chute=(k,age=1,wind=.35,id=0)=>{
      const air=k<1,fold=air?0:T.MathUtils.smoothstep(age,0,.82)
      canopy.visible=fold<1
      root.rotation.x=root.rotation.z=0
      if(!canopy.visible)return
      const open=.12+.88*T.MathUtils.smoothstep(k,0,.16)
      const phase=k*14+id*2.4,sway=(.055+.088*wind)*Math.sin(phase)*open*(1-fold)
      canopy.children[0].morphTargetInfluences[0]=open*(.72+.22*Math.sin(phase*2.7))*(1-fold)
      canopy.scale.set(open*(1-.9*fold),(.56+.44*open)*(1-fold),open*(1-.85*fold))
      canopy.rotation.z=sway
      canopy.rotation.x=-.58*fold
      canopy.position.set(1.2*Math.sin(sway),1.2*(1-canopy.scale.y),-1.1*fold)
      if(air){
        root.rotation.z=-.65*sway
        root.rotation.x=.075*Math.sin(phase*.78)
        for(const leg of legs){
          leg.rotation.x=-.47+.12*leg.userData.leg*Math.cos(phase)
          leg.children[1].rotation.x=.65
        }
      }else{
        const bend=Math.sin(P*Math.min(1,age/.55))
        root.position.y-=.18*bend
        root.rotation.x=.21*bend
        for(const leg of legs){
          leg.rotation.x-=.85*bend
          leg.children[1].rotation.x+=1.43*bend
        }
      }
    }
    root.userData.chute(1)
  }
  const rotors = root.children.filter(o=>o.userData.axis)
  if(rotors.length)root.userData.animate = (time,moving)=>{
    for(const part of rotors){
      const {axis,speed,drive}=part.userData
      if(drive){
        const elapsed = time-(part.userData.last ?? time)
        part.userData.last=time
        if(moving)part.rotation[axis]+=elapsed*speed
      }else part.rotation[axis]=time*speed
    }
  }
  return root
}
