// El fragmento de la URL también funciona en el HTML autónomo abierto desde disco.
export const cordillera=globalThis.location?.hash==='#cordillera'
export const delta=globalThis.location?.hash==='#delta'
export const pampa=globalThis.location?.hash==='#pampa'
export const mapName=pampa?'pampa':delta?'delta':cordillera?'cordillera':'valle'
export const size=pampa?180:cordillera||delta?160:120
export const crossings=pampa?[18,54,90,126,162]:cordillera||delta?[24,80,136]:[25,60,95]
export const bases=pampa?
 [{x:31,z:90},{x:147,z:38,post:{x:146,z:56}},{x:147,z:142,post:{x:146,z:124}}]:
 cordillera||delta?
 [{x:29,z:80},{x:128,z:33,post:{x:127,z:51}},{x:128,z:127,post:{x:127,z:109}}]:
 [{x:28,z:60},{x:94,z:28,post:{x:94,z:46.5}},{x:94,z:92,post:{x:108,z:76}}]
export const river=z=>size/2+3*Math.sin(z*.105)+1.3*Math.sin(z*.22)
export const bridge=z=>crossings.some(p=>Math.abs(p-z)<=3)
// En cada orilla hay metal y cristal fuera del eje de paso de los convoyes.
// La paridad de z determina el mineral en la simulación.
export const pampaDeposits=pampa?[
 ...crossings.flatMap(z=>[-1,1].flatMap(side=>[
   [Math.round(river(z))+side*15,z-6],[Math.round(river(z))+side*15,z+7]
 ])),
 [25,42],[37,51],[25,138],[37,129],[148,84],[148,97],[166,24],[166,155]
]:[]
// Distancia con signo a la orilla más próxima. El cero coincide con la
// línea de flotación y los valores positivos son tierra firme o isla.
export const halfWidth=z=>delta?17+5*Math.sin((z-24)*Math.PI/56)**2:4.6
export function shore(x,z){
 const bank=Math.abs(x-river(z))-halfWidth(z)
 if(!delta||bank>0)return bank
 const island=9-Math.hypot(x-80,(Math.abs(z-80)-28)*9/14)
 return Math.max(bank,island)
}
export const water=(x,z)=>shore(x,z)<0
// Fuente espacial del cauce. Sobre el agua queda centrada aunque el eje
// del río pase por una isla. En tierra se busca la costa más próxima.
export function waterSound(x,z){
 z=Math.max(0,Math.min(size,z))
 if(water(x,z))return {x,z,calm:delta}
 let best=Infinity,bx=x,bz=z
 const inset=.001
 function section(v){
  if(v<0||v>size)return
  const center=river(v),width=halfWidth(v)-inset
  let u=Math.max(center-width,Math.min(center+width,x))
  if(delta){
   // Semiancho de la sección de la isla elíptica que usa shore().
   const dz=(Math.abs(v-80)-28)/14
   if(Math.abs(dz)<=1){
    const radius=9*Math.sqrt(1-dz*dz)+inset
    if(Math.abs(u-80)<radius)u=80+(u<80?-radius:radius)
   }
  }
  const d=(x-u)**2+(z-v)**2
  if(d<best){best=d;bx=u;bz=v}
 }
 section(z)
 // Descartar los cortes cuyo desplazamiento longitudinal ya supera
 // la mejor distancia. Refinar para que el paneo no avance a saltos.
 for(let d=1;d<=size&&d*d<best;d++){section(z-d);section(z+d)}
 for(let step=.5;step>.001;step*=.5){
  const mid=bz
  section(mid-step);section(mid+step)
 }
 return {x:bx,z:bz,calm:delta}
}
// Lomas bajas entre vados. Los corredores centrales y los flancos quedan abiertos.
const peaks=pampa?[
 [6,6,13],[34,3,10],[63,4,9],[119,4,9],[153,3,10],[176,6,13],
 [6,174,13],[34,177,10],[63,176,9],[119,176,9],[153,177,10],[176,174,13],
 [3,54,9],[4,126,9],[177,63,9],[177,117,9],
 [56,36,8],[63,33,5],[58,72,6],[53,70,5],
 [58,108,6],[53,110,5],[56,144,8],[63,147,5],
 [120,36,7],[115,39,5],[126,72,8],[119,69,5],
 [126,108,8],[119,111,5],[120,144,7],[115,141,5]
]:delta?[[3,15,8],[3,121,7],[155,8,7],[155,93,6],[156,154,8]]:cordillera?[
 [54,50,14],[45,49,9],[60,55,8],[108,55,12],[103,49,8],
 [54,110,14],[45,111,9],[60,105,8],[108,105,12],[103,111,8],
 [7,8,16],[38,2,13],[62,3,11],[110,2,14],[154,5,19],[158,53,14],
 [6,151,17],[38,158,13],[62,157,11],[110,158,14],[154,155,19],[158,107,14],
 [3,43,13],[3,117,13],[152,80,15]
]:[[7,6,14],[22,1,12],[41,7,10],[5,37,9],[6,85,9],[30,117,13],[9,111,15],[48,110,7],[77,4,11],[105,2,13],[118,14,9],[115,56,14],[105,62,8],[81,58,7],[113,109,13],[89,119,10],[41,36,5],[39,85,6]]
export function mountain(x,z){
 let h=0
 for(const [a,b,r] of peaks) h=Math.max(h,r-Math.hypot(x-a,z-b))
 return h*(.93+.12*Math.sin(x*1.3+z)+.13*Math.sin(.9*z-x*.55))
}
export function height(x,z){
 if(delta){
  const d=shore(x,z)
  if(d<.45)return Math.max(-1.5,d-.43)
 }
 else if(Math.abs(x-river(z))<5)return Math.max(-1.5,Math.abs(x-river(z))-5)
 return mountain(x,z)
}
export const blocked=(x,z)=>x<0||z<0||x>size||z>size||(!bridge(z)&&water(x,z))||mountain(x,z)>.4
