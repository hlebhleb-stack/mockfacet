import {useEffect} from 'react'

const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
const wrap=degrees=>degrees-360*Math.floor((degrees+180)/360)

// Everything lives on the stage so scrolling in the catalog and panels stays native.
export function useRotation(stage,enabled,turn,view,pan,moving,cameraMode){
 useEffect(()=>{
  if(!enabled)return
  const node=stage.current,points=new Map()
  let center,scale,action,gesture,wheelEnd
  function stopPan(){
   clearTimeout(wheelEnd)
   delete node.dataset.panning
   pan.current?.end()
  }
  function drag(e,dx,dy){
   if(!node.hasAttribute('data-panning'))node.dataset.panning=''
   pan.current?.move(dx,dy,e.altKey?0:e.pointerType==='touch'?7:5)
  }
  function tilt(delta){
   if(cameraMode)return
   if(Number.isFinite(delta)&&delta)turn(([x,y,z])=>[x,y,wrap(z+delta)])
  }
  function down(e){
   if(e.button!==0||points.size>=2||e.target.closest('button'))return
   if(!points.size){
    stopPan()
    const box=node.getBoundingClientRect()
    center={x:box.left+box.width/2,y:box.top+box.height/2}
    scale=210/Math.max(240,Math.min(box.width,box.height))/Math.sqrt(Math.max(1,view.current?.scale??1))
   }
   points.set(e.pointerId,{x:e.clientX,y:e.clientY})
   node.setPointerCapture(e.pointerId)
   action=moving||e.shiftKey||points.size===2&&view.current?'pan':null
   if(action==='pan')node.dataset.panning=''
   gesture=null
  }
  function move(e){
   const from=points.get(e.pointerId)
   if(!from)return
   const next={x:e.clientX,y:e.clientY}
   if(points.size===2){
    const [a,b]=points.values()
    const anchor=from===a?b:a
    points.set(e.pointerId,next)
    if(action==='pan'||view.current){
     drag(e,(next.x-from.x)/2,(next.y-from.y)/2)
     return
    }
    if(Math.hypot(anchor.x-from.x,anchor.y-from.y)>12)
     tilt(wrap(angle(anchor,next)-angle(anchor,from)))
    return
   }
   const dx=next.x-from.x,dy=next.y-from.y
   const x=from.x-center.x,y=from.y-center.y
   const radius=Math.hypot(x,y)
   // Decide once per drag. A swipe across the phone still rotates it in 3D,
   // while tracing an arc at its ends turns it in the plane of the screen.
   if(!action){
    const travel=Math.hypot(dx,dy)
    if(travel<3)return
    action=!cameraMode&&radius*scale>61&&Math.abs(dx*x+dy*y)<.45*radius*travel?'tilt':'orbit'
   }
   points.set(e.pointerId,next)
   if(action==='pan')drag(e,dx,dy)
   else if(action==='orbit')turn(([a,b,c])=>[a+dx*scale,b+dy*scale,c])
   else if(radius>18)tilt(wrap(angle(center,next)-angle(center,from)))
  }
  function up(e){
   if(points.delete(e.pointerId)&&!points.size){action=null;stopPan()}
  }
  function wheel(e){
   if(e.ctrlKey||e.metaKey||gesture!==null||points.size)return
   e.preventDefault()
   const unit=e.deltaMode===1?16:e.deltaMode===2?node.clientHeight:1
   if(moving||cameraMode){
    drag(e,-e.deltaX*unit,-e.deltaY*unit)
    clearTimeout(wheelEnd)
    wheelEnd=setTimeout(stopPan,160)
    return
   }
   tilt((Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX)*unit*.25)
  }
  // Safari sends a native rotation gesture for Mac trackpads. Touchscreens
  // already supply both pointers, so never apply the same twist twice.
  function nativeTwist(e){
   if(points.size||!Number.isFinite(e.rotation))return
   if(e.type==='gesturestart')gesture=e.rotation
   if(gesture===null)return
   e.preventDefault()
   if(e.type==='gesturechange')tilt(wrap(e.rotation-gesture))
   gesture=e.type==='gestureend'?null:e.rotation
  }
  gesture=null
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,
   lostpointercapture:up,wheel,gesturestart:nativeTwist,gesturechange:nativeTwist,gestureend:nativeTwist}
  for(const [name,fn] of Object.entries(events))node.addEventListener(name,fn,{passive:false})
  return ()=>{
   stopPan()
   for(const [name,fn] of Object.entries(events))node.removeEventListener(name,fn)
  }
 },[stage,enabled,turn,view,pan,moving,cameraMode])
}
