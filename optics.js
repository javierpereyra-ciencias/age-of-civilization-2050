import * as T from 'three'

// Radiancia equirectangular de un valle. Se filtra una sola vez con PMREM.
export function environment(renderer){
 const W=512,H=256,buffer=new Uint16Array(W*H*4)
 const {sin,cos,exp,pow,max}=Math
 for(let i=0,j=0;i<H;i++){
  const b=Math.PI*((i+.5)/H-.5),y=sin(b)
  for(let u=0;u<W;u++){
   const a=2*Math.PI*((u+.5)/W-.5),x=cos(b)*cos(a),z=cos(b)*sin(a)
   const cloud=pow(.5+.23*sin(11*a+5*b)+.16*sin(29*a-17*b)+.11*sin(67*a+37*b),3)
   const ridge=.09+.04*sin(8*a)+.035*sin(21*a)+.012*sin(45*a)+.005*sin(120*a)
   const glow=exp(-Math.abs(y)*3.4)
   const disc=pow(max(0,.65*x+.68*y-.34*z),240)
   const c=y>ridge?[.23+.94*glow+cloud+disc*10,.46+.74*glow+cloud+disc*8,.79+.43*glow+cloud+disc*5]:
    y>0?[.1+cloud*.26,.15+cloud*.25,.18+cloud*.2]:[.135,.151,.113]
   for(const n of c)buffer[j++]=T.DataUtils.toHalfFloat(n)
   buffer[j++]=15360
  }
 }
 const hdr=new T.DataTexture(buffer,W,H,T.RGBAFormat,T.HalfFloatType)
 hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true
 const pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromEquirectangular(hdr)
 hdr.dispose();pmrem.dispose()
 return env.texture
}

export const profiles=[
 {name:'Rendimiento',id:'rendimiento',pixels:950000,dpr:1,shadow:1024,interval:.24,msaa:0},
 {name:'Realista',id:'realista',pixels:1850000,dpr:1.25,shadow:2048,interval:.095,msaa:2},
 {name:'Cinematográfico',id:'cinematografico',pixels:3600000,dpr:1.6,shadow:3072,interval:.04,msaa:4}
]
const vertexShader=`
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const blurShader=`
 varying vec2 st;
 uniform sampler2D src;
 uniform vec2 delta;
 uniform float first;
 void main(){
  vec3 c=vec3(0.);
  for(int i=-2;i<=2;i++){
   vec3 t=texture2D(src,st+delta*float(i)).rgb;
   float h=max(t.r,max(t.g,t.b));
   t*=mix(1.,smoothstep(.86,2.6,h),first);
   c+=t*(i==0?.375:abs(i)==1?.25:.0625);
  }
  gl_FragColor=vec4(c,1.);
 }
`
// Pares opuestos para distinguir una concavidad de una pendiente.
const composite=`
 varying vec2 st;
 uniform sampler2D src,depthMap,bloom;
 uniform vec2 px;
 uniform float cine,focus;
 float linearZ(vec2 q){
  float d=texture2D(depthMap,q).r;
  return 72./(240.-d*239.7);
 }
 float horizon(vec2 v,float z,float r){
  float dz=z-linearZ(st+v);
  return clamp((dz-.018)/r,-1.,1.)*(1.-smoothstep(.45,1.75,abs(dz)));
 }
 void main(){
  vec3 c=texture2D(src,st).rgb;
  float z=linearZ(st);
  // Desenfoque suave de los planos lejanos sin perder detalle en el área de órdenes.
  float blur=cine*smoothstep(1.27,1.95,z/focus);
  if(blur>.01){
   vec2 r=px*(.5+1.6*blur);
   vec3 farColor=texture2D(src,st+r).rgb+texture2D(src,st-r).rgb+
      texture2D(src,st+vec2(r.x,-r.y)).rgb+texture2D(src,st+vec2(-r.x,r.y)).rgb;
   c=mix(c,farColor*.25,blur*.78);
  }
  float occlusion=0.;
  vec2 axis=vec2(.92388,.38268);
  float size=clamp(.31/((px.y*.708)*z),3.,17.);
  for(int i=0;i<6;i++){
   float u=mod(float(i),2.)*.67+.33;
   vec2 offset=axis*px*size*u;
   float r=max(.06,.31*u);
   occlusion+=max(0.,horizon(offset,z,r)+horizon(-offset,z,r));
   axis=mat2(.866025,.5,-.5,.866025)*axis;
  }
  c*=1.-min(.47,occlusion*.082);
  c+=texture2D(bloom,st).rgb*mix(.105,.22,cine);
  c*=1.-mix(.31,.56,cine)*dot(st-.5,st-.5);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,.92);
  #include <colorspace_fragment>
 }
`
export function optics(renderer){
 const gl=renderer.getContext()
 const canHDR=!!gl.getExtension('EXT_color_buffer_float')
 const maxSamples=canHDR?Math.max(0,...gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)):0
 let target,a,b
 const plane=new T.PlaneGeometry(2,2),camera=new T.Camera()
 const uniforms={src:{value:null},delta:{value:new T.Vector2()},first:{value:1},depthMap:{value:null},bloom:{value:null},px:{value:new T.Vector2()},cine:{value:0}}
 uniforms.focus={value:39}
 const quad=fragmentShader=>{
  const q=new T.Mesh(plane,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false}))
  q.frustumCulled=false
  return q
 }
 const blur=quad(blurShader),end=quad(composite)
 function setup(p){
  target?.dispose();a?.dispose();b?.dispose();target=null
  if(!p.msaa||!canHDR)return
  const w=renderer.domElement.width,h=renderer.domElement.height
  target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h),samples:Math.min(maxSamples,p.msaa)})
  const divisor=p.msaa===4?4:6
  a=new T.WebGLRenderTarget(Math.ceil(w/divisor),Math.ceil(h/divisor),{type:T.HalfFloatType,depthBuffer:false})
  b=a.clone()
  uniforms.px.value.set(1/w,1/h);uniforms.cine.value=Number(p.msaa===4)
  uniforms.depthMap.value=target.depthTexture
  uniforms.bloom.value=b.texture
 }
 function render(scene,cam,distance){
  uniforms.focus.value=distance
  if(!target){renderer.render(scene,cam);return}
  renderer.setRenderTarget(target);renderer.render(scene,cam)
  uniforms.src.value=target.texture
  uniforms.first.value=1;uniforms.delta.value.set(1/a.width,0)
  renderer.setRenderTarget(a);renderer.render(blur,camera)
  uniforms.src.value=a.texture
  uniforms.first.value=0;uniforms.delta.value.set(0,1/b.height)
  renderer.setRenderTarget(b);renderer.render(blur,camera)
  uniforms.src.value=target.texture
  renderer.setRenderTarget(null);renderer.render(end,camera)
 }
 return {setup,render,canHDR}
}
