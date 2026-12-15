// The original photograph contains an older handset. Extend the surrounding
// materials just under the projected mesh, before applying the foreground hand.
// Work in plate coordinates once, so preview, crop and PNG use the same edges.
const plates=new WeakMap()
export function backlight(photo,scene,makeCanvas){
 if(plates.has(photo))return plates.get(photo)
 const w=photo.width,h=photo.height,k=w/850
 const plate=makeCanvas(w,h),g=plate.getContext('2d',{willReadFrequently:true})
 g.drawImage(photo,0,0)
 const image=g.getImageData(0,0,w,h),d=image.data
 // Keep skin and the wall warm. Neutralize the green spill in the dark coat
 // and in its defocused transition to daylight without sharpening that edge.
 for(let y=0;y<h;y++)for(let x=1840,i=4*(y*w+x);x<w;x++,i+=4){
  const r=d[i],v=d[i+1],b=d[i+2]
  if(v>=210||r-v>=13)continue
  const t=Math.min(1,(x-1840)/90,(210-v)/64,(13+v-r)/9)
  const gray=.32*r+.48*v+.20*b
  d[i]+=t*(gray-r);d[i+1]+=t*(gray-v);d[i+2]+=t*(gray-b)
 }
 // Rightmost mesh intersection per scanline. Remap only the narrow fringe,
 // sampling the wall and fingertips on their respective sides of the phone.
 const edge=new Float32Array(h)
 scene.contour.forEach(([ax,ay],i,ring)=>{
  const [bx,by]=ring[(i+1)%ring.length]
  for(let y=Math.ceil(k*Math.min(ay,by));y<k*Math.max(ay,by);y++)
   edge[y]=Math.max(edge[y],ax*k+(bx-ax)*(y-ay*k)/(by-ay))
 })
 for(let y=286;y<1355;y++){
  const right=Math.round(edge[y])
  if(!right)continue
  for(let j=-5;j<13;j++){
   const x=right+j,i=4*(y*w+x)
   const shift=Math.round(Math.min(1,(13-j)/12)*Math.max(1,Math.min(10,(860-y)*.16)))
   const up=Math.round(shift*Math.max(0,Math.min(1,(440-y)/135)))
   const s=i+4*(shift-w*up)
   for(let c=0;c<3;c++)d[i+c]=d[s+c]
  }
 }
 g.putImageData(image,0,0)
 plates.set(photo,plate)
 return plate
}
