// The original photograph contains an older handset. Extend the surrounding
// materials just under the projected mesh, before applying the foreground hand.
// Work in plate coordinates once, so preview, crop and PNG use the same edges.
const plates=new WeakMap()
function smooth(t){
 t=Math.max(0,Math.min(1,t))
 return t*t*(3-2*t)
}
// Follow the photographed wrist's low-frequency contour, keeping the
// original edge texture and focus instead of blurring skin into the wall.
function fitGrip(d,w){
 const border=[]
 for(let y=1400;y<1850;y++){
  let x=830
  while(x<1100&&d[4*(y*w+x)+1]>120)x++
  const i=4*(y*w+x)+1
  border[y]=x-1+(d[i-4]-120)/(d[i-4]-d[i])
 }
 function shiftRow(y,center,radius,offset){
  const row=4*y*w
  const dir=offset>0?1:-1
  for(let n=-radius;n<=radius;n++){
   const x=Math.round(center)+dir*n
   const src=x+offset*smooth(1-Math.abs(x-center)/radius)
   const a=Math.floor(src),t=src-a
   const i=row+4*x,j=row+4*a
   for(let c=0;c<3;c++)d[i+c]=d[j+c]+t*(d[j+c+4]-d[j+c])
  }
 }
 for(let y=1480;y<1770;y++){
  let sum=0,weight=0
  for(let v=-72;v<=72;v++){
   const a=(1-(v/72)**2)**2
   sum+=a*border[y+v];weight+=a
  }
  const target=sum/weight
  shiftRow(y,target,34,(border[y]-target)*smooth((y-1480)/55)*smooth((1770-y)/55))
 }
 // Match the heel to the foreground curve at the lower rail. The shift
 // dies out along the palm, well before reaching the cuff or the wrist.
 for(let y=1215;y<1640;y++){
  const amount=(23*smooth((y-1215)/82)+6*smooth((y-1297)/50))*smooth((1640-y)/145)
  shiftRow(y,Math.min(1178+(y-1290)*1.65,1347+(y-1488)*.8),135,amount)
 }
 // The source hand has a stair-stepped edge. Continue the same tangent
 // as the foreground mask across the two exposed sections of the palm.
 function blendEdge(x,y,distance,stride,weight){
  const i=4*(y*w+x)
  const t=smooth(.5+distance/5)
  const whole=Math.floor(distance),f=distance-whole
  const a=i-whole*stride
  for(let c=0;c<3;c++){
   const skin=(1-f)*d[a+c+stride*11]+f*d[a+c+stride*10]
   const shade=(1-f)*d[a+c-stride*11]+f*d[a+c-stride*12]
   d[i+c]+=weight*((1-t)*shade+t*skin-d[i+c])
  }
 }
 for(let x=1070;x<1190;x++){
  const u=x-1071
  const edge=1230+.385*u+.00162*u*u
  const weight=smooth((x-1070)/16)*smooth((1190-x)/15)
  for(let y=Math.floor(edge)-10;y<=edge+10;y++){
   const delta=y+.5-edge
   blendEdge(x,y,delta,4*w,weight*smooth((10-Math.abs(delta))/4))
  }
 }
 for(let y=1478;y<1538;y++){
  const edge=1347+.56*(y-1488)
  const weight=smooth((y-1478)/9)*smooth((1538-y)/23)
  for(let x=Math.floor(edge)-10;x<=edge+10;x++){
   const delta=edge-x-.5
   blendEdge(x,y,delta,-4,weight*smooth((10-Math.abs(delta))/4))
  }
 }
}
export function backlight(photo,scene,makeCanvas){
 if(plates.has(photo))return plates.get(photo)
 const w=photo.width,h=photo.height,k=w/850
 const plate=makeCanvas(w,h),g=plate.getContext('2d',{willReadFrequently:true})
 g.drawImage(photo,0,0)
 const image=g.getImageData(0,0,w,h),d=image.data
 fitGrip(d,w)
 // The replacement phone sits higher than the original. Continue the
 // supporting finger into the small patch of window below the port.
 for(let y=1400;y<1500;y++)for(let x=1525;x<1665;x++){
  const t=Math.max(0,Math.min(1,(x-1525)/27,(1665-x)/29,(1500-y)/27))
  const mix=t*t*(3-2*t),i=4*(y*w+x)
  const j=4*((1475+Math.round((y-1400)*.45))*w+x)
  for(let c=0;c<3;c++)d[i+c]+=mix*(d[j+c]*.78-d[i+c])
 }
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
 const edge=new Float32Array(h),bottom=new Float32Array(w)
 scene.contour.forEach(([ax,ay],i,ring)=>{
  const [bx,by]=ring[(i+1)%ring.length]
  for(let y=Math.ceil(k*Math.min(ay,by));y<k*Math.max(ay,by);y++)
   edge[y]=Math.max(edge[y],ax*k+(bx-ax)*(y-ay*k)/(by-ay))
  for(let x=Math.ceil(k*Math.min(ax,bx));x<k*Math.max(ax,bx);x++)
   bottom[x]=Math.max(bottom[x],ay*k+(by-ay)*(x-ax*k)/(bx-ax))
 })
 // Read the fingertip from the original rows, before displacing them.
 const tip=d.slice(4*w*950,4*w*1043)
 for(let y=286;y<1355;y++){
  const right=Math.round(edge[y])
  if(!right)continue
  // The old reflective rim extends several pixels into the finger at
  // the rounded corner. Continue clean skin under the antialiased edge.
  // Sample along the diagonal fingertip rather than across its silhouette.
  const finger=smooth((y-964)/24)*smooth((1042-y)/20)
  const inset=7*smooth((y-805)/40)*smooth((1355-y)/33)
  for(let j=-8;j<36;j++){
   const x=right+j,i=4*(y*w+x)
   const shift=Math.round(smooth(1-j/36)*(1+9*smooth((895-y)/80)))
   const up=Math.round(shift*Math.max(0,Math.min(1,(440-y)/135)))
   const offset=Math.max(shift,inset*smooth(1-j/22))
   const rise=finger*offset,dy=rise%1
   const source=finger?tip:d
   const s=i+4*(Math.floor(offset)-w*(finger?950+Math.floor(rise):up)),fraction=offset%1
   // Only the fingers receive the contact shadow. A rectangular clip
   // would put a visible horizontal line across the window at fingertip height.
   const skin=smooth((175-source[s+1])/120)
   const shade=1-.39*skin*smooth((y-815)/44)*smooth((1355-y)/50)*smooth(1-j/17)
   for(let c=0;c<3;c++){
    const p=s+c
    const color=source[p]+fraction*(source[p+4]-source[p])
    const above=source[p-4*w]+fraction*(source[p+4-4*w]-source[p-4*w])
    d[i+c]=(color+dy*(above-color))*shade
   }
  }
 }
 // Continue the supporting finger under the speaker edge. Work along
 // columns here because the lower rail is almost horizontal.
 for(let x=1620;x<1806;x++){
  const amount=8*smooth((x-1620)/32)*smooth((1806-x)/32)
  for(let y=Math.floor(bottom[x])-5;y<bottom[x]+26;y++){
   const distance=y-bottom[x]
   const offset=amount*smooth(1-distance/26)
   const i=4*(y*w+x),src=i+4*w*Math.floor(offset),t=offset%1
   const shade=1-.18*(amount/8)*smooth(1-distance/12)
   for(let c=0;c<3;c++)d[i+c]=(d[src+c]+t*(d[src+c+4*w]-d[src+c]))*shade
  }
 }
 g.putImageData(image,0,0)
 plates.set(photo,plate)
 return plate
}
