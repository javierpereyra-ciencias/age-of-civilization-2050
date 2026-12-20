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
function finishFor(c,lit){
  if(lit)return [.32,.08,3,0]
  if(c===curtain)return [.094,.18,1,0]
  if(c===photovoltaic)return [.21,.24,2,0]
  if(c===glass)return [.12,.21,6,0]
  if(c===steel||c===trim)return [.265,.74,0,.83]
  if(copper.includes(c))return [.38,.57,5,.71]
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
    const geo = g.index ? g.toNonIndexed() : g.clone()
    if(!geo.hasAttribute('uv'))geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
    geo.scale(w,h,d)
    if(rotation) geo.applyQuaternion(rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    geo.translate(x,y,z)
    const count = geo.attributes.position.count, color = new T.Color(c)
    const values = new Float32Array(count*3), params=new Float32Array(count*4)
    const coating=finishFor(c,lit), {position,normal}=geo.attributes
    for(let i=0;i<count;i++){
      const height=position.getY(i)
      const contact=.54+.46*T.MathUtils.smoothstep(height,.04,.41)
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
  function loft(c,levels,pitch=.088){
    const pts=[],uv=[]
    function tri(a,b,c,u,v,w){
      pts.push(...a,...b,...c);uv.push(...u,...v,...w)
    }
    function corners([y,w,d,r,x=0,z=0]){
      const X=w*.5,Z=d*.5
      return [[-X+r,Z],[X-r,Z],[X,Z-r],[X,-Z+r],[X-r,-Z],[-X+r,-Z],[-X,-Z+r],[-X,Z-r]].map(([u,v])=>[x+u,y,z+v])
    }
    let lower=corners(levels[0])
    for(let i=1;i<levels.length;i++){
      const upper=corners(levels[i])
      const baseY=levels[0][0],v=(levels[i-1][0]-baseY)/(8*pitch),t=(levels[i][0]-baseY)/(8*pitch)
      for(let j=0;j<8;j++){
        const k=(j+1)%8,a=lower[j],b=lower[k],c=upper[k],d=upper[j]
        const u=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/(pitch*.67)))/8
        tri(a,b,c,[0,v],[u,v],[u,t]);tri(a,c,d,[0,v],[u,t],[0,t])
      }
      const horizontal=p=>[p[0]*1.7,p[2]*1.7]
      for(let j=1;j<7;j++){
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

const radii = {hq:4, factory:3, lab:2.5, house:2, solar:2, wind:2, hydro:2, nuclear:2, tower:2,
  worker:.8,tank:.85,drone:.8,heli:1.6,metal:1.6,crystal:1.6}
function build(type,team){
  const root = new T.Group()
  const teamColor = teamPaint[team] ?? steel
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
    loft(c,[[y,w,d,ch,x,z],[y+h,w,d,ch,x,z]])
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
    const core=type==='hq'||type==='house'||type==='lab'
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
    loft(curtain,[[y,w,d,ch,x,z],[top,w,d,ch,x,z]],step*.5)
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
  if(radii[type]>=2)apron()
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
      loft(curtain,tiers,.063)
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
          beam(dark,prev(C-.018,D/2-.019),point(c-.018,d/2-.019),.009,6)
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
        planter(x,y,z+.18,.269,.131)
        for(let i=0;i<4;i++)b(white,x-.119+i*.08,y+.047,z+.244,.006,.073,.006)
        b(steel,x,y+.083,z+.244,.255,.005,.006)
        for(let j=0;j<3;j++)b(steel,x+.132*s,y+.032,z-.181+.08*j,.035,.063,.064)
      }
      // Helipuerto, marquesina y escalinata de ingreso.
      helipad(-.293,.451,.342,.252)
      for(let j=0;j<4;j++)b(ice,0,.121+j*.021,.678-j*.046,.412-j*.018,.037,.056)
      b(glass,0,.255,.563,.329,.152,.113)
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
    case 'house': {
      const top=block(-.289,.11,-.176,.606,.862,7,.166)
      const roof=block(.329,.11,-.037,.501,.879,5,.174)
      vent(-.26,top,-.401)
      vent(.349,roof,-.243)
      for(let i=0;i<3;i++)planter(-.287,top,-.166+i*.127,.429,.093)
      planter(.313,roof,.175,.364,.167)
      for(let i=1;i<=6;i++){
        const y=.11+i*.166
        b(white,-.29,y,.313,.538,.024,.143)
        b(glass,-.29,y+.042,.378,.516,.053,.013)
        b(trim,-.29,y+.076,.378,.521,.012,.015)
        if(i%2===0)planter(-.432,y+.015,.317,.153,.069)
      }
      for(let i=1;i<=4;i++){
        const y=.11+i*.174
        b(white,.599,y,-.017,.142,.023,.764)
        b(glass,.664,y+.047,-.017,.011,.061,.739)
        b(trim,.664,y+.081,-.017,.014,.013,.745)
      }
      plinth(curtain,.013,.11,.427,.501,.243,.356,.074)
      plinth(white,.013,.353,.427,.579,.04,.429,.079)
      b(teamColor,0,.339,.632,.384,.034,.036)
      lamp(0xffdda5,0,.317,.628,.352,.016,.021)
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
        put(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24),concrete,x,0,-.268,1,1,1)
        cyl(ink,x,1.236,-.268,.203,.011,24)
        ring(white,x,1.645,-.268,.283,.019)
        for(let i=0;i<16;i++){
          const a=i*P/8
          beam(steel,[x+.374*Math.cos(a),.11,-.268+.374*Math.sin(a)],[x+.35*Math.cos(a+.236),.223,-.268+.35*Math.sin(a+.236)],.017)
        }
        ring(teamColor,x,1.492,-.268,.267,.018)
        ring(ice,x,.346,-.268,.345,.016)
        lamp(0xff3d1e,x,1.68,-.006,.027,.034,.026)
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
      spin(0,1.625,0,'y',1.45,({b,cyl,lamp,beam})=>{
        cyl(steel,0,.126,0,.135,.256)
        b(teamColor,0,.369,0,.714,.428,.146,[-.24,0,0])
        b(dark,0,.39,.076,.681,.391,.034,[-.24,0,0])
        for(let i=-2;i<=2;i++)b(steel,i*.113,.393,.092,.012,.379,.017,[-.24,0,0])
        for(const s of [-1,1])beam(ice,[0,.126,0],[s*.264,.31,-.093],.026)
        lamp(light,0,.412,.104,.573,.021,.017)
      })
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
        b(civil?gold:teamColor,s*.61,.637,0,.218,.068,1.685)
        lamp(0xfff9df,s*.483,.466,.877,.164,.079,.042)
        lamp(0xff3022,s*.516,.516,-.881,.174,.066,.037)
        b(steel,s*.619,.353,.846,.106,.241,.106)
      }
      if(civil){
        // Caja nervada, respaldo de cabina y peldaños de acceso.
        plinth(teamColor,0,.51,.496,1.065,.251,.779,.093)
        loft(glass,[[.761,.984,.676,.094,0,.497],[1.081,.863,.545,.074,0,.432]])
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
          lamp(0xffbf39,s*.283,1.205,.318,.151,.069,.089)
        }
        b(gold,0,.874,-.878,1.044,.381,.094,[.14,0,0])
        b(0xbb6a1b,0,.866,.093,1.062,.502,.071)
        b(steel,0,1.165,.314,.84,.043,.152)
        beam(steel,[0,.787,.829],[0,1.087,.69],.022)
      }else{
        // Blindado de reconocimiento. Carrocería facetada y sensores ópticos.
        loft(0x465552,[[.416,1.245,1.798,.211],[.646,1.293,1.676,.221],[.793,1.083,1.351,.18,0,-.086]])
        plinth(teamColor,0,.77,-.094,1.107,.046,1.372,.194)
        loft(teamColor,[[.813,.933,.952,.214,0,.043],[1.038,.752,.724,.169,0,-.019]])
        plinth(0x536765,0,1.038,-.019,.757,.034,.729,.17)
        cyl(steel,-.13,1.08,-.042,.159,.061,10)
        cyl(dark,-.13,1.116,-.042,.113,.029,10)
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
        const rock=new T.DodecahedronGeometry(1)
        const pos=rock.attributes.position
        for(let j=0;j<pos.count;j++){
          const X=pos.getX(j),Y=pos.getY(j),Z=pos.getZ(j)
          const k=1+.162*Math.sin(13*X+17*Y+5*Z)
          pos.setXYZ(j,X*k,Y*k,Z*k)
        }
        rock.computeVertexNormals()
        put(rock,[0x544d46,0x696156,0x4e5454,0x625949][i%4],x,h*.392,z,w,h,.18+rand()*.138,[.12,a,.1])
        if(ore){
          if(i%6===3)continue
          put(rock,copper[i%4],x+.043,h*1.121,z-.017,w*.947,h*.321,.088+rand()*.062,[.116,-.514,.379])
          if(i<10)put(rock,copper[(i+1)%4],x+.098,h*.739,z+.131,w*.461,h*.698,.056,[.254,-.462,.511])
        }else if(i<15){
          const height=(1.13-r)*(.667+.614*rand())
          const rot=[z*.824-.047,.261*a,-x*.824+.154],radius=.103+rand()*.084
          const prism=new T.CylinderGeometry(radius*.834,radius,height,6).toNonIndexed()
          prism.computeVertexNormals()
          const tip=V(0,height*.5+radius*.856,0).applyEuler(new T.Euler(...rot))
          const cone=new T.CylinderGeometry(0,radius*.834,radius*1.712,6).toNonIndexed()
          cone.computeVertexNormals()
          const y=h*.848+height*.357
          put(prism,mineral[i%4],x,y,z,1,1,1,rot)
          put(cone,mineral[(i+1)%4],x+tip.x,y+tip.y,z+tip.z,1,1,1,rot)
        }
      }
      break
    }
    default: throw new Error('Tipo de modelo desconocido '+type)
  }
  finish()
  root.scale.setScalar(radii[type])
  return root
}

export function model(type,team=0){
  const key = type+'_'+team
  if(!cache.has(key))cache.set(key,build(type,team))
  const root = cache.get(key).clone()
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
