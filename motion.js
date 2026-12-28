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

// Start a reversal at the currently painted pose, even on a second tap
// before the first frame. Keep the naming field stationary for iOS selection.
const transitions=new WeakMap()
export function animateSurface(node,opening){
 const previous=transitions.get(node)
 const still=node.matches('[data-naming],.drop,.policy')
 const shown={opacity:1},hidden={opacity:0}
 if(!still){
  Object.assign(shown,{translate:'0px 0px',scale:'1'})
  Object.assign(hidden,{translate:opening?'0px 14px':'0px 9px',scale:opening?'.94':'.965'})
 }
 let from=opening?hidden:shown
 if(previous){
  const style=getComputedStyle(node)
  from=Object.fromEntries(Object.keys(shown).map(key=>[key,style[key]]))
  previous.cancel()
  transitions.delete(node)
 }
 if(reduced.matches||!node.animate)return
 const animation=node.animate([from,opening?shown:hidden],{
  duration:opening?380:265,easing:opening?'cubic-bezier(.22,.72,.21,1)':'cubic-bezier(.36,0,.32,1)',
  fill:opening?'backwards':'both'
 })
 transitions.set(node,animation)
 animation.addEventListener('finish',()=>{
  if(transitions.get(node)===animation)transitions.delete(node)
 })
 return animation
}

export function usePanel(active){
 const [present,setPresent]=useState(false)
 const ref=useRef(null)
 useLayoutEffect(()=>{
  if(!ref.current)return
  const animation=animateSurface(ref.current,active)
  if(active)setPresent(true)
  else if(animation)animation.onfinish=()=>setPresent(false)
  else setPresent(false)
  return ()=>{if(animation)animation.onfinish=null}
 },[active])
 return active||present?ref:null
}

// A modal can stay open while loading the library or confirming deletion.
// Measure its natural height again after each change, including interruptions.
export function useDialogHeight(ref,content){
 const last=useRef()
 useLayoutEffect(()=>{
  const node=ref.current
  if(!node?.open||node.matches('[data-closing],[data-naming]')){
   last.current=null
   return
  }
  const previous=last.current
  const running=previous?.animation?.playState==='running'
  const from=running?node.offsetHeight:previous?.height
  previous?.animation?.cancel()
  const height=node.offsetHeight
  const animation=from&&height!==from?play(node,[{height:from+'px'},{height:height+'px'}],310):null
  last.current={height,animation}
 },[ref,content])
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
const frameEase='cubic-bezier(.28,.06,.18,1)'
// On desktop the controls move from inside the shot to outside it in portrait.
// Measure before the format click so the closing menu travels with its trigger.
export function useFormatMotion(stage){
 const positions=useRef(null)
 useLayoutEffect(()=>{
  const saved=positions.current
  if(!saved)return
  positions.current=null
  for(const [node,rect] of saved){
   if(!node.isConnected)continue
   for(const a of node.getAnimations())if(a.id==='frame-control')a.cancel()
   const next=node.getBoundingClientRect()
   const x=rect.right-next.right,y=rect.top-next.top
   if(Math.abs(x)+Math.abs(y)<1)continue
   const animation=play(node,[{translate:x+'px '+y+'px'},{translate:'0px 0px'}],460,frameEase)
   if(animation)animation.id='frame-control'
  }
 })
 return ()=>{
  const board=stage.current.closest('.artboard')
  if(reduced.matches||getComputedStyle(board).display==='contents')return
  positions.current=Array.from(board.querySelectorAll('header > *,footer > *'),node=>[node,node.getBoundingClientRect()])
 }
}
export function usePreviewMotion(hero,expanded,panel,cropped,device,aspect,pan,timeline){
 const current=useRef(),box=useRef(),moving=useRef(),outgoing=useRef()
 const layout=useRef()
 // Match the exact previously visible rectangle on expand, collapse and mobile adjustment.
 useLayoutEffect(()=>{
  // Move the entire 3D frame, including the animated background and sharp
  // zoom layer. Reversals start at the rectangle visible mid-transition.
  const el=hero.current.parentElement
  const last=layout.current
  const progress=last?.animation.effect.getComputedTiming().progress
  let previous=box.current
  if(last&&progress!=null){
   previous=Object.fromEntries(['x','y','width','height'].map(key=>
    [key,last.from[key]+(last.to[key]-last.from[key])*progress]))
  }
  last?.animation.cancel()
  delete el.dataset.reframing
  layout.current=null
  const next=el.getBoundingClientRect()
  if(device&&last?.reframe)pan.current?.resize()
  if(previous?.width&&next.width&&current.current&&(!current.current.sc.photo)===device&&!reduced.matches){
   const dx=previous.x+previous.width/2-next.x-next.width/2
   const dy=previous.y+previous.height/2-next.y-next.height/2
   const sx=previous.width/next.width,sy=previous.height/next.height
   if(Math.abs(dx)+Math.abs(dy)>.5||Math.abs(sx-1)+Math.abs(sy-1)>.002){
    // Equal ratios can move on the compositor. For a different crop, animate
    // the frame itself so the square 3D camera never stretches with the edges.
    const reframe=Math.abs(sx-sy)>.002
    const start='translate('+dx+'px,'+dy+'px)'
    const animation=reframe?play(el,[
     {width:previous.width+'px',height:previous.height+'px',transform:start},
     {width:next.width+'px',height:next.height+'px',transform:'none'}
    ],460,frameEase):play(el,[
     {transform:start+' scale('+sx+')'},{transform:'none'}
    ],360)
    if(animation){
     if(reframe)el.dataset.reframing=''
     layout.current={animation,from:previous,to:next,reframe}
     animation.onfinish=()=>{
      if(layout.current?.animation!==animation)return
      layout.current=null
      delete el.dataset.reframing
      if(device&&reframe)pan.current?.resize()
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
 },[expanded,panel,cropped,device,aspect,pan,timeline])
 return function display(frame,{sc,input,aspect,direction,lightweight,finish,rotation},draw){
  const before=current.current,el=hero.current,device=!sc.photo
  const changed=el.dataset.frame&&before&&(before.sc!==sc||before.input!==input||(!device&&before.aspect!==aspect))
  const delta=changed&&sc!==before.sc?direction*12:0
  const lighting=changed&&sc!==before.sc&&baseId(sc.id)===baseId(before.sc.id)&&aspect===before.aspect&&input===before.input
  const recrop=changed&&!device&&before.sc===sc&&before.aspect!==aspect
  if(changed){
   const previous=outgoing.current
   // Keep both crops inside the same changing frame until the new shot is ready.
   outgoing.current=fadeAway(el,{rect:recrop?null:el.getBoundingClientRect(),offset:-delta,previous,lighting})
   if(recrop&&outgoing.current)outgoing.current.className='previous-crop'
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
   if(!layout.current)box.current=el.parentElement.getBoundingClientRect()
   const cross=before&&sc.photo&&before.sc.photo&&aspect===before.aspect
   if(!lighting&&!recrop)moving.current=play(el,[{opacity:cross?1:0,transform:'translateX('+delta+'px) scale('+(cross?1:.988)+')'},
    {opacity:1,transform:'none'}],235)
  }
  el.dataset.engine=device?(frame.gpu?'webgl':'software'):'scene'
  el.dataset.frame=sc.id
  current.current={sc,input,aspect,lightweight,finish,rotation}
 }
}
