// One seamless loop for swatches, the stage, PNG snapshots and encoded frames.
export const loopSeconds=12
const tau=2*Math.PI
let grain
function noise(){
 if(grain)return grain
 grain=document.createElement('canvas')
 grain.width=grain.height=128
 const ctx=grain.getContext('2d'),image=ctx.createImageData(128,128)
 let seed=21
 for(let i=0;i<image.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  image.data.fill(seed>>>24,i,i+3)
  image.data[i+3]=4
 }
 ctx.putImageData(image,0,0)
 return grain
}

// Continuous slopes across the bright and dark sides of each softbox.
// Precompute the stops so only their transforms change while animating.
function curve(peak,spread,amount){
 return Array.from({length:49},(_,i)=>{
  const r=i/48
  const k=Math.max(0,1-((r-peak)/spread)**2)
  return [r,'rgba(255,255,255,'+amount*k*k*k+')']
 })
}
const pool=curve(0,1,.15),silk=curve(.72,.28,.17),bounce=curve(.46,.53,.085)
export function paintBackdrop(ctx,light,seconds){
 const {width,height}=ctx.canvas
 const t=seconds*tau/loopSeconds
 const sway=Math.sin(t),drift=Math.cos(t)
 ctx.save()
 ctx.scale(width,height)
 const tone=(dark,pale)=>{
  const v=dark+(pale-dark)*light
  return 'rgb('+v+','+v+','+(v+1+v*.008)+')'
 }
 const base=ctx.createLinearGradient(0,0,.78+.17*sway,1)
 base.addColorStop(0,tone(29,251))
 base.addColorStop(.42+.16*drift,tone(8,216))
 base.addColorStop(1,tone(1,172))
 ctx.fillStyle=base
 ctx.fillRect(0,0,1,1)
 function arc(x,y,angle,w,h,stops,opacity){
  if(opacity<=0)return
  ctx.save()
  ctx.globalAlpha=opacity
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(w,h)
  const glow=ctx.createRadialGradient(0,0,0,0,0,1)
  for(const [at,color] of stops)glow.addColorStop(at,color)
  ctx.fillStyle=glow
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
 }
 // Dark uses a broad travelling glow. Only the pale material has a silk crest.
 arc(.56+.42*sway,.34+.32*drift,-.68+.26*sway,1.08,.56,pool,1-light)
 arc(.21+.32*sway,-.04+.13*drift,-.62+.14*sway,1.42,.84,silk,light)
 arc(.84+.19*drift,.98+.21*sway,-.63-.15*drift,1.14,.64,bounce,1)
 ctx.restore()
 if(width<100)return
 ctx.save()
 ctx.fillStyle=ctx.createPattern(noise(),'repeat')
 ctx.fillRect(0,0,width,height)
 ctx.restore()
}
