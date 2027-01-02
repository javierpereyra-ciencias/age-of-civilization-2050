import * as T from 'three'
import {cordillera,delta,size,pampa} from './world.js'

// Ruido de valores periódico. El período explícito evita costuras en el mapa.
const hash=(i,j)=>{
  let h=Math.imul(i,1597334677)^Math.imul(j,3812015801)
  h=Math.imul(h^(h>>>16),2246822507)
  return ((h^(h>>>13))>>>0)/4294967296
}
export function noise(x,z,n=1024){
  const a=Math.floor(x),b=Math.floor(z), m=n-1
  const u=(x-a)**2*(3-2*(x-a)),v=(z-b)**2*(3-2*(z-b))
  return (1-v)*((1-u)*hash(a&m,b&m)+u*hash((a+1)&m,b&m))+
            v*((1-u)*hash(a&m,(b+1)&m)+u*hash((a+1)&m,(b+1)&m))
}

export function texture(bytes,n) {
  const t=new T.DataTexture(bytes,n,n)
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}

// Mapa empaquetado: altura fractal, grano fino, gradiente en x y z.
function stoneMap(){
  const n=512,bytes=new Uint8ClampedArray(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=(i+j*n)*4
    let f=0
    for(let p=8,w=.37;p<=256;p*=2,w*=.71) f+=w*noise(p*i/n,p*j/n,p)
    bytes[k]=255*(f-.05)
    bytes[k+1]=255*(hash(i,j)*.52+noise(i*.25,j*.25,128)*.48)
  }
  const h=(i,j)=>bytes[((i&511)+(j&511)*512)*4]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=(i+j*n)*4
    bytes[k+2]=128+4*(h(i+1,j)-h(i-1,j))
    bytes[k+3]=128+4*(h(i,j+1)-h(i,j-1))
  }
  const t=texture(new Uint8Array(bytes.buffer),n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  return t
}

// Microrelieve de pastos y grava. Cada canal conserva una escala distinta.
function meadowMap(){
  const data=new Uint8ClampedArray(512*512*4)
  const at=(x,y)=>4*((Math.floor(x)&511)+512*(Math.floor(y)&511))
  for(let i=0;i<512*512;i++){
    const x=i&511,y=i>>9
    data[4*i]=64+hash(x,y)*84
    data[4*i+1]=28+hash(y,x)*84
    data[4*i+2]=255*noise(x/16,y/16,32)
    data[4*i+3]=255*hash(y+37,x)
  }
  for(let j=0;j<8300;j++){
    const x=hash(j,22)*512,y=hash(j,33)*512
    const r=1+hash(j,43)**3*5
    for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++){
      if(a*a+b*b<r*r)data[at(x+a,y+b)+1]=89+hash(j,72)*85+(a-b)*55/r
    }
    const k=hash(j,12)*6.28
    for(let l=0;l<6;l++){
      const u=k+(hash(j,l)-.5)*2.8,dx=Math.sin(u),dy=Math.cos(u)
      const len=3+10*hash(l,j)
      for(let t=0;t<len;t++){
        const a=x+t*dx,b=y+t*dy
        data[at(a-2,b+1)]=41+hash(l,j)*38
        data[at(a,b)]=93+hash(l,j)*84+64*t/len
      }
    }
  }
  const t=texture(new Uint8Array(data.buffer),512)
  t.wrapS=t.wrapT=T.RepeatWrapping
  return t
}
// Proyección triplanar sin costuras UV sobre bloques erosionados.
export function boulderMaterial(detail){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.granite={value:detail}
    const vars='varying vec3 siteStone, stoneDir;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      siteStone=position; stoneDir=normal;
    `)
    shader.fragmentShader=vars+'uniform sampler2D granite;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=stoneDir*stoneDir;
        w=w*w;w/=max(dot(w,vec3(1.)),.00001);
        vec3 p=siteStone*.29;
        vec4 a=texture2D(granite,p.yz),b=texture2D(granite,p.zx),c=texture2D(granite,p.xy);
        vec4 grain=w.x*a+w.y*b+w.z*c;
        float band=abs(grain.r+.15*siteStone.y-.57);
        float dark=smoothstep(.0,.062,band);
        float waterline=1.-smoothstep(-.3,.11,siteStone.y+.28*(grain.r-.5));
        diffuseColor.rgb*=max(.13,(grain.r+grain.g*.81+.2)*(.47+.64*dark)-waterline*.36);
        diffuseColor.rgb+=vec3(.093,.068,.04)*smoothstep(.66,.82,grain.r);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor-=.51*waterline;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 gradient=w.x*vec3(0.,a.ba-.5)+w.y*vec3(b.a-.5,0.,b.b-.5)+w.z*vec3(c.ba-.5,0.);
        vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        normal=normalize(mix(normal,facet,.32)-mat3(viewMatrix)*gradient*.94);
      `)
  }
  return mat
}
export function groundMaterial(marks){
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  if(cordillera)mat.defines={...mat.defines,PASO_ANDINO:1}
  if(delta)mat.defines={...mat.defines,PARANA:1}
  if(pampa)mat.defines={...mat.defines,PAMPA:1}
  const detail=stoneMap()
  mat.userData.stone=detail
  const micro=meadowMap()
  mat.addEventListener('dispose',()=>{detail.dispose();micro.dispose();marks.map.dispose()})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.biomeMap={value:detail}
    shader.uniforms.meadowMap={value:micro}
    shader.uniforms.groundScars={value:marks.map}
    shader.uniforms.soaked=marks.moisture
    shader.uniforms.flooded=marks.flood
    shader.uniforms.iced=marks.ice
    shader.uniforms.hasMarks=marks.enabled
    const vars='varying vec3 vSite; varying vec3 vLand;\n'
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSite=position;
      vLand=vec3(uv,normal.y);
    `)
    shader.fragmentShader=vars+'uniform sampler2D biomeMap,meadowMap,groundScars; uniform float soaked,hasMarks,flooded,iced;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 valley=vSite.xz;
        float elevation=vSite.y;
        // La proyección sesgada conserva la escala de las vetas en paredes empinadas.
        vec4 macro=texture2D(biomeMap,valley*.031);
        vec4 fine=texture2D(biomeMap,valley*.147);
        vec2 veins=mat2(.094,-.066,.066,.094)*valley;
        veins+=vec2(-.026,.079)*elevation+(macro.ba-.5)*.028;
        vec4 strata=texture2D(biomeMap,veins);
        float wet=macro.r-.5;
        float dust=fine.r-.5;
        float grit=macro.g-.5;
        float hills=1.-vLand.z;
        float rock=smoothstep(.03,1.6,elevation*.88+hills*1.48+wet*.78+dust*.7);
        float snow=smoothstep(4.4,6.42,elevation+wet*6.+dust*3.-hills*9.2+strata.r*2.);
        float cracks=abs(strata.r+wet*.37+dust*.41-.48);
        vec3 cliff=mix(vec3(.035,.037,.041),vec3(.315,.271,.231),
          smoothstep(.0,.24,cracks)*.74+wet*.6+dust*.56);
        cliff*=.8+.42*strata.g+grit*.41;
        // Capas inclinadas quebradas por cárcavas que siguen la pendiente.
        float bedding=elevation*.82+dot(valley,vec2(.12,-.071))+wet*1.13+strata.r*.34;
        float seam=abs(fract(bedding)-.5);
        float fissure=1.-smoothstep(.016,.062+fwidth(bedding),seam);
        float gully=1.-smoothstep(.01,.091,abs(fine.r+wet*.28-.47));
        cliff*=1.-(.29*fissure+.21*gully)*smoothstep(.04,.48,hills);
        cliff+=vec3(.059,.035,.019)*smoothstep(.56,.75,strata.r)*(1.-gully);
        #ifdef PASO_ANDINO
          // Nieve acumulada en cornisas y canaletas, roca desnuda en paredones.
          float drift=wet*3.6+dust*2.9+strata.r*1.4;
          float crest=smoothstep(3.3,5.55,elevation+drift-hills*5.9);
          snow=crest*(1.-.79*smoothstep(.54,.85,hills+.19*dust));
          cliff*=vec3(.78,.93,1.19);
        #endif
        vec4 thatch=texture2D(meadowMap,valley*.058+macro.r*.016);
        vec4 sand=texture2D(meadowMap,mat2(.092,.063,-.063,.092)*valley+macro.ba*.017);
        float blades=thatch.r-.5;
        float patchiness=thatch.b*.42+sand.b*.31+wet*.79+dust*.82;
        vec3 meadow=mix(diffuseColor.rgb,vec3(.365,.242,.073),smoothstep(.29,.68,patchiness)*.72);
        #ifdef PAMPA
          snow=0.;
          meadow=mix(meadow,vec3(.115,.179,.043),smoothstep(.05,.69,wet+.28)*.54);
        #endif
        #ifdef PARANA
          // Bajíos húmedos y albardones cubiertos de pasto.
          snow=0.;
          vec3 wetland=mix(vec3(.034,.091,.037),vec3(.25,.34,.071),smoothstep(.07,.75,patchiness));
          meadow=mix(diffuseColor.rgb,wetland,.6);
        #endif
        #ifdef PASO_ANDINO
          vec3 steppe=mix(vec3(.061,.087,.067),vec3(.37,.264,.132),smoothstep(.24,.83,patchiness));
          meadow=mix(meadow,steppe,.53);
        #endif
        meadow*=max(.22,.90+wet*.58+dust*.94+grit*.66+blades*1.23+(sand.a-.5)*.57);
        // Rodadas, terraplén y guijarros usan escalas independientes.
        float dist=vLand.x+dust*.35+wet*.14+grit*.21+blades*.27;
        float bed=1.-smoothstep(.94,1.26,dist);
        float lane=abs(vLand.x+dust*.16+grit*.058-.52);
        float rut=(1.-smoothstep(.035,.19,lane))*(.69+.24*thatch.b+dust);
        vec3 track=mix(vec3(.241,.195,.142),vec3(.401,.311,.201),rut);
        #ifdef PASO_ANDINO
          track=mix(vec3(.259,.213,.177),vec3(.447,.364,.261),rut);
        #endif
        float gravel=sand.g-.44;
        track*=.94+dust*.47+wet*.32+grit*.35+gravel*(.57+1.32*smoothstep(.6,1.08,dist))+(thatch.g-.46)*.51;
        track*=1.-.26*(1.-smoothstep(.011,.042,abs(lane-.15)))*thatch.b;
        float split=abs(sand.b+wet*.42+dust*.28-.47);
        float crack=(1.-smoothstep(.005,.03+fwidth(split),split))*smoothstep(.33,.69,thatch.b);
        track*=1.-.47*crack-.14*thatch.b*max(0.,rut);
        meadow=mix(meadow,track,bed);
        float shore=1.-smoothstep(5.24,6.20,vLand.y+dust*.96+wet*.47+grit*.36);
        meadow=mix(meadow,vec3(.258,.217,.187)*(.83+grit*.68+dust+gravel*1.47+thatch.g-.44),shore);
        #ifdef PARANA
          meadow=mix(meadow,vec3(.41,.295,.149)*(.83+grit*.68+dust+gravel*1.47+thatch.g-.44),shore*.9);
        #endif
        meadow*=.49+.51*smoothstep(-.43,.0,elevation);
        vec3 frost=vec3(.78,.884,.96)*(.97+dust*.4+wet*.35);
        vec4 scars=hasMarks>.5?texture2D(groundScars,valley/${size.toFixed(1)}):vec4(0.);
        float tread=scars.r*(1.-rock);
        float basin=clamp(.16+.76*max(bed*rut,tread)+.55*scars.b+.25*shore,0.,1.);
        float puddle=soaked*smoothstep(.38,.91,basin-wet*.78-dust*.57);
        // Charcos en los bajos del campo: crecen desde el centro y tienen orilla de barro.
        // Se lee el relieve desenfocado para que la orilla sea redondeada, no una mancha recortada.
        float hollow=(texture2D(biomeMap,valley*.031,3.6).r-.5)*2.+dust*.1-hills*9.-rock*2.;
        float level=.5-.36*flooded;
        float pool=step(.01,flooded)*smoothstep(level,level+.06,hollow);
        float mud=step(.01,flooded)*smoothstep(level-.13,level,hollow);
        meadow*=1.-.42*mud*(1.-pool);
        meadow=mix(meadow,vec3(.045,.05,.047),.9*pool);
        puddle=max(puddle,pool);
        meadow=mix(meadow,vec3(.105,.071,.041)*(.83+gravel+grit*.39),tread*.86);
        meadow*=1.-soaked*(.12+.16*bed)-.31*puddle;
        cliff*=1.-.17*soaked;
        diffuseColor.rgb=max(vec3(.007),mix(mix(meadow,cliff,rock),frost,snow));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.025,.019)*(.9+grit),scars.g);
        diffuseColor.rgb*=1.-.68*scars.b;
        // Granos de hielo sueltos sobre el pasto y el barro.
        float grain=texture2D(meadowMap,valley*.83).r*.6+texture2D(meadowMap,valley.yx*.47).g*.4;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.78,.83),iced*(1.-pool)*(.1+.75*smoothstep(.44,.6,grain)));
        diffuseColor.rgb+=vec3(.124,.082,.042)*scars.a*(.8+gravel);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 dv=mix(fine.ba-.5,strata.ba-.5,rock);
        dv+=(1.-rock)*(.77-.55*bed)*vec2(blades,gravel);
        vec3 dp=vec3(dv.x,0.,dv.y)*(.68+.58*rock-.62*snow);
        // Relieve del borde y del fondo sin modificar el tránsito ni la puntería.
        float relief=scars.a*.18-scars.b*.39-tread*.045;
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 r1=cross(dy,normal),r2=cross(normal,dx);
        vec3 bevel=(r1*dFdx(relief)+r2*dFdy(relief))/max(.000001,abs(dot(dx,r1)));
        normal=normalize(normal+mat3(viewMatrix)*dp*(1.-.72*puddle)-bevel);
      `)
      .replace('#include <opaque_fragment>',`
        float glint=1.-max(0.,dot(normalize(vViewPosition),normal));
        outgoingLight+=puddle*(.15+glint*glint)*vec3(.22,.29,.34)*min(1.,outgoingLight.g*7.);
        #ifdef USE_FOG
          // El agua quieta devuelve el color del cielo de ese momento.
          outgoingLight=mix(outgoingLight,fogColor*vec3(.78,.94,1.1)*(.2+.62*glint),pool*.78);
        #endif
        #include <opaque_fragment>
      `)
  }
  return mat
}
