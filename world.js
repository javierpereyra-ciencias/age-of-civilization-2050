export const river=z=>60+3*Math.sin(z*.105)+1.3*Math.sin(z*.22)
export const bridge=z=>[25,60,95].some(p=>Math.abs(p-z)<=3)
const peaks=[[7,6,14],[22,1,12],[41,7,10],[5,37,9],[6,85,9],[30,117,13],[9,111,15],[48,110,7],[77,4,11],[105,2,13],[118,14,9],[115,56,14],[105,62,8],[81,58,7],[113,109,13],[89,119,10],[41,36,5],[39,85,6]]
export function mountain(x,z){
 let h=0
 for(const [a,b,r] of peaks) h=Math.max(h,r-Math.hypot(x-a,z-b))
 return h*(.93+.12*Math.sin(x*1.3+z)+.13*Math.sin(.9*z-x*.55))
}
export const height=(x,z)=>Math.abs(x-river(z))<5 ? Math.max(-1.5,Math.abs(x-river(z))-5) : mountain(x,z)
export const blocked=(x,z)=>x<0||z<0||x>120||z>120||(!bridge(z)&&Math.abs(x-river(z))<4.6)||mountain(x,z)>.4
