import {resampleGlass} from './glass'
import {baseId} from './lighting.mjs'
import {useLayoutEffect,useRef,useState} from 'react'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.2,.8,.25,1)'
function play(node,frames,duration){
 if(reduced.matches||!node.animate)return
 return node.animate(frames,{duration,easing:ease})
}

// Keep the closing glass mounted briefly, without holding focus or intercepting clicks.
export function usePanel(active){
 const [present,setPresent]=useState(false)
 useLayoutEffect(()=>{
  if(active){setPresent(true);return}
  if(!present)return
  if(reduced.matches){setPresent(false);return}
  const timer=setTimeout(()=>setPresent(false),145)
  return ()=>clearTimeout(timer)
 },[active,present])
 return active||present
}
export function useRail(position,mode,expanded,catalog){
 const strip=useRef()
 useLayoutEffect(()=>{
  const bar=strip.current
  if(!bar)return
  const marker=bar.querySelector('.marker')
  const button=bar.querySelector('[aria-pressed=true]')
  function align(){
   if(!button?.offsetWidth)return
   marker.style.width=button.offsetWidth+8+'px'
   marker.style.height=button.offsetHeight+8+'px'
   marker.style.transform='translate3d('+(button.offsetLeft-4)+'px,'+(button.offsetTop-4)+'px,0)'
   marker.hidden=false
  }
  align()
  const watch=new ResizeObserver(align)
  watch.observe(bar)
  return ()=>watch.disconnect()
 },[position,mode,expanded,catalog])
 return strip
}
function copyPixels(node){
 const copy=document.createElement('canvas')
 copy.width=node.naturalWidth||node.width
 copy.height=node.naturalHeight||node.height
 copy.getContext('2d').drawImage(node,0,0)
 return copy
}
// The cover <img> has already changed by load time. Keep its last decoded
// pixels, while rendered canvases can be copied just before the next draw.
const covers=new WeakMap()
export function fadeFinish(node){
 const image=node instanceof HTMLImageElement
 const previous=node.parentElement.querySelector('.finish-fade')
 if(reduced.matches||!node.animate){
  previous?.remove()
  covers.delete(node)
  return
 }
 const copy=image?covers.get(node):copyPixels(node)
 if(image)covers.set(node,copyPixels(node))
 if(!copy)return
 if(previous){
  const ctx=copy.getContext('2d')
  ctx.globalAlpha=Number(getComputedStyle(previous).opacity)
  ctx.drawImage(previous,0,0,copy.width,copy.height)
  previous.remove()
 }
 copy.className='finish-fade'
 copy.dataset.ready='true'
 copy.setAttribute('aria-hidden','true')
 copy.style.scale=node.style.scale
 copy.style.translate=node.style.translate
 node.after(copy)
 const fade=copy.animate([{opacity:1},{opacity:0}],{duration:280,easing:'cubic-bezier(.32,0,.2,1)'})
 fade.onfinish=fade.oncancel=()=>copy.remove()
}
function snapshot(node,rect){
 const copy=copyPixels(node)
 if(!rect)copy.dataset.ready="true"
 else{
  const style=getComputedStyle(node)
  Object.assign(copy.style,{position:'fixed',left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',
   height:rect.height+'px',background:style.background,borderRadius:style.borderRadius,clipPath:style.clipPath,pointerEvents:'none'})
 }
 copy.setAttribute('aria-hidden','true')
 node.after(copy)
 return copy
}
function fadeAway(node,{rect,offset=0,previous,lighting=false}){
 if(!node.width||rect?.width===0||reduced.matches||!node.animate)return
 const copy=snapshot(node,rect)
 // Capture the visible blend when the user reverses the light mid-transition.
 if(lighting&&previous?.isConnected&&previous.dataset.light){
  const ctx=copy.getContext('2d')
  ctx.globalAlpha=Number(getComputedStyle(previous).opacity)
  ctx.drawImage(previous,0,0,copy.width,copy.height)
 }
 if(lighting)copy.dataset.light='true'
 const animation=lighting
  ?copy.animate([{opacity:1},{opacity:0}],{duration:360,easing:'cubic-bezier(.32,0,.2,1)'})
  :play(copy,[{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+offset+'px)'}],210)
 animation.onfinish=animation.oncancel=()=>copy.remove()
 return copy
}
export function fadeThumbnail(node,id){
 if(node.dataset.ready&&node.dataset.frame!==String(id)){
  const previous=node.parentNode.querySelector('[data-light]')
  fadeAway(node,{previous,lighting:true})
  previous?.remove()
 }
 node.dataset.frame=id
}
export function usePreviewMotion(hero,expanded,adjusting,cropped){
 const current=useRef(),box=useRef(),moving=useRef(),outgoing=useRef()
 // Match the exact previously visible rectangle on expand, collapse and mobile adjustment.
 useLayoutEffect(()=>{
  const el=hero.current,previous=box.current
  moving.current?.cancel()
  const next=el.getBoundingClientRect()
  if(previous?.width&&next.width&&current.current&&!reduced.matches){
   const dx=previous.x+previous.width/2-next.x-next.width/2
   const dy=previous.y+previous.height/2-next.y-next.height/2
   const scale=previous.width/next.width
   if(Math.abs(dx)+Math.abs(dy)>.5||Math.abs(scale-1)>.001){
    moving.current=play(el,[{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',borderRadius:expanded?'20px':'0px'},
     {transform:'none',borderRadius:getComputedStyle(el).borderRadius}],320)
   }
  }
  box.current=next
  const observer=new ResizeObserver(()=>{
   if(moving.current?.playState!=='running')box.current=el.getBoundingClientRect()
  })
  observer.observe(el)
  return ()=>observer.disconnect()
 },[expanded,adjusting,cropped])
 return function display(frame,{sc,input,aspect,direction,lightweight,finish,rotation},draw){
  const before=current.current,el=hero.current,device=!sc.photo
  const changed=el.dataset.frame&&before&&(before.sc!==sc||before.input!==input||(!device&&before.aspect!==aspect))
  const delta=changed&&sc!==before.sc?direction*12:0
  const lighting=changed&&sc!==before.sc&&baseId(sc.id)===baseId(before.sc.id)&&aspect===before.aspect&&input===before.input
  if(changed){
   const previous=outgoing.current
   outgoing.current=fadeAway(el,{rect:el.getBoundingClientRect(),offset:-delta,previous,lighting})
   previous?.remove()
   moving.current?.cancel()
  }
  el.classList.toggle('transparent',device)
  if(!device&&lightweight&&before&&!changed){
   if(!before.lightweight){
    el.style.width=el.offsetWidth+"px"
    el.style.height=el.offsetHeight+"px"
   }
  }else{el.style.width="";el.style.height=""}
  if(device&&el.dataset.frame&&!changed&&before?.rotation===rotation&&before.finish!==finish){
   fadeFinish(el)
  }else el.parentElement.querySelector('.finish-fade')?.remove()
  draw(el,frame)
  if(!el.dataset.frame||!before||changed){
   box.current=el.getBoundingClientRect()
   const cross=before&&sc.photo&&before.sc.photo&&aspect===before.aspect
   if(!lighting)play(el,[{opacity:cross?1:0,transform:'translateX('+delta+'px) scale('+(cross?1:.988)+')'},
    {opacity:1,transform:'none'}],235)
  }
  if(!lightweight&&(!before||changed||before.lightweight||!el.dataset.frame)){
   const stage=el.closest('.artboard')
   const update=()=>{if(el.isConnected&&el.offsetWidth)resampleGlass(stage)}
   update()
   const fade=outgoing.current?.getAnimations()[0]||el.getAnimations()[0]
   if(fade)fade.finished.then(update,()=>{})
  }
  el.dataset.engine=device?(frame.gpu?'webgl':'software'):'scene'
  el.dataset.frame=sc.id
  current.current={sc,input,aspect,lightweight,finish,rotation}
 }
}
