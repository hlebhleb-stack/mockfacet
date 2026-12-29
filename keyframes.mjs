export const curves={
 'Easy ease':t=>t*t*(3-2*t),
 Linear:t=>t,
 'Ease in':t=>t*t,
 'Ease out':t=>t*(2-t),
 Hold:()=>0
}
export const emptyTrack={duration:4,keys:[]}
export const maxKeys=32
export const validOrbit=o=>o===undefined||Array.isArray(o)&&o.length===2&&o.every(Number.isFinite)&&o[1]>=-65&&o[1]<=12
export function validTrack(track,finishes){
 const range=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi
 return Number.isInteger(track?.duration)&&track.duration>=1&&track.duration<=60&&
  (track.cursor===undefined||(Number.isFinite(track.cursor)&&track.cursor>=0&&track.cursor<=1))&&
  Array.isArray(track.keys)&&track.keys.length<=maxKeys&&track.keys.every((k,i,all)=>
   Number.isFinite(k?.t)&&k.t>=0&&k.t<=1&&(!i||all[i-1].t<k.t)&&Object.hasOwn(curves,k.ease)&&
   [-1,0,1].includes(k.spin)&&Array.isArray(k.rotation)&&k.rotation.length===3&&
   validOrbit(k.orbit)&&k.rotation.every(Number.isFinite)&&[k.scale,k.x,k.y,k.angle].every(Number.isFinite)&&
   (k.finish===undefined||(typeof k.finish==='string'&&finishes&&Object.hasOwn(finishes,k.finish)))&&
   (k.bright===undefined||range(k.bright,55,125)&&range(k.glass,0,100)&&range(k.pos,0,100))&&
   k.scale>=.25&&k.scale<=16&&Math.abs(k.x)<=100&&Math.abs(k.y)<=100&&k.angle>=0&&k.angle<=360)
}
// Normalized time keeps the same choreography when a clip changes duration.
export function samplePose(keys,time){
 const end=keys.findIndex(k=>k.t>=time)
 if(end<0)return keys.at(-1)
 const b=keys[end]
 if(!end||time===b.t)return b
 const a=keys[end-1],u=curves[a.ease]((time-a.t)/(b.t-a.t))
 const mix=(x,y)=>x+(y-x)*u
 const angle=(x,y,spin=0)=>x+((y-x)-360*Math.round((y-x)/360)+360*spin)*u
 const screen={}
 if(a.orbit||b.orbit)screen.orbit=[0,1].map(i=>mix(a.orbit?.[i]??0,b.orbit?.[i]??0))
 if(a.finish)screen.finish=a.finish
 if(a.bright!==undefined&&b.bright!==undefined){
  for(const name of ['bright','glass','pos'])screen[name]=mix(a[name],b[name])
 }
 return {...screen,rotation:a.rotation.map((r,i)=>angle(r,b.rotation[i],i===0?a.spin:0)),
  angle:(angle(a.angle,b.angle)%360+360)%360,
  scale:mix(a.scale,b.scale),x:mix(a.x,b.x),y:mix(a.y,b.y)}
}
