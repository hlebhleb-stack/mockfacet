import {useLayoutEffect,useRef} from 'react'
import {paintBackdrop} from './backdrop.js'

export const backgrounds={transparent:'Transparent',dark:'Dark',light:'Light gray'}

export function Swatch({value}){
 return value==='transparent'?<i aria-hidden="true" data-swatch={value}/>:<Backdrop value={value} size={64}/>
}

export function Backdrop({value,video,time,size=768,paused=false}){
 const canvas=useRef(null),tone=useRef(null)
 useLayoutEffect(()=>{
  if(value==='transparent'){tone.current=null;return}
  const node=canvas.current
  const ctx=node.getContext('2d',{alpha:false})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const to=Number(value==='light'),from=tone.current??to
  const start=performance.now(),offset=time?.current??start/1000
  let id,last=-Infinity,visible=true
  function draw(now){
   const elapsed=Math.max(0,now-start)
   const f=reduced.matches?1:Math.min(1,elapsed/480)
   if(now-last>=1000/(size<100?30:60)-1||f===1&&tone.current!==to){
    last=now
    tone.current=from+(to-from)*f*f*(3-2*f)
    const seconds=video?video.currentTime:offset+(paused?0:elapsed/1000)
    if(time)time.current=seconds
    paintBackdrop(ctx,tone.current,seconds)
   }
   if(visible&&(f<1||((time||!reduced.matches)&&!paused&&!video?.paused)))id=requestAnimationFrame(draw)
  }
  function refresh(){
   cancelAnimationFrame(id)
   last=-Infinity
   draw(performance.now())
  }
  const observer=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting
   if(visible)refresh()
   else cancelAnimationFrame(id)
  })
  observer.observe(node)
  refresh()
  reduced.addEventListener('change',refresh)
  video?.addEventListener('play',refresh)
  video?.addEventListener('seeked',refresh)
  return ()=>{
   observer.disconnect()
   cancelAnimationFrame(id)
   reduced.removeEventListener('change',refresh)
   video?.removeEventListener('play',refresh)
   video?.removeEventListener('seeked',refresh)
  }
 },[value,video,time,size,paused])
 return <canvas aria-hidden="true" className={size<100?'swatch':'backdrop'} data-swatch={size<100?value:undefined} ref={canvas} width={size} height={size}/>
}
