import {viewport} from './viewport.mjs'
import {lightTurn} from './lighting.mjs'
// The software path receives the same indexed meshes as WebGL.
let lastTex,screen
function pixels(tex){
 if(lastTex!==tex){
  screen=tex.getContext('2d').getImageData(0,0,tex.width,tex.height).data
  lastTex=tex
 }
 return screen
}
export function project(vertices,[yaw,pitch,roll],pivot){
 const rad=Math.PI/180
 const a=Math.cos(yaw*rad),b=Math.sin(yaw*rad),c=Math.cos(pitch*rad),d=Math.sin(pitch*rad)
 const e=Math.cos(roll*rad),f=Math.sin(roll*rad)
 const out=new Float32Array(vertices.length)
 // Camera faces +Z, positive Y down, pivot at the centre of the frame.
 for(let i=0;i<vertices.length;i+=7){
  for(let j=i;j<=i+3;j+=3){
   const x=vertices[j],y=vertices[j+1],z=vertices[j+2]-(j===i?pivot:0)
   const u=a*x-b*z,v=c*y-d*(b*x+a*z),w=d*y+c*(b*x+a*z)
   const scale=j===i?470/(470+w):1
   out[j]=(e*u-f*v)*scale
   out[j+1]=(f*u+e*v)*scale
   out[j+2]=j===i?scale:w
  }
  out[i+6]=vertices[i+6]
 }
 return out
}
// Reflect a studio with two vertical softboxes and a broad overhead source.
function fourth(x){const s=x*x;return s*s}
function lobe(x){
 if(x<=0)return 0
 const a=fourth(x),b=a*a
 return b*b*b*a
}
function finish(kind,nx,ny,nz,x,y){
 const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1)
 nx*=inv;ny*=inv;nz*=inv
 const dot=2*(nx*x+ny*y+nz)
 const u=x-dot*nx,v=y-dot*ny,w=1-dot*nz
 const key=1/(1+fourth((u+.58)*4)+fourth((v+.48)*1.32))
 const strip=1/(1+fourth((u-.74)*10)+fourth((v+.1)*1.24))
 const sky=1/(1+fourth((v+.82)*5))
 const edge=1/(1+fourth((w-.24)*7))
 const light=key*.73+strip*.98+sky*.68+edge*.44
 const grazing=1-Math.abs(nz)
 switch(kind){
  case 2:return 127-43*v-40*w+light*143+17*grazing
  case 3:return 86-25*v-21*w+light*106
  case 4:return 165-36*v-25*w+light*60
  case 6:return 192-18*v+light*48
  case 7:return 118-34*v+light*108
  case 8:return 10+light*38+grazing*54
  case 9:return 205+light*40
  case 10:case 11:return 6+light*14+grazing*12
  case 5:return 8+light*34
  default:return 5+light*16+grazing*12
 }
}
// One material buffer for the fitted phone and one for the inspection crop.
// The texture owns both, so a new upload can't reuse an old screen. Only
// still previews use this path. PNGs and video always shade at full precision.
const surfaces=new WeakMap()
function recolor(samples,data,tint){
 const grainScale=(10+15*tint[1])/253
 for(let i=0;i<samples.length;i+=4){
  const tag=samples[i+3]
  if(tag===0||tag===255)continue
  const base=(samples[i]*16+(samples[i+1]>>4))/4
  const light=((samples[i+1]&15)*256+samples[i+2])/8+(tag-127.5)*grainScale
  data[i]=base*tint[0]+light
  data[i+1]=base*tint[1]+light
  data[i+2]=base*tint[2]+light
  data[i+3]=255
 }
}
function raster(tile,depth,p,mesh,tex,settings,offset,materials){
 const {width,height,data}=tile,src=pixels(tex),{vertices,indices,colors,flash,basePhone}=mesh
 const tint=colors[settings.finish]??colors.Silver??colors.Lavender
 const end=offset+height,brightness=settings.bright/100
 const boost=Math.max(0,(settings.glass-30)/70)
 // Screen coordinates have Y down. Rotate the shading frame, leaving the
 // projected geometry, screen texture and contact shadows on the phone.
 const angle=lightTurn(settings.lightAngle),cs=Math.cos(angle),sn=Math.sin(angle)
 for(let t=0;t<indices.length;t+=3){
  const a=indices[t]*7,b=indices[t+1]*7,c=indices[t+2]*7
  const x=p[a],y=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1]
  const lo=Math.max(offset,Math.ceil(Math.min(y,by,cy))),hi=Math.min(end-1,Math.floor(Math.max(y,by,cy)))
  if(hi<lo)continue
  const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),right=Math.min(width-1,Math.floor(Math.max(x,bx,cx)))
  if(right<left)continue
  const det=(bx-x)*(cy-y)-(by-y)*(cx-x)
  if(Math.abs(det)<1e-8)continue
  const du=(cy-y)/det,dv=(y-by)/det,eu=(x-cx)/det,ev=(bx-x)/det
  const kind=p[a+6]
  const bias=kind===1?1e-6:kind===10?2e-6:kind===11?3e-6:basePhone&&kind===4?1e-6:0
  for(let row=lo;row<=hi;row++){
   let u=(left-x)*du+(row-y)*eu,v=(left-x)*dv+(row-y)*ev
   for(let col=left,j=(row-offset)*width+left;col<=right;col++,j++,u+=du,v+=dv){
    const h=1-u-v
    if(h< -1e-7||u< -1e-7||v< -1e-7)continue
    const A=p[a+2]*h,B=p[b+2]*u,C=p[c+2]*v,q=A+B+C
    const z=q+bias
    if(z<=depth[j])continue
    depth[j]=z
    const i=j*4
    // Occlude the internals without sampling artwork, including at the rim.
    if(kind===1&&settings.layer==='body'){
     data[i]=data[i+1]=data[i+2]=data[i+3]=0
     continue
    }
    data[i+3]=255
    if(kind===1){
     const s=(A*vertices[a]+B*vertices[b]+C*vertices[c])/q/(basePhone?66.48:66.5)+.5
     const r=(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q/(basePhone?144.91:144.68)+.5
     const tx=Math.max(0,Math.min(tex.width-1.001,s*tex.width-.5))
     const ty=Math.max(0,Math.min(tex.height-1.001,r*tex.height-.5))
     const ix=tx|0,iy=ty|0,fx=tx-ix,fy=ty-iy,k=4*(ix+iy*tex.width),l=k+4*tex.width
     // Project the studio softbox into the glass in camera space.
     const nx=p[a+3],ny=p[a+4],nz=p[a+5]
     const vx=(col+p.x0)/p.size-.5,vy=(row+p.y0)/p.size-.5
     const dot=nx*vx*.375+ny*vy*.375+nz
     const viewCos=Math.min(1,Math.abs(dot)/Math.sqrt(1+.14*(vx*vx+vy*vy)))
     const fresnel=(1-viewCos)**4
     const rx=vx*1.16-2*dot*nx,ry=vy*1.16-2*dot*ny
     const band=-.70*((cs-sn)*rx+(sn+cs)*ry)+.09*(1-2*dot*nz)
     const panel=Math.max(0,1-((band-.25)*2.8)**2)
     const glare=settings.glass*.01*(.012+(.17+.37*fresnel)*panel)+boost*boost*(3-2*boost)*(.04+.15*panel)
     const transmission=1-.32*(1-viewCos)-.44*fresnel
     for(let ch=0;ch<3;ch++){
      const colour=(src[k+ch]*(1-fx)+src[k+ch+4]*fx)*(1-fy)+(src[l+ch]*(1-fx)+src[l+ch+4]*fx)*fy
      data[i+ch]=colour*brightness*.955*Math.sqrt(transmission)*(1-glare)+240*glare
     }
    }else if(kind===8){
     // The software path has a single opaque depth layer. Shade the
     // aperture and reflection inside the original glass windows.
     const x=(A*vertices[a]+B*vertices[b]+C*vertices[c])/q
     const y=(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q+51
     const dx=basePhone?(x-22.07)/6.52:(x-(x<12?3.43:21.54))/6.43
     const dy=basePhone?(Math.abs(y+1.39)-8.87)/6.52:(x<12?y:Math.abs(y)-9.615)/6.43
     const r=dx*dx+dy*dy
     const lx=cs*dx-sn*dy,ly=sn*dx+cs*dy
     const highlight=85/(1+fourth((lx+.24*p[a+3])*10)+fourth((ly-.17+.19*p[a+4])*16))
     const base=r>.62?6:r<.066?9:17+ly*9
     data[i]=base+highlight;data[i+1]=base+highlight;data[i+2]=base+highlight+(r<.6?9:0)
    }else if(kind===12){
     // Sample the original diffuser on the outer cover in the opaque rasterizer.
     const x=(A*vertices[a]+B*vertices[b]+C*vertices[c])/q+(basePhone?-5.31:22.08)
     const y=(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q+(basePhone?52.39:61.17)
     const fx=Math.max(0,Math.min(flash.width-1,Math.floor((.5-x/6)*flash.width)))
     const fy=Math.max(0,Math.min(flash.height-1,Math.floor((.5+y/6)*flash.height)))
     const k=4*(fy*flash.width+fx),shade=x*x+y*y>8.95?.54:.95
     for(let ch=0;ch<3;ch++)data[i+ch]=flash.data[k+ch]*shade
    }else{
     const vx=A*p[a+3]+B*p[b+3]+C*p[c+3],vy=A*p[a+4]+B*p[b+4]+C*p[c+4],nz=A*p[a+5]+B*p[b+5]+C*p[c+5]
     const nx=cs*vx+sn*vy,ny=-sn*vx+cs*vy
     const dx=(col+p.x0)/p.size-.5,dy=(row+p.y0)/p.size-.5
     const sx=cs*dx+sn*dy,sy=-sn*dx+cs*dy
     const value=finish(kind,nx,ny,nz,sx*.38,sy*.38)
     if(kind===14){
      const x=(A*vertices[a]+B*vertices[b]+C*vertices[c])/q
      const y=-(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q-73.605
      const ao=Math.max(0,Math.min(1,(.225-Math.abs(y))/.17,(13.8-Math.abs(x))/1.7))
      const row=Math.round(y/.09),u=x/.105+.5*row
      const r=Math.hypot(u-Math.round(u),y/.09-row)
      const detail=Math.min(1,Math.max(0,(p.size/176-27)/30))
      const shade=4+ao*(18+detail*(Math.min(1,Math.max(0,(r-.26)*6))*27-18))
      data[i]=data[i+1]=data[i+2]=shade
     }else if(kind===13){
      // Pro glass at the earpiece, using the same falloff in display space.
      const y=-(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q
      let shade=value
      if(y>72.34){
       const x=Math.abs((A*vertices[a]+B*vertices[b]+C*vertices[c])/q)
       const t=Math.min(1,Math.max(0,(x-12.1)/2.3))
       const lip=73.38+.40*t*t*(3-2*t)
       const weight=Math.min(1,Math.max(0,(26-x)/7))
       shade+=60*weight*Math.exp(-4.6*Math.abs(y-lip+.05))
      }
      data[i]=data[i+1]=data[i+2]=shade
     }else if(kind===2||kind===3||kind===4||kind===6||kind===7){
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1)
      const key=lobe((-.58*nx-.67*ny-.46*nz)*inv)
      const strip=lobe((-.12*nx-.22*ny-.97*nz)*inv)**2
      const light=(key*170+strip*42)*(.7-sy)
      const px=(A*vertices[a]+B*vertices[b]+C*vertices[c])/q
      const py=(A*vertices[a+1]+B*vertices[b+1]+C*vertices[c+1])/q
      const pz=(A*vertices[a+2]+B*vertices[b+2]+C*vertices[c+2])/q
      // Same recessed receiver as in the Pro aluminium shader. The rear
      // housing projects into this strip too, so restrict it by depth.
      if(!basePhone&&kind===2&&Math.abs(px)<14.4&&py< -73.3&&py> -74.18&&pz>.2&&pz<2.2){
       data[i]=data[i+1]=data[i+2]=6
       continue
      }
      let hash=Math.imul(Math.floor(px*22),73856093)^Math.imul(Math.floor(py*22),19349663)^Math.imul(Math.floor(pz*22),83492791)
      hash=Math.imul(hash^(hash>>>16),0x45d9f3b)
      // The iPhone 17 back is matte glass, with less grain than the metal rails.
      const glassBack=basePhone&&(kind===4||kind===6||kind===7)
      const noise=((hash&65535)/65535-.5)*(glassBack?.16:1)
      const grain=noise*(10+15*tint[1])
      const r=basePhone?(px-22.07)**2+(Math.abs(py+52.39)-8.87)**2:Math.min((px-21.54)**2+(Math.abs(py+51)-9.615)**2,(px-3.43)**2+(py+51)**2)
      const shadow=(basePhone?kind===4&&pz<10:kind===2&&pz<11.6)&&r<205?.64+.36*Math.min(1,Math.max(0,(r-68)/95)):1
      const falloff=!basePhone&&pz>4?1-.36*Math.min(1,Math.max(0,(sx+.53*sy+.25)*2.25)):1
      const diffuse=(glassBack?value*(1.09-sy*.07):value*(1-sy*.24))*falloff
      const glint=(light+Math.max(0,value-191)*.44)*(glassBack?.38:1)*falloff
      if(materials){
       // Before antialiasing, alpha is either 0 or 255. Use 1…254 for
       // grain and the RGB bytes for two 12-bit lighting coefficients.
       const base=Math.round(diffuse*shadow*4)
       const specular=Math.round(glint*shadow*8)
       data[i]=base>>4
       data[i+1]=((base&15)<<4)|(specular>>8)
       data[i+2]=specular&255
       data[i+3]=127.5+noise*253
       continue
      }
      for(let ch=0;ch<3;ch++){
       const base=diffuse*tint[ch]
       data[i+ch]=(base+glint)*shadow+grain
      }
     }else data[i]=data[i+1]=data[i+2]=value
    }
   }
  }
 }
}
export async function orbit(mesh,tex,width,settings,canvas){
 const exporting=!width||settings.cover,size=width||2880
 // Large software previews already target display pixels. Reserve the 4×
 // sample cost for exports and small covers, including transparent video.
 const aa=size>650&&(exporting||size<1360)?2:1
 const frame=settings.region??viewport(size,settings.view),n=frame.full*aa
 const slot=settings.view?'detail':'base'
 const key=[settings.device,width,settings.cover,settings.rotation,settings.bright,settings.glass,settings.pos,settings.lightAngle,
  frame.width,frame.height,frame.left,frame.top,frame.full].join('/')
 const cache=settings.cacheFinish&&surfaces.get(tex)
 const hit=cache?.[slot]?.key===key?cache[slot]:null
 const p=hit?null:project(mesh.vertices,settings.rotation,mesh.basePhone?3.975:4.375)
 let left=n,right=0,top=n,bottom=0
 for(let i=0;p&&i<p.length;i+=7){
  const x=p[i]=n*(.5+p[i]/176)-.5,y=p[i+1]=n*(.5+p[i+1]/176)-.5
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 const pad=Math.ceil(size*.023)
 const x0=settings.view?frame.left:exporting?Math.floor(left/aa)-pad:0
 const y0=settings.view?frame.top:exporting?Math.floor(top/aa)-pad:0
 const w=hit?.w??(settings.view?frame.width:x0?Math.ceil(right/aa)+pad-x0:size)
 const h=hit?.h??(settings.view?frame.height:y0?Math.ceil(bottom/aa)+pad-y0:size)
 if(p){
  p.x0=x0*aa;p.y0=y0*aa;p.size=n
  for(let i=0;i<p.length;i+=7){p[i]-=x0*aa;p[i+1]-=y0*aa}
 }
 const result=canvas(w,h),g=result.getContext('2d')
 // Supersample in horizontal strips to cap depth-buffer and canvas memory.
 const rows=Math.min(settings.region?192:512,h),strip=canvas(w*aa,rows*aa),ctx=strip.getContext('2d')
 const tile=ctx.createImageData(strip.width,strip.height),depth=hit?null:new Float32Array(strip.width*strip.height)
 const samples=w*h*aa*aa
 const materials=hit?.materials??(settings.cacheFinish&&samples<=6000000?new Uint8ClampedArray(samples*4):null)
 for(let row=0;row<h;row+=rows){
  const start=row*w*aa*aa*4
  const part=materials?.subarray(start,start+tile.data.length)
  if(hit)tile.data.set(part)
  else{
   tile.data.fill(0);depth.fill(0)
   raster(tile,depth,p,mesh,tex,settings,row*aa,!!materials)
   if(part)part.set(tile.data.subarray(0,part.length))
  }
  if(part)recolor(part,tile.data,mesh.colors[settings.finish]??mesh.colors.Silver??mesh.colors.Lavender)
  ctx.putImageData(tile,0,0)
  g.drawImage(strip,0,row,w,rows)
 }
 if(materials&&!hit)surfaces.set(tex,{...cache,[slot]:{key,w,h,materials}})
 return result
}
