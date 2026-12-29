import {floor,isStudio} from './studio-floor'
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

// Sample the broad light field on a small grid. Interpolate up to the output
// size before adding fine grain, so 4K exports have the same soft contours.
// WebKit can defer drawImage. Each destination needs its own source canvas
// so another swatch cannot overwrite it before the frame is composited.
const grids=new WeakMap()
function grid(ctx,size){
 if(!grids.has(ctx)){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d',{alpha:false})
  const image=g.createImageData(size,size)
  image.data.fill(255)
  grids.set(ctx,{canvas,g,image})
 }
 return grids.get(ctx)
}
function smooth(v){
 v=Math.min(1,Math.max(0,v))
 return v*v*(3-2*v)
}
function horizon(data,n,t){
 const {sin,cos}=Math
 // Two lifts per loop, with a slower wave that gives each lift a distinct shape.
 const rise=.086*sin(2*t)+.021*sin(t+.2)
 for(let i=0;i<n;i++){
  const x=(i+.5)/n
  // Light rises from below. Broad swells travel under finer vertical wisps.
  const crest=rise+.067*sin(tau*1.35*x-t+1.6)+.038*sin(tau*2.7*x+2*t-.5)
  const wisps=.014*sin(tau*5.5*x-3*t)+.007*cos(tau*8*x+t+1.5)
  for(let j=0;j<n;j++){
   const y=(j+.5)/n
   const z=y+4*y*(1-y)*(crest+wisps*y)
   const light=.14*z+.86*smooth(z*z*Math.sqrt(z))
   const k=4*(j*n+i)
   data[k]=data[k+1]=data[k+2]=5+229*light
  }
 }
}

// Neutral light levels across the reference, from top to bottom. The bend in
// the central rows keeps the diagonal soft and the lower-left glow broad.
const silver=[
 [232,231,228,210,195,190,186,185,185],
 [239,235,227,211,205,196,190,187,186],
 [248,243,231,215,210,203,195,189,187],
 [251,248,241,227,217,209,199,192,189],
 [253,252,249,238,229,219,206,198,193],
 [255,254,251,240,231,222,210,201,194],
 [255,254,250,242,236,227,214,206,196]
]
const columns=silver[0].map((_,x)=>silver.map(row=>row[x]))
const row=new Float32Array(columns.length)

// Catmull-Rom interpolation keeps the slope continuous at each control point.
function sample(values,u){
 const last=values.length-1,p=u*last,i=Math.min(last-1,Math.floor(p)),f=p-i
 const a=values[Math.max(0,i-1)],b=values[i],c=values[i+1],d=values[Math.min(last,i+2)]
 return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
}
function drift(data,n,t){
 const {sin,exp}=Math
 // Opposing horizontal and vertical motion sweeps the light past the phone.
 // The rational warp keeps both edges fixed without clipping at wide swings.
 const lift=exp(.67*sin(2*t-.8)+.31*sin(t+.7))
 for(let j=0;j<n;j++){
  const y=(j+.5)/n
  const v=y/(y+(1-y)*lift)
  for(let k=0;k<columns.length;k++)row[k]=sample(columns[k],v)
  const shift=exp(-.97*sin(2*t-1.8*y)-.42*sin(t+2.4*y))
  for(let i=0;i<n;i++){
   const x=(i+.5)/n
   const level=sample(row,x/(x+(1-x)*shift))
   const k=4*(j*n+i)
   data[k]=data[k+1]=data[k+2]=level
  }
 }
}

// Burnt orange, tangerine and apricot. Sample the palette once so each frame
// only needs to move the broad bands of light through it.
const warm=[
 [130,174,216,245,255,255,255,255,255],
 [47,60,78,101,130,157,184,211,237],
 [5,6,8,12,24,49,85,142,209]
]
const palette=new Uint8ClampedArray(1024*3)
for(let i=0;i<1024;i++){
 for(let c=0;c<3;c++)palette[3*i+c]=sample(warm[c],i/1023)
}

function ember(data,n,t){
 const {sin}=Math
 for(let i=0;i<n;i++){
  const x=(i+.5)/n
  const crest=.072*sin(tau*1.1*x-t+.9)+.04*sin(tau*2.15*x+2*t-.1)
  const ripple=.018*sin(tau*3.4*x-t-.5)
  // The bottom leads the crest. Delay the right edge so the light rolls
  // upward across the phone instead of lifting the entire field in sync.
  const phase=2*t-1.6*x
  for(let j=0;j<n;j++){
   const y=(j+.5)/n
   const lift=.085*sin(phase+4*(y-.66))
   const z=y+4*y*(1-y)*(.018+crest+ripple*y+lift)
   const light=.14*z+.86*smooth(z*z*Math.sqrt(z))
   const p=3*Math.round(1023*light)
   const k=4*(j*n+i)
   data[k]=palette[p]
   data[k+1]=palette[p+1]
   data[k+2]=palette[p+2]
  }
 }
}

const fields={horizon,drift,ember}
export function paintBackdrop(ctx,seconds,background,phone,view,orbit,lightAngle){
 if(isStudio(background))return floor(ctx,background,seconds,phone,view,orbit,lightAngle)
 const {width,height}=ctx.canvas
 const n=width<100?48:192
 const {canvas,g,image}=grid(ctx,n)
 const t=seconds*tau/loopSeconds
 fields[background](image.data,n,t)
 g.putImageData(image,0,0)
 ctx.drawImage(canvas,0,0,width,height)
 if(width<100)return
 ctx.save()
 ctx.fillStyle=ctx.createPattern(noise(),'repeat')
 ctx.fillRect(0,0,width,height)
 ctx.restore()
}
