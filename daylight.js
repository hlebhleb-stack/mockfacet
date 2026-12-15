// The same 1670 × 941 plate as Noir. The outer silhouette separates the
// subject from the wall. The shared grip path handles overlap with the glass.
const silhouette=`M313 950 Q340 883 367 839
 C378 766 366 755 334 645 Q329 628 340 599
 C350 566 363 518 362 493 Q362 472 352 451
 C347 431 363 420 385 429 L531 391 L632 423
 C662 405 680 429 679 445 C679 461 655 477 648 490
 L652 507 C665 488 697 499 702 522 Q707 537 698 545
 L680 568 C710 552 724 578 721 596
 C717 631 679 683 653 719 C614 776 614 809 578 861
 Q608 914 645 950Z`
let cached,matte
export function gripMatte(){return matte}

// Follow the original phone from the thumb tip to the palm. Scan from
// the glass inward so a dark skin crease cannot be mistaken for the edge.
function bleedGripEdge(d,w){
 for(let y=430;y<=718;y++){
  const row=4*y*w
  let edge=y<610?440:Math.round(460+.62*(y-610))
  while(edge>380&&d[row+4*(edge-1)]<=32)edge--
  if(edge===380)continue
  // Extend clean skin beneath the entire feathered mask, fading out
  // before the bottom rail ends and the real palm becomes visible.
  const weight=Math.min(1,(y-430)/9,(718-y)/12)
  for(let x=edge-2;x<=edge+7;x++){
   const mix=weight*Math.min(1,(x-edge+3)/3)
   const p=row+4*x,src=row+4*(edge-4-Math.floor((x-edge+2)*.35))
   for(let c=0;c<3;c++)d[p+c]+=mix*(d[src+c]-d[p+c])
  }
 }
}
export function daylight(photo,canvas){
 if(cached)return cached
 const {width:w,height:h}=photo
 const out=canvas(w,h),g=out.getContext('2d',{willReadFrequently:true})
 const path=new Path2D(silhouette)
 g.fill(path)
 // Exclude the photograph's dark matte before sampling the foreground.
 g.globalCompositeOperation='destination-out'
 g.lineWidth=4.8
 g.stroke(path)
 g.globalCompositeOperation='source-over'
 matte=canvas(w,h)
 matte.getContext('2d').drawImage(out,0,0)
 const mask=g.getImageData(0,0,w,h).data
 g.drawImage(photo,0,0)
 const frame=g.getImageData(0,0,w,h),d=frame.data
 bleedGripEdge(d,w)
 // At the rail the thumb is already feathered by the foreground cut.
 // Back it with skin from just inside the tip, not a second white fade.
 for(let x=369;x<399;x++){
  const top=427+.012*(x-370)**2
  const weight=Math.min(1,(x-369)/11,(399-x)/10)
  for(let y=Math.floor(top)-1;y<top+7;y++){
   const i=(y*w+x)*4
   const mix=weight*Math.min(1,(top+7-y)/6)
   if(x>=382)mask[i+3]+=mix*(255-mask[i+3])
   const sample=Math.max(y+1,Math.ceil(top+5))
   for(let c=0;c<3;c++)d[i+c]+=mix*(d[(sample*w+x)*4+c]-d[i+c])
  }
 }
 const bell=x=>Math.exp(-x*x)
 for(let y=0;y<h;y++){
  // Defocused shoulder and the two bands of window light on the wall.
  const edge=650+1030*bell((y+85)/581)
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4
   const z=y-.39*x
   const wall=225-34*y/h-11*x/w+36*bell((z-76)/152)+25*bell((z-384)/88)
   const soft=1/(1+Math.exp((edge-x)/17))
   const fabric=16+2.35*d[i]+17*bell((x-edge-55)/105)
   const bg=wall+(fabric-wall)*soft
   let a=mask[i+3]/255
   if(x>300&&x<730&&y>408&&y<h-1){
    const row=p=>mask[p-4]+2*mask[p]+mask[p+4]
    a=(row(i+3-w*4)+2*row(i+3)+row(i+3+w*4))/4080
   }
   const fill=1.94+.23*bell((x-355)/70)
   for(let c=0;c<3;c++){
    const v=d[i+c]
    const lit=11+v*fill/(1+v*.0041)+.26*v
    d[i+c]=(bg+(c-1)*(soft*4-2))*(1-a)+lit*a
   }
  }
 }
 g.putImageData(frame,0,0)
 cached=out
 return out
}
