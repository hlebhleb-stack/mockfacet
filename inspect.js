import {useLayoutEffect,useRef,useState} from 'react'

const clamp=(value,range)=>Math.max(-range,Math.min(range,value))
const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)

export const minZoom=.25,maxZoom=16
// Equal travel for each doubling leaves a third of the track below 1×.
export const zoomStep=scale=>Math.round(Math.log2(scale)*200)
export const zoomScale=step=>2**(step/200)
export function useInspection(enabled,stage,hero,dismiss,device,initialView,aspect,record){
 const edited=useRef(record)
 edited.current=record
 const [zoomed,setZoomed]=useState(false)
 const pan=useRef(null),toggle=useRef(null),view=useRef(null)
 const [frame,setFrame]=useState(null)
 const ratio=useRef(aspect)
 useLayoutEffect(()=>{
  ratio.current=aspect
  if(device)pan.current?.resize()
 },[aspect,device])
 useLayoutEffect(()=>{
  if(!enabled)return
  const area=stage.current,canvas=hero.current
  let scale=1,x=0,y=0,start=null,rawX=0,rawY=0
  // A narrower frame can temporarily clamp a pan. Keep the requested
  // position until the user actually moves or zooms the device again.
  let position=device?initialView:null
  const limit=device?maxZoom:4
  function apply(next,dx,dy,snap=0,resizing=false){
   scale=Math.min(limit,Math.max(device?minZoom:1,next))
   const side=Math.min(canvas.clientWidth,canvas.clientHeight)
   // A transparent device can move over empty space even when it fits the stage.
   const reach=side*Math.max(1,scale)*.45
   // Keep the unsnapped position so a slow drag can leave either guide.
   rawX=clamp(dx,device?reach+(area.clientWidth-side)/2:Math.max(0,(canvas.clientWidth*scale-area.clientWidth)/2))
   rawY=clamp(dy,device?reach+(area.clientHeight-side)/2:Math.max(0,(canvas.clientHeight*scale-area.clientHeight)/2))
   const nextX=Math.abs(rawX)<=snap?0:rawX,nextY=Math.abs(rawY)<=snap?0:rawY
   if(snap&&nextX===x&&nextY===y)return
   if(device)area.querySelector('.finish-fade')?.remove()
   x=nextX;y=nextY
   const framed=scale!==1||!!(x||y)
   canvas.style.translate=framed?x+'px '+y+'px':''
   canvas.style.scale=scale===1?'':String(scale)
   setZoomed(framed)
   if(device){
    view.current=framed&&side?{scale,x:x/side,y:y/side,aspect:ratio.current}:null
    if(!resizing)position=view.current
    setFrame(view.current)
   }
  }
  if(position)resizeFrame()
  toggle.current=value=>{
   // Keep the framing through 1×. Only an explicit reset recenters the phone.
   if(device&&typeof value==='number')apply(value,x*value/scale,y*value/scale)
   else apply(device||scale>1?1:2,0,0)
  }
  pan.current={
   pose:({scale,x,y})=>{
    const side=Math.min(canvas.clientWidth,canvas.clientHeight)
    apply(scale,x*side,y*side)
   },
   resize:resizeFrame,
   move:(dx,dy,snap)=>{edited.current();apply(scale,rawX+dx,rawY+dy,snap)},
   end:()=>{rawX=x;rawY=y}
  }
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
   const next=start.d?Math.min(limit,Math.max(1,start.scale*pt.d/start.d)):scale
   apply(next,pt.x-(start.x-start.tx)*next/start.scale,pt.y-(start.y-start.ty)*next/start.scale)
  }
  function resizeFrame(){
   const side=Math.min(canvas.clientWidth,canvas.clientHeight)
   if(!side)return
   // During a format transition only the preview changes size. Keep export
   // coordinates in the destination frame and avoid starting a render per tick.
   if(device&&area.hasAttribute('data-reframing')){
    if(view.current)canvas.style.translate=view.current.x*side+'px '+view.current.y*side+'px'
    return
   }
   if(position)apply(position.scale,position.x*side,position.y*side,0,true)
   else apply(scale,x,y)
  }
  const resize=new ResizeObserver(resizeFrame)
  resize.observe(area)
  if(!device){
   area.addEventListener('touchstart',begin)
   area.addEventListener('touchmove',move,{passive:false})
   area.addEventListener('touchend',begin)
   area.addEventListener('touchcancel',begin)
  }
  return ()=>{
   resize.disconnect()
   pan.current=null
   area.removeEventListener('touchstart',begin)
   area.removeEventListener('touchmove',move)
   area.removeEventListener('touchend',begin)
   area.removeEventListener('touchcancel',begin)
   apply(1,0,0)
   toggle.current=null
  }
 },[enabled,stage,hero,dismiss,device,initialView])
 return [zoomed,value=>toggle.current?.(value),frame,view,pan]
}
