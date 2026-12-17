import {baseId} from './lighting.mjs'
import {useLayoutEffect,useRef,useState} from 'react'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.2,.8,.25,1)'
function play(node,frames,duration,easing=ease){
 if(reduced.matches||!node.animate)return
 return node.animate(frames,{duration,easing})
}

export function fillHeart(icon,saving){
 const from=getComputedStyle(icon).clipPath
 for(const animation of icon.getAnimations())animation.cancel()
 return play(icon,[
  {clipPath:from},
  {clipPath:saving?'inset(0% 0 0)':'inset(100% 0 0)'}
 ],saving?240:190,'cubic-bezier(.33,0,.2,1)')
}

// Reverse the same animation on a quick second tap. The outgoing sheet stays
// mounted but inert, and its grid row is free for the next panel immediately.
export function usePanel(active){
 const [present,setPresent]=useState(false)
 const ref=useRef(null),motion=useRef(null)
 useLayoutEffect(()=>{
  const node=ref.current
  if(active)setPresent(true)
  if(!node||reduced.matches||!node.animate||(!active&&!motion.current?.currentTime)){
   motion.current?.cancel()
   motion.current=null
   if(!active)setPresent(false)
   return
  }
  if(motion.current?.effect.target!==node){
   motion.current=node.animate([
    {opacity:0,transform:'translateY(12px) scale(.955)'},
    {opacity:1,transform:'none'}
   ],{duration:340,easing:'cubic-bezier(.3,0,.18,1)',fill:'both'})
  }
  const animation=motion.current
  animation.playbackRate=active?1:-1.4
  animation.onfinish=()=>{
   if(active)return
   motion.current=null
   setPresent(false)
  }
  animation.play()
  return ()=>{animation.onfinish=null}
 },[active])
 return active||present?ref:null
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
// Follow the swatch's easing, allowing for the frame rendered after selection.
const finishTiming={duration:260,easing:'cubic-bezier(.25,.55,.25,1)'}
// All four tiny product shots stay decoded. Start from the visible blend
// even on a fast reversal, and never wait for an <img> src replacement.
export function showCover(node){
 if(!node?.complete||!node.naturalWidth||node.hasAttribute('data-current'))return
 const group=node.parentElement
 const animate=group.querySelector('[data-current]')&&!reduced.matches&&node.animate
 const images=Array.from(group.children)
 const from=animate&&images.map(img=>Number(getComputedStyle(img).opacity))
 images.forEach((img,i)=>{
  const opacity=Number(img===node)
  img.toggleAttribute('data-current',!!opacity)
  for(const a of img.getAnimations())if(a.id==='finish')a.cancel()
  if(animate&&from[i]!==opacity)img.animate([{opacity:from[i]},{opacity}],{...finishTiming,id:'finish'})
 })
}
export function fadeFinish(node){
 const previous=node.parentElement.querySelector('.finish-fade')
 if(reduced.matches||!node.animate){
  previous?.remove()
  return
 }
 const copy=copyPixels(node)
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
 const fade=copy.animate([{opacity:1},{opacity:0}],finishTiming)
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
 if(lighting&&previous?.isConnected&&previous.dataset.light!==undefined){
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
export function usePreviewMotion(hero,expanded,panel,cropped,device,aspect){
 const current=useRef(),box=useRef(),moving=useRef(),outgoing=useRef()
 const layout=useRef()
 // Match the exact previously visible rectangle on expand, collapse and mobile adjustment.
 useLayoutEffect(()=>{
  // Move the entire 3D frame, including the animated background and sharp
  // zoom layer. Reversals start at the rectangle visible mid-transition.
  const el=device?hero.current.parentElement:hero.current
  const last=layout.current
  const progress=last?.animation.effect.getComputedTiming().progress
  let previous=box.current
  if(last&&progress!=null){
   previous=Object.fromEntries(['x','y','width','height'].map(key=>
    [key,last.from[key]+(last.to[key]-last.from[key])*progress]))
  }
  last?.animation.cancel()
  layout.current=null
  const next=el.getBoundingClientRect()
  if(previous?.width&&next.width&&current.current&&(!current.current.sc.photo)===device&&!reduced.matches){
   const dx=previous.x+previous.width/2-next.x-next.width/2
   const dy=previous.y+previous.height/2-next.y-next.height/2
   const scale=device?Math.min(previous.width,previous.height)/Math.min(next.width,next.height):previous.width/next.width
   if(Math.abs(dx)+Math.abs(dy)>.5||Math.abs(scale-1)>.001){
    const radius=getComputedStyle(el).borderRadius
    const animation=play(el,[{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',borderRadius:expanded?'20px':radius},
     {transform:'none',borderRadius:radius}],340)
    if(animation){
     layout.current={animation,from:previous,to:next}
     animation.onfinish=()=>{
      if(layout.current?.animation!==animation)return
      layout.current=null
      box.current=el.getBoundingClientRect()
     }
    }
   }
  }
  box.current=next
  const observer=new ResizeObserver(()=>{
   // Canvas sizing and the entrance animation can land in the same frame.
   // Its temporary scale must never become the next panel's starting size.
   if(layout.current?.animation.playState!=='running'&&moving.current?.playState!=='running')box.current=el.getBoundingClientRect()
  })
  observer.observe(el)
  return ()=>observer.disconnect()
 },[expanded,panel,cropped,device,aspect])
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
  if(!el.parentElement.querySelector('.detail:not([hidden])')){
   if(device&&el.dataset.frame&&!changed&&before?.rotation===rotation&&before.finish!==finish){
    fadeFinish(el)
   }else el.parentElement.querySelector('.finish-fade')?.remove()
  }
  draw(el,frame)
  if(!el.dataset.frame||!before||changed){
   if(!layout.current)box.current=(device?el.parentElement:el).getBoundingClientRect()
   const cross=before&&sc.photo&&before.sc.photo&&aspect===before.aspect
   if(!lighting)moving.current=play(el,[{opacity:cross?1:0,transform:'translateX('+delta+'px) scale('+(cross?1:.988)+')'},
    {opacity:1,transform:'none'}],235)
  }
  el.dataset.engine=device?(frame.gpu?'webgl':'software'):'scene'
  el.dataset.frame=sc.id
  current.current={sc,input,aspect,lightweight,finish,rotation}
 }
}
