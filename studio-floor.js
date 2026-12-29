import {studioAngle} from './lighting.mjs'
// The same composited phone drives the floor in preview and export.
// Sample a small alpha silhouette so rotation and pan move the contact point.
export const isStudio=id=>id==='pearl'||id==='graphite'
const buffers=new WeakMap()
function buffer(ctx){
 if(!buffers.has(ctx)){
  const make=()=>Object.assign(document.createElement('canvas'),{width:320,height:320})
  buffers.set(ctx,[make().getContext('2d',{willReadFrequently:true}),make().getContext('2d')])
 }
 return buffers.get(ctx)
}
function footprint(ctx,phone,view,aspect){
 let x=.5,y=.81,span=.33,contact=false,slope=0,bodyHeight=0
 const [g,mirror]=buffer(ctx)
 const n=g.canvas.width
 if(phone?.width){
  g.clearRect(0,0,n,n)
  if(view){
   const side=n*Math.min(1,aspect),size=side*view.scale
   g.drawImage(phone,(n-size/aspect)/2+view.x*side/aspect,(n-size)/2+view.y*side,size/aspect,size)
  }else g.drawImage(phone,0,0,n,n)
  const data=g.getImageData(0,0,n,n).data
  // Fit a tangent to the central portion of the base. Keeping the highest
  // supporting line below the silhouette also handles a phone on one corner.
  const base=[]
  let top=n,bottom=0
  for(let col=0;col<n;col++){
   let row=n-1
   while(row>=0&&data[(row*n+col)*4+3]<100)row--
   if(row<0)continue
   bottom=Math.max(bottom,row+1)
   base.push([col+.5,row+1])
   let first=0
   while(first<top&&data[(first*n+col)*4+3]<100)first++
   top=first
  }
  if(base.length&&bottom<n){
   contact=true
   bodyHeight=(bottom-top)/n
   const a=base[Math.floor(base.length*.26)],b=base[Math.floor(base.length*.74)]
   const gradient=(b[1]-a[1])/Math.max(1,b[0]-a[0])
   slope=Math.max(-.42*aspect,Math.min(.42*aspect,gradient))
   let intercept=-Infinity
   for(const [u,v] of base)intercept=Math.max(intercept,v-u*slope)
   const touching=base.filter(([u,v])=>v-u*slope>intercept-2)
   const left=touching[0][0],right=touching.at(-1)[0]
   x=(left+right)/(2*n);y=(intercept-.4)/n+slope*x
   span=Math.max(.035/aspect,(right-left+1)/n)
  }
 }
 if(contact){
  mirror.clearRect(0,0,n,n)
  mirror.save();mirror.transform(1,2*slope,0,-1,0,2*(y-slope*x)*n)
  mirror.drawImage(g.canvas,0,0);mirror.restore()
  mirror.globalCompositeOperation='destination-in'
  const fade=mirror.createLinearGradient(x*n,y*n,(x-slope*.27)*n,(y+.27)*n)
  fade.addColorStop(0,'#0007');fade.addColorStop(1,'#0000')
  mirror.fillStyle=fade;mirror.fillRect(0,0,n,n)
  mirror.globalCompositeOperation='source-over'
  // Short, weighted taps also work in browsers without Canvas filter.
  g.clearRect(0,0,n,n)
  g.globalAlpha=1/25
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
   g.drawImage(mirror.canvas,i*.003*n/aspect,j*.005*n)
  g.globalAlpha=1
 }
 return {x,y,span,slope,contact,bodyHeight,reflection:g.canvas}
}

export function floor(ctx,id,time,phone,view,orbit=[0,0],lightAngle=studioAngle){
 const dark=id==='graphite',w=ctx.canvas.width,h=ctx.canvas.height
 const aspect=view?.aspect||w/h
 // The light moves even when the device is still. Only resample the
 // silhouette when the editor presents another frame or changes the view.
 const state=buffer(ctx)
 if(!view||state.view!==view||view.dirty){
  state.shape=footprint(ctx,phone,view,aspect)
  state.view=view
  if(view)view.dirty=false
 }
 const {x,y,span,slope,contact,bodyHeight,reflection}=state.shape
 ctx.save()
 ctx.scale(w,h)
 const phase=Math.sin(time*Math.PI/6)
 const yaw=orbit[0]*Math.PI/180
 const horizon=Math.max(-.25,Math.min(.86,y-.105+orbit[1]/68))
 const wall=ctx.createLinearGradient(0,0,.24,1)
 wall.addColorStop(0,dark?'#111216':'#aaaeb6')
 wall.addColorStop(1,dark?'#474950':'#edece9')
 ctx.fillStyle=wall;ctx.fillRect(0,0,1,1)
 function glow(cx,cy,rx,ry,color){
  ctx.save();ctx.translate(cx,cy);ctx.scale(rx,ry)
  const grad=ctx.createRadialGradient(0,0,0,0,0,1)
  grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 glow(.62+.19*phase+.4*Math.sin(yaw+.37),.39,.69,.84,dark?'#b8c2df46':'#fffdf9a8')
 const ground=ctx.createLinearGradient(.5,horizon-.07,.508,horizon+.3)
 const tint=dark?'#777b85':'#ffffff'
 ground.addColorStop(0,tint+'00');ground.addColorStop(.15,tint+'18')
 ground.addColorStop(.22,tint+'aa');ground.addColorStop(.45,dark?'#414349':'#dededf')
 ground.addColorStop(1,dark?'#242529':'#bebfc3')
 ctx.fillStyle=ground;ctx.fillRect(0,0,1,1)
 glow(.6+.12*phase+.42*Math.sin(yaw+.73),horizon,.72,.084,dark?'#b6bdd334':'#ffffff94')
 if(contact){
  ctx.drawImage(reflection,0,0,1,1)
  // The key is measured clockwise from twelve o'clock. Project the
  // penumbra away from it and soften it with distance along the floor.
  const angle=lightAngle*Math.PI/180-yaw
  const dx=-Math.sin(angle)*bodyHeight*.64/aspect
  const dy=Math.cos(angle)*bodyHeight*(.105-orbit[1]*.002)
  for(let i=14;i>=1;i--){
   const t=i/15
   glow(x+t*dx,y+t*dy,span*.66+(.045+.12*t)/aspect,.014+.064*t,
    '#090910'+Math.round(25*(1-t)).toString(16).padStart(2,'0'))
  }
  ctx.transform(1,slope,0,1,0,-slope*x)
  glow(x,y,span*.87+.065/aspect,.024,'#09091066')
  glow(x,y,span*.68+.018/aspect,.008,'#06060bd0')
 }
 ctx.restore()
}
