// Match the optical softness of the photographed palm where it crosses
// the two edges of the display. Only diffuse display coverage, never text.
export function softenPalmJunctions(alpha,n,k,x0,y0){
 const scale=k*850/1670
 if(scale<.8)return
 const radius=7*scale,step=Math.max(1,Math.round(.7*scale))
 for(const [x,y] of [[448,621],[503,703]]){
  const cx=x*scale-x0*k,cy=y*scale-y0*k
  const left=Math.floor(cx-radius)-step,top=Math.floor(cy-radius)-step
  const size=Math.ceil(radius)*2+2*step+1
  const patch=new Uint8Array(size*size)
  for(let j=0;j<size;j++){
   const start=(top+j)*n+left
   patch.set(alpha.subarray(start,start+size),j*size)
  }
  for(let j=step;j<size-step;j++)for(let i=step;i<size-step;i++){
   const t=Math.max(0,1-((left+i+.5-cx)**2+(top+j+.5-cy)**2)/radius**2)
   if(!t)continue
   const p=j*size+i,v=step*size
   const row=a=>patch[a-step]+2*patch[a]+patch[a+step]
   const soft=(row(p-v)+2*row(p)+row(p+v))/16
   alpha[(top+j)*n+left+i]=patch[p]+(soft-patch[p])*t*t
  }
 }
}

// The thumb and thenar pad sit just above the glass. Estimate their diffuse
// fill from the nearby part of the display, not from the black frame or UI.
export function screenBounce(g,tex,exposure,makeCanvas,k,left,top){
 const sample=makeCanvas(6,12).getContext('2d',{willReadFrequently:true})
 sample.imageSmoothingQuality='high'
 sample.drawImage(tex,0,0,6,12)
 const pixels=sample.getImageData(0,0,6,12).data
 function incident(row){
  const rgb=[0,0,0]
  let sum=0
  for(let y=0;y<12;y++)for(let x=0;x<6;x++){
   const weight=1/(1+x*x+(y-row)**2)**2
   for(let c=0;c<3;c++)rgb[c]+=weight*(pixels[4*(6*y+x)+c]/255)**2
   sum+=weight
  }
  // Diffusion in skin reduces the saturation of the reflected colour.
  const neutral=(rgb[0]+rgb[1]+rgb[2])/3
  return rgb.map(v=>(v*.55+neutral*.45)*exposure**2/sum)
 }
 const thumb=incident(5),palm=incident(10)
 // Coordinate system of the original 1670px plate. Stay within the visible
 // canvas when cropping to a square or portrait export.
 const scale=k*850/1670
 const x0=Math.max(0,Math.floor(332*scale-left*k)),x1=Math.min(g.canvas.width,Math.ceil(510*scale-left*k))
 const y0=Math.max(0,Math.floor(413*scale-top*k)),y1=Math.min(g.canvas.height,Math.ceil(793*scale-top*k))
 if(x1<=x0||y1<=y0)return
 const patch=g.getImageData(x0,y0,x1-x0,y1-y0),d=patch.data
 const albedo=[1,.72,.59]
 for(let j=0,i=0;j<patch.height;j++){
  const y=(j+y0+top*k+.5)/scale
  const tip=420-.005*(y-495)**2
  const base=467+.55*(y-650)
  for(let u=0;u<patch.width;u++,i+=4){
   const x=(u+x0+left*k+.5)/scale
   const skin=Math.max(0,Math.min(1,(d[i]-d[i+2]-3)/16))
   if(!skin)continue
   const a=Math.exp(-(((x-tip)/29)**2+((y-482)/39)**2))
   const b=Math.exp(-(((x-base)/38)**2+((y-675)/58)**2))
   for(let c=0;c<3;c++){
    const fill=skin*albedo[c]*(a*thumb[c]*.38+b*palm[c]*.18)
    d[i+c]*=Math.sqrt(1+fill*3.6)
   }
  }
 }
 g.putImageData(patch,x0,y0)
}

// Fixed noise avoids shimmer as the display changes. Three independent bytes
// give a softly peaked distribution. Apply the same offset to R, G and B.
export function filmGrain(d,scale,display,plate){
 // The wall fades from near-black at the window to black at lower right.
 // Use scene coordinates so changing the export crop doesn't shift the light.
 const dx=plate?4/(850*scale):0
 const dy=plate?5/(plate.height*scale):0
 const start=plate?9-4*plate.left/850-5*plate.top/plate.height:0
 let level=start,row=0
 let seed=display?0x71d2c54a:0x148fc043
 const strength=Math.min(1,.45+scale*.11)
 for(let i=0;i<d.length;i+=4){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
  if(!d[i+3])continue
  const luminance=(d[i]+2*d[i+1]+d[i+2])*.25
  const gain=Math.min(1,luminance/33)
  const grain=((seed&255)+(seed>>>8&255)+(seed>>>16&255)-382.5)/128
  const amount=display?.[i/4] ? .5 : .48+1.52*gain
  let delta=grain*strength*amount
  if(plate){
   // Fade the lift out of the lit areas and dither before rounding to 8 bits.
   if(i===row){
    level=start-dy*(i/(4*plate.width))
    row+=4*plate.width
   }
   const shadow=Math.max(0,1-luminance/21)
   delta+=level*shadow*shadow
   level-=dx
  }
  d[i]+=delta;d[i+1]+=delta;d[i+2]+=delta
 }
}

export function finishPlate(g,k,left,top,plateHeight){
 const {width,height}=g.canvas
 const frame=g.getImageData(0,0,width,height),d=frame.data
 filmGrain(d,k,null,{left,top,width,height:plateHeight})
 g.putImageData(frame,0,0)
}
