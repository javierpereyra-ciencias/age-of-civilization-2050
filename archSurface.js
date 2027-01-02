import * as T from 'three'

// RGBA lineal. R recoge la pátina del hormigón, G los paños de vidrio,
// B las celdas solares y A la ocupación luminosa de las oficinas.
function surfaceAtlas(){
  const size=256, data=new Uint8Array(size*size*4)
  let seed=2050
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const panels=Array.from({length:64},()=>[.34+random()*.35,random()>.64?.18+random()*.8:0])
  const streaks=Array.from({length:256},()=>random()*.063)
  for(let v=0,i=0;v<size;v++)for(let u=0;u<size;u++){
    const x=u%32,y=v%32, [shade,lit]=panels[(u>>5)+8*(v>>5)]
    const mortar=(u%64<2||v%64<2)
    const frame=x<2||y<2
    const blind=y>24
    const run=streaks[(u>>2)*4]*(1+Math.cos(v*.0491))
    data[i++]=255*(.67+random()*.2+streaks[u]+run-(mortar?.22:0))
    data[i++]=255*(frame?.98:blind?.21:shade*(.68+.012*y))
    data[i++]=255*(frame?1:(u%8===0?.56:.20+.22*shade))
    data[i++]=255*(frame||blind?0:lit*(.5+.021*y))
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
// Sonda panorámica local para paños de vidrio. El paisaje es una aproximación
// del valle, generada una vez y filtrada con mipmaps en las vistas lejanas.
function valleyProbe(){
  const W=1024,H=256,data=new Uint8Array(W*H*4)
  let seed=90569
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function pixel(x,y,r,g,b){
    const i=((x+W)%W+y*W)*4
    data[i]=r; data[i+1]=g; data[i+2]=b; data[i+3]=255
  }
  for(let x=0;x<W;x++){
    const a=x/W*2*Math.PI
    const ridge=145+14*Math.sin(a*6)+8*Math.sin(a*13)+4*Math.sin(a*45)+rand()*2
    for(let y=0;y<H;y++){
      const cloud=.46+.19*Math.sin(a*6+y*.19)+.14*Math.cos(a*41+y*.33)+.08*Math.sin(a*119+y*.45)
      const dust=rand()*.4+cloud
      if(y>ridge){
        const haze=1-(y-145)/162
        pixel(x,y,37+106*haze+47*cloud,97+77*haze+43*cloud,192+49*haze+12*cloud)
      }else if(y>125){
        const k=12*cloud+(y-121)*.77
        pixel(x,y,16+k,26+k,38+k)
      }else{
        const road=Math.abs(y-44-14*Math.cos(5*a))
        const k=road<5?(road>4?135:35):12+44*dust
        pixel(x,y,k,k*.93,k*.69)
      }
    }
  }
  for(let i=0;i<540;i++){
    const x=Math.floor(rand()*W), y=Math.floor(126-i*.193+rand()*15)
    const h=Math.floor((15+rand()*43)*(.65+i/900))
    const lit=rand()*.68+.18
    for(let j=0;j<h;j++){
      const width=Math.floor((1-j/h)*h*(.15+rand()*.22))
      for(let k=-width;k<=width;k++){
        const f=lit*(.24+.76*rand())*(1-k/(width+1))
        if(rand()<.09)continue
        pixel(x+k,y+j,3+f*44,6+f*48,6+f*14)
      }
    }
  }
  const map=new T.DataTexture(data,W,H)
  map.wrapS=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
const valley=valleyProbe()
const night={value:0}
export function modelLight(day){
  night.value=1-T.MathUtils.smoothstep(day,.1,.75)
}
// RG = normal tangente, B = rugosidad, A = metal expuesto o árido.
// Los cordones de soldadura y las picaduras se filtran juntos con mipmaps.
function workshop(){
 const n=256,data=new Uint8Array(n*n*4),height=new Float32Array(n*n)
 let state=882
 const rand=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=y*n+x,edge=Math.min(x%128,128-x%128,y,n-y)
  const bead=Math.max(0,1-edge/3)*(.65+.19*Math.cos((x+y)*1.3))
  const scratch=(y+Math.floor(x*.37))%71===0&&x%93<30
  const chip=rand()>.985||scratch?1:0
  height[k]=rand()*.08+bead-.27*chip
  data[4*k+2]=Math.max(0,175+rand()*78-105*chip-80*bead)
  data[4*k+3]=255*Math.max(chip,bead)
 }
 for(let i=0;i<n*n;i++){
  const x=i%n
  data[4*i]=128+92*(height[x?i-1:i+n-1]-height[x<n-1?i+1:i-n+1])
  data[4*i+1]=128+92*(height[(i+n*n-n)%(n*n)]-height[(i+n)%(n*n)])
 }
 const tex=new T.DataTexture(data,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.magFilter=T.LinearFilter
 tex.generateMipmaps=tex.needsUpdate=true
 return tex
}
// Ruido continuo en el espacio del modelo: el camuflaje sigue de una placa a la otra sin cortes.
const fieldNoise=`
  float fieldHash(vec3 p){p=fract(p*.3183+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float fieldNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(fieldHash(i),fieldHash(i+vec3(1,0,0)),f.x),mix(fieldHash(i+vec3(0,1,0)),fieldHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(fieldHash(i+vec3(0,0,1)),fieldHash(i+vec3(1,0,1)),f.x),mix(fieldHash(i+vec3(0,1,1)),fieldHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
`
export const surface=new T.MeshStandardMaterial({vertexColors:true,map:surfaceAtlas(),normalMap:workshop()})
surface.onBeforeCompile=function(shader){
  shader.uniforms.damageLevel=this.userData.damageLevel||{value:0}
  shader.uniforms.night=night
  shader.uniforms.valley={value:valley}
  shader.vertexShader='attribute vec4 finish; flat varying vec4 coat; varying vec3 panelPos;\n'+shader.vertexShader
    .replace('#include <uv_vertex>','#include <uv_vertex>\ncoat=finish; panelPos=position;')
  shader.fragmentShader=fieldNoise+'uniform float night,damageLevel; flat varying vec4 coat; varying vec3 panelPos; uniform sampler2D valley;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec4 mask=texture2D(map,vMapUv);
      // Acumulación en zócalos y escurrimientos verticales sobre revestimientos.
      vec2 wall=vec2(panelPos.x+panelPos.z*.817,panelPos.y);
      float dirt=texture2D(map,wall*vec2(.87,.19)).r;
      float seam=1.-smoothstep(.0,.18,panelPos.y-.08);
      float patina=clamp((.88-dirt)*3.+seam*.24,0.,1.)*(coat.z>=11.?0.:coat.w);
    `)
    .replace('#include <opaque_fragment>',`
      if(coat.z==1. || coat.z==6.){
        vec3 sight=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
        float fresnel=pow(1.-clamp(dot(sight,normal),0.,1.),3.);
        vec2 panel=fract(vMapUv*8.);
        float pane=coat.z==1.?1.:0.;
        vec2 jitter=(panel-.5)*vec2(.0019,.009)*pane;
        vec2 st=vec2(atan(ray.z,ray.x)*.15915494+.136*dot(panelPos.xz,vec2(ray.z,-ray.x)),
          .516+ray.y*.327+.142*panelPos.y)+jitter;
        vec3 landscape=texture2D(valley,st,-.82).rgb;
        float underSlab=smoothstep(.65,.99,panel.y);
        float occlusion=pane*(.18*underSlab+.35*(1.-smoothstep(.11,.63,panelPos.y)));
        float frame=1.-smoothstep(.0,.063,min(panel.x,panel.y));
        float exposure=(1.-.954*night)*(.18+fresnel*.4)*(.65+mask.g*.72);
        outgoingLight+=landscape*vec3(.83,.89,1.)*exposure;
        outgoingLight+=pane*frame*(1.-night)*.027;
        outgoingLight*=1.-occlusion*(1.-night);
      }
      #include <opaque_fragment>
    `)
    .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=min(1.,coat.x+.17*patina);
      diffuseColor.rgb*=mix(1.,mask.r,coat.z>=11.?0.:coat.w);
      float bare=0.;vec2 plate=vec2(0.);
      diffuseColor.rgb*=1.-patina*vec3(.26,.31,.37);
      if(coat.z==1.){
        // Intersección del rayo visual con el fondo de una oficina virtual.
        // La cara posterior se desliza respecto de las jambas del paño.
        vec3 view=normalize(vViewPosition);
        vec3 vertical=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
        vec3 facadeNormal=normalize(vNormal);
        vec3 across=cross(vertical,facadeNormal);
        vec2 slope=vec2(dot(view,across),dot(view,vertical))/max(.18,dot(view,facadeNormal));
        vec2 cell=vMapUv*8.;
        vec2 rear=fract(cell)-slope*vec2(.42,.27);
        vec2 edge=min(rear,1.-rear);
        vec2 footprint=fwidth(cell);
        float detail=1.-smoothstep(.2,.52,max(footprint.x,footprint.y));
        float inside=smoothstep(-.035,.035,min(edge.x,edge.y));
        float office=mix(1.,.38+.5*inside+.28*smoothstep(.07,.14,edge.x),detail);
        diffuseColor.rgb*=mask.g*.61*office;
        totalEmissiveRadiance+=vec3(1.6,1.05,.54)*mask.a*night*office;
        roughnessFactor+=.091*mask.g;
      }else if(coat.z==2.){
        diffuseColor.rgb*=mask.b;
      }else if(coat.z==3.){
        totalEmissiveRadiance+=diffuseColor.rgb*(.75+night*3.);
      }else if(coat.z==4. || coat.z==7. || coat.z==8.){
        vec2 stone=panelPos.xz+panelPos.y*vec2(.427,-.243);
        float chips=texture2D(map,stone*.147).r;
        float stratum=dot(stone,vec2(18.,31.))+chips*5.2+sin(33.*stone.x)*.73;
        float vein=(1.-smoothstep(.0,.32,abs(sin(stratum))))*(1.-smoothstep(.7,2.3,fwidth(stratum)));
        float quartz=vein*.55+smoothstep(.77,.97,chips)*.43;
        diffuseColor.rgb*=.53+.67*smoothstep(.67,.89,chips);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.49,.44),quartz*(coat.z==8.?.22:.53));
        roughnessFactor=min(1.,roughnessFactor+quartz*.33);
        if(coat.z!=8.)totalEmissiveRadiance+=diffuseColor.rgb*(.06+night*.41);
      }else if(coat.z==5.){
        totalEmissiveRadiance+=diffuseColor.rgb*(.07+night*.32);
      }else if(coat.z>=11.){
        // Tropas y vehículos. Las tramas finas se apagan de lejos para que no titilen.
        vec3 facing=abs(normalize(cross(dFdx(panelPos),dFdy(panelPos))));
        plate=facing.y>.62?panelPos.xz:facing.x>facing.z?panelPos.zy:panelPos.xy;
        float pixel=max(fwidth(plate.x),fwidth(plate.y));
        if(coat.z==11.||coat.z==13.){
          float weave=sin(plate.x*240.)*sin(plate.y*240.)*(1.-smoothstep(.004,.013,pixel));
          float folds=fieldNoise(panelPos*vec3(15.,8.,15.)+4.);
          if(coat.z==11.){
            // Camuflaje pixelado de tres tonos.
            vec3 cell=floor(panelPos*34.)/34.;
            float blot=fieldNoise(cell*9.)*.68+fieldNoise(cell*21.+9.)*.32;
            diffuseColor.rgb*=blot<.4?vec3(.5,.52,.5):blot>.6?vec3(1.34,1.27,1.1):vec3(1.);
          }else{
            // Correaje cosido: cintas horizontales con costura.
            float strap=abs(fract(plate.y*13.)-.5)*2.;
            diffuseColor.rgb*=.8+.3*smoothstep(.12,.3,strap);
          }
          diffuseColor.rgb*=(.8+.36*folds)*(1.+.13*weave);
          float dust=(1.-smoothstep(.06,.5,panelPos.y))*smoothstep(.3,.75,folds+.2)*coat.w;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.125,.075),dust*.62);
        }else{
          vec4 worn=texture2D(normalMap,plate*.83+.21);
          float broad=fieldNoise(panelPos*3.1+2.)*.7+fieldNoise(panelPos*7.3)*.3;
          if(coat.z==12.){
            // Manchas grandes de borde definido, pintadas a mano sobre la chapa.
            float edge=max(.012,fwidth(broad));
            diffuseColor.rgb*=mix(vec3(1.12,1.08,.96),vec3(.5,.54,.5),smoothstep(.55-edge,.55+edge,broad));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.235,.14),.72*(1.-smoothstep(.37-edge,.37+edge,broad)));
          }
          if(coat.z==14.)totalEmissiveRadiance+=diffuseColor.rgb*(.05+night*.32);
          // Juntas entre paneles, saltaduras hasta el metal y polvo acumulado abajo.
          vec2 joint=abs(fract(plate*2.35+.5)-.5)/2.35;
          float gap=(1.-smoothstep(.004,.004+max(.005,pixel),min(joint.x,joint.y)))*(1.-smoothstep(.01,.03,pixel));
          float fleck=fieldNoise(panelPos*31.)*.6+fieldNoise(panelPos*67.)*.4;
          bare=smoothstep(.7,.76,fleck+.1*worn.a+.07*broad)*(1.-smoothstep(.012,.035,pixel));
          diffuseColor.rgb*=(.84+.3*fieldNoise(panelPos*vec3(13.,2.4,13.)))*(1.-.5*gap);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.34,.33),bare*.8);
          float mud=(1.-smoothstep(.1,.78,panelPos.y+.25*broad))*smoothstep(.28,.7,fleck*.5+broad*.6)*coat.w;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.115,.066),mud*.72);
          roughnessFactor=mix(mix(roughnessFactor+.2*(worn.b-.7),.34,bare),.95,mud);
          bare*=1.-mud;
        }
      }
    `)
    .replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=mix(coat.y,.82,bare);
      vec2 relief=vec2(0.);
      if(coat.z==12.||coat.z>=14.)relief=(texture2D(normalMap,plate*.83+.21).rg*2.-1.)*.28;
      if(coat.z==9.||coat.z==10.){
        vec4 finishMap=texture2D(normalMap,vNormalMapUv);
        float wear=finishMap.a;
        relief=(finishMap.rg*2.-1.)*(coat.z==9.?.62:.3);
        roughnessFactor=clamp(roughnessFactor+(finishMap.b-.78)*.49,.15,1.);
        if(coat.z==9.){
          float mud=(1.-smoothstep(.04,.52,panelPos.y))*smoothstep(.71,.96,dirt);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.32,.3),wear*.76);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.057,.03),mud*.54);
          metalnessFactor=mix(coat.y,.87,wear)*(1.-mud*.73);
          roughnessFactor=mix(roughnessFactor,.92,mud);
        }else{
          float soot=smoothstep(.94,1.15,damageLevel*.78+(1.-dirt)*1.55+wear*.42);
          diffuseColor.rgb*=1.-.22*wear-soot*.72;
          diffuseColor.rgb*=1.-.18*seam;
        }
      }
    `)
    .replace('#include <normal_fragment_maps>',`
      if(coat.z>=9.)normal=normalize(normal+tbn[0]*relief.x+tbn[1]*relief.y);
    `)
}

// La geometría sigue compartida. Sólo la central tiene estado de deterioro propio.
export function plantSurface(root){
 const material=surface.clone()
 material.userData.damageLevel={value:0}
 material.onBeforeCompile=finishPlant
 root.traverse(o=>{if(o.material===surface)o.material=material})
 return material
}
const finishPlant=surface.onBeforeCompile
