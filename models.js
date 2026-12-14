import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Prototipos compartidos. Cada bloque rígido se hornea en una única malla.
const cache = new Map()
const enamel = new T.MeshStandardMaterial({vertexColors:true, roughness:.72, metalness:.09, flatShading:true})
const glow = new T.MeshBasicMaterial({vertexColors:true})
const P = Math.PI, white = 0xeeeede, ice = 0xc4d2d1, dark = 0x223844, glass = 0x18516a
const steel = 0x6c8893, ink = 0x101e2c, gold = 0xffac39, tire = 0x17232c
const V = (x,y,z) => new T.Vector3(x,y,z)
const cube = new T.BoxGeometry()
function batch(parent){
  const parts = [[],[]]
  function put(g,c,x,y,z,w,h,d,rotation,lit=false){
    const geo = g.index ? g.toNonIndexed() : g.clone()
    geo.deleteAttribute('uv')
    geo.scale(w,h,d)
    if(rotation) geo.applyQuaternion(rotation.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    geo.translate(x,y,z)
    const count = geo.attributes.position.count, color = new T.Color(c)
    const values = new Float32Array(count*3)
    for(let i=0;i<count;i++) color.toArray(values,i*3)
    geo.setAttribute('color',new T.BufferAttribute(values,3))
    parts[+lit].push(geo)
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
  function finish(){
    for(let i=0;i<2;i++){
      if(!parts[i].length)continue
      const mesh = new T.Mesh(mergeGeometries(parts[i]),i?glow:enamel)
      mesh.castShadow = mesh.receiveShadow = !i
      parent.add(mesh)
    }
  }
  return {b,cyl,lamp,beam,ring,dome,finish,put}
}

const radii = {hq:4, factory:3, lab:2.5, house:2, solar:2, wind:2, hydro:2, nuclear:2, tower:2,
  worker:.8,tank:.85,drone:.8,heli:1.6,metal:1.6,crystal:1.6}
function build(type,team){
  const root = new T.Group()
  const teamColor = [0x00c9bf,0xfa393f,0xa05fff][team] ?? steel
  const light = [0x53fff8,0xff755f,0xd799ff][team] ?? 0xffdb80
  const {b,cyl,lamp,beam,ring,dome,finish,put} = batch(root)
  function spin(x,y,z,axis,speed,draw,drive=false){
    const group = new T.Group()
    group.position.set(x,y,z)
    group.userData = {axis,speed,drive}
    const part = batch(group)
    draw(part)
    part.finish()
    root.add(group)
  }
  // Basamento oscuro con bandas de acceso, balizas y defensas de esquina.
  function apron(){
    b(dark,0,-.067,0,1.67,.26,1.62)
    b(steel,0,.06,0,1.72,.052,1.66)
    b(ice,0,.092,0,1.65,.027,1.59)
    for(const s of [-1,1]){
      b(dark,.76*s,.114,0,.055,.027,1.56)
      b(teamColor,0,.11,.75*s,1.5,.018,.04)
      for(const t of [-1,1]){
        b(teamColor,.77*s,.13,.736*t,.15,.09,.16)
        lamp(light,.77*s,.182,.736*t,.082,.014,.085)
      }
    }
    b(dark,0,.089,.805,.57,.05,.32,[.25,0,0])
    for(const s of [-1,1])b(white,.248*s,.117,.805,.022,.014,.32,[.25,0,0])
  }
  function antenna(x,y,z,h){
    cyl(steel,x,y+h*.5,z,.018,h,6,.009)
    cyl(white,x,y+h*.51,z,.032,.14,6)
    lamp(0xff6744,x,y+h,z,.04,.04,.04)
  }
  function block(x,y,z,w,d,floors,step=.15){
    const h = floors*step
    b(glass,x,y+h/2,z,w,h,d)
    for(let i=0;i<floors;i++){
      b(i===floors-1?white:ice,x,y+step*(i+1),z,w+.046,step*.24,d+.046)
      for(let j=0;j<4;j++){
        if((i+j*2)%5===0)lamp(0xffdf92,x+w*(j-1.5)/4,y+step*(i+.55),z+d/2+.001,w*.185,step*.43,.005)
      }
    }
    for(const s of [-1,1]){
      b(white,x+s*(w/2-.04),y+h/2,z,.067,h+.04,d+.055)
      b(teamColor,x+s*(w/2-.04),y+h*.6,z+d/2+.033,.054,h*.78,.016)
    }
    b(teamColor,x,y+h+.043,z,w+.03,.053,d+.035)
    b(white,x,y+h+.081,z,w+.056,.037,d+.061)
    b(steel,x,y+h+.104,z,w*.83,.013,d*.74)
    return y+h+.11
  }
  function helipad(x,y,z,r){
    cyl(dark,x,y,z,r,.036,24)
    ring(white,x,y+.021,z,r*.83,.01)
    for(const s of [-1,1])b(white,x+s*r*.23,y+.023,z,r*.125,.012,r*.75)
    b(white,x,y+.023,z,r*.46,.013,r*.12)
  }
  function vent(x,y,z){
    b(white,x,y+.05,z,.21,.1,.22)
    cyl(dark,x,y+.103,z,.081,.013)
    cyl(steel,x,y+.118,z,.03,.024)
  }
  if(radii[type]>=2)apron()
  switch(type){
    case 'hq': {
      // Aguja Mirador. Dos alas escalonadas rodean el observatorio.
      block(0,.11,-.02,1.15,.95,2,.106)
      block(-.42,.32,-.18,.42,.72,6,.139)
      block(.45,.32,-.21,.39,.68,4,.144)
      const top = block(.025,.37,-.26,.57,.56,10,.15)
      b(dark,.025,1.2,.067,.18,1.61,.105)
      b(teamColor,.025,1.21,.125,.135,1.63,.025)
      lamp(light,.025,1.36,.144,.025,1.21,.015)
      cyl(white,.02,top+.03,-.25,.28,.08,8,.22)
      dome(glass,.02,top+.066,-.25,.18,.135,.18)
      ring(light,.02,top+.063,-.25,.19,.013,undefined,true)
      antenna(-.18,top,-.42,.55)
      antenna(.21,top,-.42,.27)
      helipad(-.31,.435,.39,.34)
      vent(.42,.986,-.2)
      vent(-.42,1.264,-.32)
      for(const s of [-1,1]){
        beam(white,[.33*s,.31,.45],[.20*s,1.04,.066],.043)
        beam(white,[.39*s,.22,.53],[.33*s,.34,.45],.041)
      }
      b(dark,0,.19,.53,.45,.16,.19)
      b(teamColor,0,.293,.55,.55,.052,.24)
      lamp(light,0,.238,.632,.36,.022,.01)
      break
    }
    case 'house': {
      const top=block(-.28,.12,-.17,.61,.85,6,.18)
      block(.32,.115,.015,.50,.91,4,.17)
      vent(-.26,top,-.38)
      for(let i=0;i<3;i++){
        b(0x70a764,-.28,top+.013,-.157+i*.12,.44,.03,.095)
      }
      b(white,-.075,.22,.45,.59,.18,.39)
      b(teamColor,-.075,.33,.45,.62,.05,.41)
      break
    }
    case 'factory': {
      b(ice,0,.408,-.052,1.34,.598,1.09)
      for(const s of [-1,1]){
        const x=s*.324
        b(dark,x,.323,.511,.51,.424,.063)
        for(let i=0;i<5;i++)b(steel,x,.30+i*.047,.548,.43,.028,.03)
        lamp(gold,x,.563,.55,.33,.028,.026)
        b(teamColor,x,.65,.05,.593,.145,1.205)
        b(white,x,.732,.05,.59,.043,1.2)
        for(let i=0;i<5;i++){
          b(glass,x,.785,-.4+i*.196,.46,.044,.148,[.33,0,0])
          b(steel,x,.798,-.478+i*.196,.478,.062,.026)
        }
        b(teamColor,x,.763,.572,.543,.036,.096)
        b(steel,x,.12,.69,.48,.03,.38)
        for(const t of [-1,1])b(gold,x+t*.218,.14,.69,.029,.02,.38)
      }
      for(const x of [-.58,-.363]){
        cyl(dark,x,.637,-.608,.101,1.08)
        cyl(ice,x,.907,-.608,.081,.78,12,.063)
        cyl(teamColor,x,1.21,-.608,.074,.072)
        cyl(ink,x,1.301,-.608,.05,.014)
      }
      break
    }
    case 'lab': {
      cyl(white,0,.205,0,.72,.22,12,.65)
      cyl(glass,0,.515,0,.635,.47,12)
      for(let i=0;i<12;i++){
        const a = i*P/6
        cyl(white,.63*Math.cos(a),.515,.63*Math.sin(a),.03,.5,6)
      }
      for(const y of [.36,.68,.78])cyl(y===.68?teamColor:white,0,y,0,.679,.068,12)
      dome(glass,0,.8,0,.493,.425,.493)
      for(let i=0;i<3;i++)ring(ice,0,.80,0,.49,.019,[0,i*P/3,0])
      ring(light,0,.821,0,.556,.026,undefined,true)
      spin(0,1.22,0,'y',.67,({ring,b})=>{
        ring(teamColor,0,0,0,.46,.031,[1,.12,0])
        b(white,0,.249,.387,.112,.086,.125)
      })
      break
    }
    case 'solar': {
      for(const z of [-.51,0,.51]){
        for(const x of [-.36,.36]){
          cyl(dark,x,.264,z,.052,.31,8)
          b(white,x,.411,z,.702,.055,.467,[.45,0,0])
          for(let j=-2;j<=2;j++){
            b(0x183779,x+j*.134,.441,z+.015,.121,.028,.431,[.45,0,0])
          }
          b(0x79b7ee,x,.455,z+.022,.659,.007,.012,[.45,0,0])
          b(teamColor,x,.327,z+.217,.693,.044,.024,[.45,0,0])
        }
      }
      break
    }
    case 'wind': {
      cyl(teamColor,0,.28,0,.328,.364,12,.207)
      cyl(white,0,1.46,0,.133,2.26,14,.059)
      cyl(teamColor,0,2.43,0,.079,.137)
      b(white,0,2.59,-.034,.225,.207,.541)
      b(teamColor,0,2.61,-.269,.231,.125,.095)
      lamp(gold,0,2.713,-.195,.054,.045,.052)
      spin(0,2.59,.291,'z',1.27,({beam,cyl})=>{
        for(let i=0;i<3;i++){
          const a = 2*P*i/3
          const radial = (r,k=0)=>[Math.cos(a+k)*r,Math.sin(a+k)*r,0]
          beam(white,radial(.04),radial(.313),.047)
          beam(white,radial(.29),radial(1.055,.083),.062)
          beam(teamColor,radial(1.038,.083),radial(1.17,.087),.049)
        }
        cyl(ice,0,0,0,.133,.188,12,.038,[P/2,0,0])
      })
      block(-.405,.11,-.43,.399,.34,1)
      break
    }
    case 'hydro': {
      b(steel,0,.45,-.18,1.51,.69,.82)
      b(glass,0,.835,-.274,1.45,.189,.52)
      b(teamColor,0,.957,-.274,1.54,.089,.55)
      b(white,0,1.032,-.274,1.57,.077,.59)
      for(let i=-2;i<=2;i++){
        const x=.294*i
        b(ice,x,.41,.427,.069,.326,.854,[.723,0,0])
        b(white,x,.844,-.012,.044,.211,.052)
        if(i<2){
          b(0x146697,x+.147,.395,.42,.244,.193,.793,[.723,0,0])
          b(0x37c1eb,x+.147,.46,.479,.236,.024,.766,[.723,0,0])
          b(0x99edff,x+.147,.213,.787,.238,.027,.102,[.723,0,0])
          b(white,x+.18,.463,.496,.036,.03,.533,[.723,0,0])
        }
      }
      for(const x of [-.44,0,.44])vent(x,1.07,-.285)
      break
    }
    case 'nuclear': {
      for(const x of [-.357,.357]){
        cyl(ice,x,.55,-.279,.411,.88,20,.235)
        cyl(white,x,1.119,-.279,.235,.268,20,.247)
        cyl(teamColor,x,1.315,-.279,.247,.13,20,.265)
        cyl(white,x,1.526,-.279,.265,.293,20,.316)
        cyl(ink,x,1.678,-.279,.266,.017,20)
        ring(white,x,1.69,-.279,.293,.031)
      }
      cyl(steel,-.303,.334,.39,.335,.45,16)
      cyl(teamColor,-.303,.556,.39,.341,.092,16)
      dome(white,-.303,.6,.39,.332,.32,.332)
      block(.363,.117,.425,.527,.48,2)
      break
    }
    case 'tower': {
      cyl(dark,0,.23,0,.59,.24,8,.52)
      cyl(teamColor,0,.4,0,.52,.104,8,.47)
      cyl(ice,0,.895,0,.43,.9,8,.24)
      cyl(glass,0,1.406,0,.423,.245,8,.448)
      cyl(white,0,1.565,0,.5,.091,8)
      ring(light,0,1.264,0,.4,.023,undefined,true)
      spin(0,1.625,0,'y',1.45,({b,cyl,lamp})=>{
        cyl(steel,0,.138,0,.136,.3)
        b(teamColor,0,.334,0,.76,.35,.229,[-.24,0,0])
        b(dark,0,.371,.119,.669,.242,.039,[-.24,0,0])
        lamp(light,0,.373,.144,.526,.043,.021)
      })
      break
    }
    case 'worker':
    case 'tank': {
      const civil=type==='worker'
      for(const z of [-.61,0,.61]){
        spin(0,.275,z,'x',14,({cyl,b})=>{
          for(const s of [-1,1]){
            cyl(tire,s*.604,0,0,.294,.246,10,.294,[0,0,P/2])
            cyl(steel,s*.731,0,0,.171,.044,8,.171,[0,0,P/2])
            cyl(dark,s*.756,0,0,.078,.04,8,.078,[0,0,P/2])
            b(ice,s*.754,.115,0,.02,.105,.055)
          }
        },true)
      }
      for(const s of [-1,1]){
        b(civil?gold:teamColor,s*.593,.574,0,.27,.136,1.79)
        lamp(0xffffd8,s*.52,.465,.908,.23,.125,.051)
        lamp(0xff4926,s*.52,.465,-.908,.23,.125,.051)
      }
      b(dark,0,.363,0,1.24,.321,1.79)
      b(teamColor,0,.574,0,1.11,.235,1.76)
      if(civil){
        b(glass,0,.832,.518,.918,.475,.588)
        b(white,0,1.104,.494,1.039,.112,.705)
        b(steel,0,.721,-.355,.99,.124,1.036)
        for(const s of [-1,1])b(gold,s*.483,.884,-.355,.116,.37,1.069)
        b(gold,0,.876,-.836,1.046,.386,.088)
        lamp(gold,0,1.222,.554,.213,.171,.164)
      }else{
        cyl(dark,0,.739,-.103,.647,.189,8,.508)
        cyl(teamColor,0,.897,-.103,.54,.205,8,.432)
        b(white,0,1.021,-.103,.476,.064,.47)
        b(ink,0,.908,.419,.573,.217,.174)
        lamp(light,0,.925,.514,.446,.063,.021)
        antenna(-.395,.809,-.486,.512)
      }
      break
    }
    case 'heli': {
      put(new T.SphereGeometry(1,12,8),teamColor,0,.04,.144,.338,.354,.627)
      put(new T.SphereGeometry(1,12,8),glass,0,.066,.449,.316,.303,.398)
      beam(white,[0,.045,-.124],[0,.232,-1.141],.092)
      b(teamColor,0,.305,-1.054,.103,.498,.226,[-.325,0,0])
      b(ice,0,.231,-.895,.69,.042,.158)
      for(const s of [-1,1]){
        beam(steel,[s*.168,-.135,.213],[s*.292,-.414,.175],.034)
        beam(steel,[s*.168,-.135,-.155],[s*.292,-.414,-.214],.034)
        b(dark,s*.292,-.425,.077,.076,.068,.86)
        lamp(light,s*.303,.049,.156,.082,.074,.243)
      }
      cyl(steel,0,.433,0,.061,.27)
      spin(0,.563,0,'y',27,({b,cyl})=>{
        cyl(ink,0,.037,0,.077,.066)
        for(const a of [0,P/2])b(dark,0,0,0,.089,.027,2.142,[0,a,0])
      })
      spin(.084,.33,-1.083,'x',42,({b})=>b(ink,0,0,0,.03,.057,.478))
      break
    }
    case 'drone': {
      b(teamColor,0,0,0,.767,.348,.835)
      b(white,0,.215,0,.499,.098,.642)
      b(ink,0,-.02,.425,.536,.236,.123)
      lamp(light,0,0,.495,.349,.073,.035)
      for(const s of [-1,1])for(const t of [-1,1]){
        const x=.637*s,z=.599*t
        beam(steel,[0,0,0],[x,0,z],.087)
        ring(dark,x,.072,z,.359,.052)
        cyl(teamColor,x,.081,z,.106,.185)
        spin(x,.119,z,'y',34*t*s,({b})=>b(ice,0,0,0,.076,.027,.622))
      }
      break
    }
    case 'metal':
    case 'crystal': {
      const ore=type==='metal'
      const colors=ore?[0xae512e,0xed8340,0xf6ad55,0x8e4731]:[0x129dd7,0x4bdcef,0x97f5ff,0x287dcb]
      cyl(0x53555b,0,.058,0,.912,.245,10,.689)
      for(let i=0;i<15;i++){
        const a=i*2.399, r=.222*Math.sqrt(i),x=r*Math.sin(a),z=r*Math.cos(a)
        put(new T.DodecahedronGeometry(1),i%2?0x65544c:0x47505e,x,.129,z,.309,.28,.29,[a,0,a])
        if(ore){
          put(new T.DodecahedronGeometry(1),colors[i%4],x,.764-.63*r,z,.284,.385-.17*r,.286,[a,0,a])
        }else{
          const h=1.338-r
          const rot=[z*.566,0,-x*.566]
          cyl(colors[i%4],x,h*.46,z,.206,h,5,.177,rot)
          const tip=V(0,h*.5+.19,0).applyEuler(new T.Euler(...rot))
          cyl(colors[(i+1)%4],x+tip.x,h*.46+tip.y,z+tip.z,.182,.39,5,0,rot)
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
