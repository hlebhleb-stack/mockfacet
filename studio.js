import {daylight,gripMatte} from "./daylight"
import {screenBounce,filmGrain,finishPlate,softenPalmJunctions} from './noir'
import {orbit} from './orbit'
import {backlight} from './backlight'
import {windowGrip,windowPlate} from './window-grip'
const threaded=typeof document==='undefined'
const canvas=(w,h)=>threaded?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h})
const ctx=c=>c.getContext('2d',{willReadFrequently:true})
const imgs=new Map()
async function decode(url){
 if(!url.startsWith('data:')){
  const response=await fetch(url)
  if(!response.ok)throw Error('Missing mockup image')
  return createImageBitmap(await response.blob())
 }
 const [prefix,data]=url.split(',')
 const raw=atob(data),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return createImageBitmap(new Blob([bytes],{type:prefix.slice(5,prefix.indexOf(';'))}))
}
export function load(url){
 let image=imgs.get(url)
 if(image)imgs.delete(url)
 else image=threaded?decode(url):new Promise((resolve,reject)=>{let im=new Image();if(url.startsWith('https://mockfacet.com/'))im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=reject;im.src=url})
 imgs.set(url,image)
 image.catch(()=>{if(imgs.get(url)===image)imgs.delete(url)})
 if(imgs.size>6)imgs.delete(imgs.keys().next().value)
 return image
}
export function texture(input,pos,highRes=false){
 const w=input.width,h=input.height,r=1206/2622,sw=Math.min(w,h*r),sh=sw/r,p=pos/100
 const height=highRes?Math.max(1,Math.min(4096,Math.round(sh))):2622
 const c=canvas(Math.max(1,Math.round(height*r)),height),g=ctx(c)
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
 g.imageSmoothingQuality='high';g.drawImage(input,(w-sw)*p,(h-sh)*p,sw,sh,0,0,c.width,c.height)
 return c
}
// Inverse homography from the four projected display corners to normalized texture coordinates.
function inverse(points){
 const a=points.flatMap(([x,y],i)=>{
  let u=+(i===1||i===2),v=+(i>=2)
  return [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]
 })
 for(let j=0;j<8;j++){
  let p=j;for(let i=j+1;i<8;i++)if(Math.abs(a[i][j])>Math.abs(a[p][j]))p=i
  ;[a[j],a[p]]=[a[p],a[j]]
  let v=a[j][j];for(let k=j;k<=8;k++)a[j][k]/=v
  for(let i=0;i<8;i++)if(i!==j){let m=a[i][j];for(let k=j;k<=8;k++)a[i][k]-=m*a[j][k]}
 }
 return a.map(row=>row[8])
}
// Both the outer silhouette and the two display loops are projected from the same
// mesh as the Cycles render. Integrate spans at 16 vertical subpixels with exact
// fractional horizontal coverage. No color key and no stochastic edge pixels.
function coverageMap(rings,n,k,x0,y0){
 const rows=Array(n*16),alpha=new Uint8ClampedArray(n*n)
 function line(ax,ay,bx,by){
  if(ay===by)return
  const y1=Math.max(0,Math.ceil(Math.min(ay,by)*16-.5))
  const y2=Math.min(n*16,Math.ceil(Math.max(ay,by)*16-.5))
  const slope=(bx-ax)/(by-ay)
  for(let y=y1;y<y2;y++)(rows[y]??=[]).push(ax+((y+.5)/16-ay)*slope)
 }
 for(const ring of rings){
  const poly=ring.map(([x,y])=>[(x-x0)*k,(y-y0)*k]),N=poly.length
  const tangent=poly.map(([x,y],i)=>{
   const [ax,ay]=poly[(i+N-1)%N],[bx,by]=poly[(i+1)%N]
   const u=Math.hypot(x-ax,y-ay)||1,v=Math.hypot(bx-x,by-y)||1
   const c=((x-ax)*(bx-x)+(y-ay)*(by-y))/(u*v)
   return c>.91?[((x-ax)/u+(bx-x)/v)*.5,((y-ay)/u+(by-y)/v)*.5]:null
  })
  for(let i=0;i<N;i++){
   const j=(i+1)%N,[ax,ay]=poly[i],[bx,by]=poly[j],a=tangent[i],b=tangent[j],len=Math.hypot(bx-ax,by-ay)
   if(!a||!b||len>k*6||len<1){line(ax,ay,bx,by);continue}
   let x=ax,y=ay
   for(let l=1;l<=8;l++){
    const t=l/8,s=1-t,w=t*t*(3-2*t),u=t*s*s*len,v=t*t*s*len
    const px=ax+(bx-ax)*w+a[0]*u-b[0]*v,py=ay+(by-ay)*w+a[1]*u-b[1]*v
    line(x,y,px,py);x=px;y=py
   }
  }
 }
 const diff=new Float64Array(n+2)
 for(let y=0;y<n;y++){
  let left=n,right=0
  for(let j=0;j<16;j++){
   const hits=rows[y*16+j];if(!hits)continue
   hits.sort((a,b)=>a-b)
   for(let l=0;l<hits.length;l++){
    const x=Math.min(n,Math.max(0,hits[l])),p=Math.floor(x),f=x-p,sign=l%2?-1:1
    diff[p]+=sign*(1-f);diff[p+1]+=sign*f
    left=Math.min(left,p);right=Math.max(right,p+1)
   }
  }
  let sum=0
  for(let x=left;x<=right;x++){
   sum+=diff[x];diff[x]=0
   if(x<n)alpha[y*n+x]=sum*(255/16)
  }
 }
 return alpha
}
function refineSilhouette(d,outer,n){
 // Extend opaque material colors by one pixel into the anti-aliased boundary to
 // avoid a white/black fringe after unpremultiplication on transparent exports.
 for(let p=0;p<outer.length;p++){
  const i=p*4,alpha=outer[p]
  if(alpha&&(alpha<255||d[i+3]<245)){
   let count=0,r=0,g=0,b=0
   for(let radius=1;radius<=3&&!count;radius++){
    for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
     const j=p+y*n+x
     if(outer[j]!==255||d[4*j+3]!==255)continue
     const w=1/(1+x*x+y*y)
     count+=w;r+=d[4*j]*w;g+=d[4*j+1]*w;b+=d[4*j+2]*w
    }
   }
   if(count){
    const t=Math.min(1,d[i+3]/255,alpha/255)
    d[i]=d[i]*t+(1-t)*r/count;d[i+1]=d[i+1]*t+(1-t)*g/count;d[i+2]=d[i+2]*t+(1-t)*b/count
   }
  }
  d[i+3]=alpha
 }
}

function device(sc,im,tex,scale,{bright,glass},{g:background,left,top,x,y}){
 // For a full Cycles plate, modify only display pixels in the final canvas.
 // Subpixel origins must match the crop used for the surrounding photograph.
 const plate=sc.integrated
 const n=Math.round(sc.edge*scale),can=plate?null:canvas(n,n)
 let g=plate?background:ctx(can)
 const k=plate?scale:n/sc.edge
 let x0=sc.center[0]-sc.edge/2,y0=sc.center[1]-sc.edge/2
 const dx=plate?x:0,dy=plate?y:0
 if(plate){x0=dx/k+left;y0=dy/k+top}
 else{g.imageSmoothingQuality='high';g.drawImage(im,0,0,n,n)}
 const shot=g.getImageData(dx,dy,n,n),d=shot.data
 const quad=sc.quad.map(([x,y])=>[(x-x0)*k,(y-y0)*k])
 const [a,b,c,e,f,h,l,m]=inverse(quad)
 if(!plate)refineSilhouette(d,coverageMap([sc.contour],n,k,x0,y0),n)
 const maskAlpha=coverageMap(sc.outline,n,k,x0,y0)
 if(sc.id===36){
  // The second display loop is the camera cutout. Its surroundings are
  // replaced by the screen below, including fractional edge coverage.
  const island=sc.outline[1]
  const bounds=(axis,origin)=>{
   const values=island.map(p=>(p[axis]-origin)*k)
   return [Math.max(0,Math.floor(Math.min(...values))),Math.min(n,Math.ceil(Math.max(...values)))]
  }
  const [left,right]=bounds(0,x0),[top,bottom]=bounds(1,y0)
  const size=Math.max(right-left,bottom-top)
  const cutout=coverageMap([island],size,k,x0+left/k,y0+top/k)
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
   if(!cutout[(y-top)*size+x-left])continue
   const i=(y*n+x)*4
   for(let c=i;c<i+3;c++)d[c]*=.29
  }
 }
 if(sc.grip)softenPalmJunctions(maskAlpha,n,k,x0,y0)
 const width=Math.min(1206,Math.max(100,Math.round(Math.hypot(quad[0][0]-quad[1][0],quad[0][1]-quad[1][1])*2.15)))
 const height=Math.round(width*2622/1206),temp=ctx(canvas(width,height))
 temp.imageSmoothingQuality='high';temp.drawImage(tex,0,0,width,height)
 const src=temp.getImageData(0,0,width,height).data
 // Integrate over each destination pixel, using the local projective derivatives.
 function sampleChannel(sx,sy,channel){
  sx=Math.max(0,Math.min(width-1.001,sx));sy=Math.max(0,Math.min(height-1.001,sy))
  const p=Math.floor(sx),q=Math.floor(sy),dx=sx-p,dy=sy-q,s=4*(q*width+p)+channel,t=s+4*width
  return (src[s]*(1-dx)+src[s+4]*dx)*(1-dy)+(src[t]*(1-dx)+src[t+4]*dx)*dy
 }
 const power=sc.white*bright/100,reflection=glass/100
 // Preserve the calibrated default and bring out the softbox at higher settings.
 const boost=Math.max(0,(glass-30)/70)
 const highlight=boost*boost*(3-2*boost)*.2
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(y*n+x)
  const coverage=maskAlpha[i/4]/255
  if(!coverage){
   if(sc.grip&&d[i+3]){
    // The part of the rail inside the grip is shaded from the window.
    const v=((y+.5)/k+y0-223)/41
    const palm=Math.max(0,Math.min(1,(285-x/k-x0)/50))
    const shade=1-.46*Math.exp(-v*v)-.36*Math.exp(-(((v-2.6)/1.65)**2))-.2*palm*Math.max(0,Math.min(1,v-2))
    for(let j=0;j<3;j++)d[i+j]*=sc.id===39?1.38*(.4+.6*shade):shade
   }
   if((sc.id===34||sc.id===35)&&d[i+3]){
    // The thumb blocks the studio strip along the side button. Follow
    // the projected rail in pose coordinates, independent of export crop.
    const py=(y+.5)/k+y0
    const edge=(x+.5)/k+x0+.32*py
    const contact=Math.max(0,Math.min(1,(py-216)/28,(395-py)/51))
    const rim=Math.max(0,Math.min(1,(edge-740)/3.7))
    const shade=1-contact*(sc.id===35?.37:.16)*(1+1.53*rim*rim*(3-2*rim))
    d[i]*=shade;d[i+1]*=shade;d[i+2]*=shade
   }
   if(sc.id===33&&d[i+3]){
    // Attenuate the studio rim in the shadow of the palm.
    const vertical=Math.min(1,Math.max(0,((y+.5)/k+y0-211)/77))
    const falloff=1-vertical*.45
    d[i]*=falloff;d[i+1]*=falloff;d[i+2]*=falloff
   }
   continue
  }
  const base=(d[i]+d[i+1]+d[i+2])/3
  const X=x+.5,Y=y+.5,z=l*X+m*Y+1
  const u=(a*X+b*Y+c)/z,v=(e*X+f*Y+h)/z
  if(u<-.015||v<-.015||u>1.015||v>1.015)continue
  const sx=u*width-.5,sy=v*height-.5
  const ux=(a-l*u)*width*.24/z,uy=(b-m*u)*width*.24/z
  const vx=(e-l*v)*height*.24/z,vy=(f-m*v)*height*.24/z
  const stripe=v+.37*u-.51
  const glare=plate?reflection*Math.min(.65,base/78):
   reflection*(.035+Math.min(.24,base/180)+.095*Math.max(0,1-7*Math.abs(stripe)))+
   (highlight?highlight*Math.max(0,1-(stripe/.22)**2)**2:0)
  for(let j=0;j<3;j++){
   const C=(sampleChannel(sx+ux+uy,sy+vx+vy,j)+sampleChannel(sx+ux-uy,sy+vx-vy,j)+
            sampleChannel(sx-ux+uy,sy-vx+vy,j)+sampleChannel(sx-ux-uy,sy-vx-vy,j))*.25
   let col=C*power*(1-.038*v)
   if(plate)col*=1+reflection*(Math.min(base,32)-12)*.009
   d[i+j]=d[i+j]*(1-coverage)+coverage*(col+(239-col)*glare)
  }
 }
 if(sc.id===34||sc.id===35)windowGrip(d,n,scale,x+left*scale,y+top*scale,sc.id===35)
 if(sc.grip)filmGrain(d,k,maskAlpha)
 g.putImageData(shot,dx,dy)
 if(plate)return
 if(sc.cut){
  const mask=ctx(canvas(n,n))
  if(sc.grip){
   // Keep the hand registered to the photo even when the phone tile is rounded to a pixel.
   mask.setTransform(scale,0,0,scale,-x-left*scale,-y-top*scale)
   // The handset casts a shadow behind the grip. Cut that shadow with the
   // phone so it cannot trace a second, dark edge on the foreground palm.
   g=ctx(canvas(n,n))
   g.save()
   g.shadowColor='rgba(12,5,3,.46)';g.shadowBlur=k*7
   g.shadowOffsetX=n;g.shadowOffsetY=3*k
   g.drawImage(can,-n,0)
   g.shadowColor='rgba(13,5,3,.55)';g.shadowBlur=k*1.8;g.shadowOffsetY=1.1*k
   g.drawImage(can,-n,0)
   g.restore()
   if(sc.id===39){
    // A distant wall cannot receive the handset's contact shadow.
    const factor=scale*850/1670
    g.save()
    g.globalCompositeOperation='destination-in'
    g.setTransform(factor,0,0,factor,-x-left*scale,-y-top*scale)
    g.drawImage(gripMatte(),0,0)
    g.restore()
   }
   g.drawImage(can,0,0)
  }else mask.setTransform(k,0,0,k,-x0*k,-y0*k)
  mask.fill(new Path2D(sc.cut))
  if(sc.id===33||sc.grip){
   g.save()
   // Backlight has a clean luminous display. Keep the soft hand mask
   // without projecting an extra shadow across the uploaded media.
   if(sc.grip){
    g.globalCompositeOperation='source-atop'
    g.shadowColor=sc.id===39?'rgba(38,25,17,.11)':'rgba(20,9,3,.44)'
    g.shadowOffsetX=n+1.1*k;g.shadowOffsetY=1.1*k;g.shadowBlur=k*3.4
    g.drawImage(mask.canvas,-n,0)
   }
   g.globalCompositeOperation='destination-out'
   g.shadowColor='black';g.shadowBlur=Math.max(.64,k*.49)
   g.shadowOffsetX=n;g.shadowOffsetY=0
   g.drawImage(mask.canvas,-n,0)
   g.restore()
  }else{
   g.globalCompositeOperation='destination-out';g.filter='blur('+Math.max(.5,scale*.33)+'px)';g.drawImage(mask.canvas,0,0)
  }
 }
 return g.canvas
}
// Grade the integrated metal plate before compositing the emissive display.
// Keep the specular peaks on the rails while pushing diffuse silver into graphite.
const graphite=Uint8ClampedArray.from({length:256},(_,i)=>{
 const t=i/255
 return 2+30*t+65*t**3+138*t**9
})
function darkMetal(g,w,h){
 const frame=g.getImageData(0,0,w,h),d=frame.data
 for(let i=0;i<d.length;i+=4){
  d[i]=graphite[d[i]]
  d[i+1]=graphite[d[i+1]]
  d[i+2]=graphite[d[i+2]]*1.05
 }
 g.putImageData(frame,0,0)
}
// Grade the window before drawing the handset so media stays at its original
// exposure. Keep warmth in the backlit fingers and cool the frosted highlights.
const moonlight=Float32Array.from({length:256},(_,i)=>{
 const t=i/255
 return 2+20*t+27*t**3+68*t**9
})
const reflected=Float32Array.from({length:256},(_,l)=>l*.78*(1-l/255)**1.8)
// Fade reflected light out across neutral edges before it reaches the cool
// window. A smooth ramp keeps color noise out of the edges of the fingers.
const warmth=Float32Array.from({length:511},(_,i)=>{
 const t=Math.max(0,Math.min(1,(i-252)/20))
 return t*t*(3-2*t)
})
function darkWindow(g,w,h,k,left,top){
 const frame=g.getImageData(0,0,w,h),d=frame.data
 // A soft pool of reflected light in photo coordinates. The same tone curve
 // spans hair, glass and skin, so fine strands and fingertip edges stay intact.
 const horizontal=Float32Array.from({length:w},(_,x)=>{
  const u=(left+x/k-588)/176
  return Math.exp(-(u**6))
 })
 for(let y=0,i=0;y<h;y++){
  const vertical=Math.exp(-(((top+y/k-312)/210)**6))
  for(let x=0;x<w;x++,i+=4){
   const r=d[i],green=d[i+1],b=d[i+2]
   const l=(r+2*green+b+2)>>2,t=l/255
   const area=horizontal[x]*vertical
   const bounce=area*warmth[r-b+255]
   // Roll off the bright window reflections along the fingernails.
   const highlight=area*Math.max(0,(l-211)/44)
   const light=moonlight[l]*(1-.25*highlight)+bounce*reflected[l]
   const cool=(1-1.22*Math.max(bounce,highlight))*moonlight[l]
   const chroma=.09+.57*bounce*(1-t)
   d[i]=light-.20*cool+(r-l)*chroma
   d[i+1]=light+(green-l)*chroma
   d[i+2]=light+.16*cool+(b-l)*chroma
  }
 }
 g.putImageData(frame,0,0)
}
export async function render(sc,width,tex,settings,ratio=16/9){
 if(!sc.photo)return orbit(sc.mesh,tex,width,settings,canvas)
 // In Stories the diagonal Silver lines handset crosses both crop edges.
 // Roll the complete square plate and its screen together, covering all four corners.
 if(ratio===9/16&&(sc.id===36||sc.id===37)){
  const h=Math.round(width/ratio),angle=Math.PI/10
  const side=Math.ceil(h*Math.cos(angle)+width*Math.sin(angle))+2
  const plate=await render(sc,side,tex,settings,1)
  const shot=canvas(width,h),g=ctx(shot)
  g.translate(width/2,h/2)
  g.rotate(-angle)
  g.drawImage(plate,-side/2,-side/2)
  return shot
 }
 const [photo,im]=await Promise.all([load(sc.photo),sc.phone&&load(sc.phone)])
 const h=Math.round(width/ratio),can=canvas(width,h),g=ctx(can)
 const ph=850*photo.height/photo.width
 const cropH=Math.min(ph,850/ratio)*(sc.grip?.905:1)
 const cropW=cropH*ratio,k=width/cropW
 const top=Math.max(0,Math.min(ph-cropH,sc.center[1]-cropH*(ratio>1?sc.y:.50)))
 const center=ratio===9/16&&(sc.id===34||sc.id===35)?sc.center[0]-6:sc.center[0]
 const left=Math.max(0,Math.min(850-cropW,center-cropW*.5))
 g.imageSmoothingQuality='high'
 g.filter='saturate('+sc.sat+') brightness('+sc.light+')'
 const background=sc.id===33?backlight(photo,sc,canvas):sc.id===39?daylight(photo,canvas):
  sc.id===34||sc.id===35?windowPlate(photo,canvas):photo
 g.drawImage(background,-left*k,-top*k,850*k,Math.max(h,ph*k))
 if(sc.id===35)darkWindow(g,width,h,k,left,top)
 if(sc.id===37)darkMetal(g,width,h)
 if(sc.grip){
  // Lower the ambient exposure independently of the emissive screen.
  if(sc.id===38){
   g.fillStyle='rgba(0,0,0,.09)'
   g.fillRect(0,0,width,h)
  }
  finishPlate(g,k,left,top,ph)
  screenBounce(g,tex,sc.white*settings.bright/100,canvas,k,left,top)
 }
 const x=Math.round((sc.center[0]-sc.edge/2-left)*k),y=Math.round((sc.center[1]-sc.edge/2-top)*k)
 const phone=device(sc,im,tex,k,settings,{g,left,top,x,y})
 if(sc.integrated)return can
 g.filter='none'
 if(sc.id!==33&&!sc.grip){
  g.shadowBlur=k*1.15;g.shadowColor='rgba(15,9,6,.22)';g.shadowOffsetY=1.35*k
 }
 g.drawImage(phone,x,y)
 return can
}
