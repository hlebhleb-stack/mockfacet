import {useLayoutEffect,useRef,useState} from 'react'

const clamp=(value,range)=>Math.max(-range,Math.min(range,value))
const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)

// A magnifier for the full-screen preview only. Never change crop, output or
// screen texture. Keep swipes available at 1× and pan only the zoomed image.
export function useInspection(enabled,stage,hero,dismiss){
 const [zoomed,setZoomed]=useState(false)
 const toggle=useRef(null)
 useLayoutEffect(()=>{
  if(!enabled)return
  const area=stage.current,canvas=hero.current
  let scale=1,x=0,y=0,start=null
  function apply(next,dx,dy){
   scale=Math.min(4,Math.max(1,next))
   x=clamp(dx,Math.max(0,(canvas.clientWidth*scale-area.clientWidth)/2))
   y=clamp(dy,Math.max(0,(canvas.clientHeight*scale-area.clientHeight)/2))
   canvas.style.translate=scale===1?'':x+'px '+y+'px'
   canvas.style.scale=scale===1?'':String(scale)
   setZoomed(scale>1)
  }
  toggle.current=()=>apply(scale>1?1:2,0,0)
  function read(points){
   const [a,b=a]=points,box=area.getBoundingClientRect()
   return {x:(a.clientX+b.clientX-box.left-box.right)/2,
    y:(a.clientY+b.clientY-box.top-box.bottom)/2,d:distance(a,b)}
  }
  function begin(e){
   start=e.touches.length?{...read(e.touches),scale,tx:x,ty:y}:null
  }
  function move(e){
   if(!start||(!start.d&&scale===1))return
   if(e.cancelable)e.preventDefault()
   dismiss.current=true
   const pt=read(e.touches)
   const next=start.d?Math.min(4,Math.max(1,start.scale*pt.d/start.d)):scale
   apply(next,pt.x-(start.x-start.tx)*next/start.scale,pt.y-(start.y-start.ty)*next/start.scale)
  }
  const resize=new ResizeObserver(()=>apply(scale,x,y))
  resize.observe(area)
  area.addEventListener('touchstart',begin)
  area.addEventListener('touchmove',move,{passive:false})
  area.addEventListener('touchend',begin)
  area.addEventListener('touchcancel',begin)
  return ()=>{
   resize.disconnect()
   area.removeEventListener('touchstart',begin)
   area.removeEventListener('touchmove',move)
   area.removeEventListener('touchend',begin)
   area.removeEventListener('touchcancel',begin)
   apply(1,0,0)
   toggle.current=null
  }
 },[enabled,stage,hero,dismiss])
 return [zoomed,()=>toggle.current?.()]
}
