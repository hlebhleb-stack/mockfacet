import {useLayoutEffect,useRef,useState} from 'react'

const clamp=(value,range)=>Math.max(-range,Math.min(range,value))
const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)

// Preview transforms never change crop, output or
// screen texture. Keep swipes available at 1× and pan only the zoomed image.
export function useInspection(enabled,stage,hero,dismiss,device){
 const [zoomed,setZoomed]=useState(false)
 const toggle=useRef(null)
 useLayoutEffect(()=>{
  if(!enabled)return
  const area=stage.current,canvas=hero.current
  let scale=1,x=0,y=0,start=null,drag=null
  const limit=device?8:4
  function apply(next,dx,dy){
   if(device)area.querySelector('.finish-fade')?.remove()
   scale=Math.min(limit,Math.max(1,next))
   const side=Math.min(canvas.clientWidth,canvas.clientHeight)
   x=clamp(dx,Math.max(0,((device?side:canvas.clientWidth)*scale-area.clientWidth)/2))
   y=clamp(dy,Math.max(0,((device?side:canvas.clientHeight)*scale-area.clientHeight)/2))
   canvas.style.translate=scale===1?'':x+'px '+y+'px'
   canvas.style.scale=scale===1?'':String(scale)
   setZoomed(scale>1)
  }
  toggle.current=()=>apply(scale>1?1:device?3:2,0,0)
  function down(e){
   if(!device||scale===1||e.pointerType==='touch'||e.button!==0)return
   drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y}
   area.setPointerCapture(e.pointerId)
  }
  function pan(e){
   if(drag?.id===e.pointerId)apply(scale,e.clientX-drag.x,e.clientY-drag.y)
  }
  function release(){drag=null}
  function wheel(e){
   if(!device||scale===1)return
   e.preventDefault()
   const box=area.getBoundingClientRect()
   const px=e.clientX-box.left-box.width/2,py=e.clientY-box.top-box.height/2
   const next=Math.max(1,Math.min(limit,scale*Math.exp(-e.deltaY*(e.deltaMode ? .04 : .002))))
   apply(next,px-(px-x)*next/scale,py-(py-y)*next/scale)
  }
  function read(points){
   const [a,b=a]=points,box=area.getBoundingClientRect()
   return {x:(a.clientX+b.clientX-box.left-box.right)/2,
    y:(a.clientY+b.clientY-box.top-box.bottom)/2,d:distance(a,b)}
  }
  function begin(e){
   start=e.touches.length&&(!device||scale>1)?{...read(e.touches),scale,tx:x,ty:y}:null
  }
  function move(e){
   if(!start||(!start.d&&scale===1))return
   if(e.cancelable)e.preventDefault()
   dismiss.current=true
   const pt=read(e.touches)
   const next=start.d?Math.min(limit,Math.max(1,start.scale*pt.d/start.d)):scale
   apply(next,pt.x-(start.x-start.tx)*next/start.scale,pt.y-(start.y-start.ty)*next/start.scale)
  }
  const resize=new ResizeObserver(()=>apply(scale,x,y))
  resize.observe(area)
  const events={pointerdown:down,pointermove:pan,lostpointercapture:release,wheel}
  if(device)for(const [type,fn] of Object.entries(events))area.addEventListener(type,fn,{passive:false})
  area.addEventListener('touchstart',begin)
  area.addEventListener('touchmove',move,{passive:false})
  area.addEventListener('touchend',begin)
  area.addEventListener('touchcancel',begin)
  return ()=>{
   resize.disconnect()
   if(device)for(const [type,fn] of Object.entries(events))area.removeEventListener(type,fn)
   area.removeEventListener('touchstart',begin)
   area.removeEventListener('touchmove',move)
   area.removeEventListener('touchend',begin)
   area.removeEventListener('touchcancel',begin)
   apply(1,0,0)
   toggle.current=null
  }
 },[enabled,stage,hero,dismiss,device])
 return [zoomed,()=>toggle.current?.()]
}
