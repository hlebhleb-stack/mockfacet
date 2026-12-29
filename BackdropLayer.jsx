import {useLayoutEffect,useRef} from 'react'
import {isStudio} from './studio-floor'
import {paintBackdrop} from './backdrop.js'

export const backgrounds={transparent:'Transparent',horizon:'Horizon',pearl:'Pearl',graphite:'Graphite'}

// Preserve existing projects without offering retired presets for new ones.
export const savedBackgrounds={...backgrounds,drift:'Drift',ember:'Ember'}

export function Swatch({value}){
 return value==='transparent'?<i aria-hidden="true" data-swatch={value}/>:<Backdrop value={value} size={64}/>
}

export function Backdrop({value,video,time,size=768,paused=false,hero,view,aspect,orbit,lightAngle}){
 const canvas=useRef(null),current=useRef(null)
 const camera=useRef()
 const studio=isStudio(value)?hero:null
 useLayoutEffect(()=>{
  camera.current={scale:1,x:0,y:0,...view,aspect,orbit,lightAngle}
  if(studio)hero.current?.dispatchEvent(new Event('paint'))
 },[studio,view,aspect,orbit,lightAngle])
 useLayoutEffect(()=>{
  if(value==='transparent'){current.current=null;return}
  const node=canvas.current
  const ctx=node.getContext('2d',{alpha:false})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  // Capture the visible blend when switching, even halfway through a fade.
  let previous
  if(!reduced.matches&&current.current&&current.current!==value){
   previous=Object.assign(document.createElement('canvas'),{width:size,height:size})
   previous.getContext('2d').drawImage(node,0,0)
  }
  current.current=value
  const start=performance.now(),offset=time?.current??start/1000
  const interval=1000/(size<100?30:60)
  let id,next=0,visible=true
  function draw(now){
   const elapsed=Math.max(0,now-start)
   const f=reduced.matches||!previous?1:Math.min(1,elapsed/620)
   if(now>=next-1||f===1&&previous){
    // Keep a steady cadence even when one animation frame arrives late.
    next=next&&now-next<interval?next+interval:now+interval
    const seconds=video?video.currentTime:offset+(paused?0:elapsed/1000)
    if(time)time.current=seconds
    paintBackdrop(ctx,seconds,value,hero?.current,camera.current,camera.current.orbit,camera.current.lightAngle)
    if(f<1){
     ctx.globalAlpha=1-f*f*(3-2*f)
     ctx.drawImage(previous,0,0)
     ctx.globalAlpha=1
    }else previous=null
   }
   if(visible&&(f<1||(time||!reduced.matches)&&!paused&&!video?.paused))id=requestAnimationFrame(draw)
  }
  function refresh(){
   camera.current.dirty=true
   cancelAnimationFrame(id)
   next=0
   draw(performance.now())
  }
  const observer=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting
   if(visible)refresh()
   else cancelAnimationFrame(id)
  })
  const source=studio?.current
  source?.addEventListener('paint',refresh)
  observer.observe(node)
  refresh()
  reduced.addEventListener('change',refresh)
  video?.addEventListener('play',refresh)
  video?.addEventListener('seeked',refresh)
  return ()=>{
   source?.removeEventListener('paint',refresh)
   observer.disconnect()
   cancelAnimationFrame(id)
   reduced.removeEventListener('change',refresh)
   video?.removeEventListener('play',refresh)
   video?.removeEventListener('seeked',refresh)
  }
 },[value,video,time,size,paused,studio])
 return <canvas aria-hidden="true" className={size<100?'swatch':'backdrop'} data-swatch={size<100?value:undefined} ref={canvas} width={size} height={size}/>
}
