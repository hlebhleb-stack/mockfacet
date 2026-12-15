import {useEffect,useRef} from 'react'

// As in Glisse, only Chromium supports SVG displacement of an element's
// live backdrop. Other engines can run the same filter on a small image.
const direct=/Chrom(?:e|ium)\//.test(navigator.userAgent)

function followPhotos(canvas){
 const catalog=canvas.closest('.catalog')
 const shelf=catalog.querySelector('.shelf')
 const ctx=canvas.getContext('2d')
 const density=Math.min(2,devicePixelRatio)
 canvas.width=canvas.height=Math.round(44*density)
 ctx.scale(canvas.width/44,canvas.height/44)
 let frame=0
 function schedule(){
  if(!frame)frame=requestAnimationFrame(draw)
 }
 function draw(){
  frame=0
  ctx.clearRect(0,0,44,44)
  const box=canvas.getBoundingClientRect()
  if(!box.width)return
  for(const image of shelf.querySelectorAll('.photo [data-ready="true"]')){
   const rect=image.getBoundingClientRect()
   if(rect.bottom<=box.top||rect.top>=box.bottom||rect.left>=box.right||rect.right<=box.left)continue
   if(image.getAnimations().length)schedule()
   const style=getComputedStyle(image)
   if(style.visibility==='hidden'||style.opacity==='0')continue
   const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height
   const scale=Math.max(rect.width/w,rect.height/h)
   const x=rect.x-box.x+(rect.width-w*scale)/2
   const y=rect.y-box.y+(rect.height-h*scale)/2
   ctx.globalAlpha=Number(style.opacity)
   ctx.drawImage(image,-x/scale,-y/scale,44/scale,44/scale,0,0,44,44)
  }
 }
 const observer=new MutationObserver(schedule)
 observer.observe(shelf,{subtree:true,childList:true,attributes:true,attributeFilter:['data-ready','data-lighting']})
 const resize=new ResizeObserver(schedule)
 resize.observe(shelf)
 catalog.addEventListener('scroll',schedule,{passive:true})
 shelf.addEventListener('transitionrun',schedule)
 return ()=>{
  cancelAnimationFrame(frame)
  observer.disconnect()
  resize.disconnect()
  catalog.removeEventListener('scroll',schedule)
  shelf.removeEventListener('transitionrun',schedule)
 }
}

export function GlassLogo(){
 const surface=useRef(null)
 useEffect(()=>{
  if(surface.current)return followPhotos(surface.current)
 },[])
 return <span aria-hidden="true" className="glass-logo" style={{maskImage:'url('+facetGlass.mask+')'}}>
  {!direct&&<canvas ref={surface}/>}
  <span style={{backgroundImage:'url('+facetGlass.rim+')'}}/>
  <svg width="0" height="0">
   <defs>
    <filter id="facet-lens" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
     <feImage href={facetGlass.map} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="field"/>
     {[1.12,1.06,1].map((factor,i)=><feDisplacementMap key={i} in="SourceGraphic" in2="field"
      xChannelSelector="R" yChannelSelector="G" scale={.30*factor} result={'ray'+i}/>)}
     <feColorMatrix in="ray0" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
     <feColorMatrix in="ray1" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
     <feColorMatrix in="ray2" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/>
     <feBlend in="red" in2="green" mode="screen" result="rg"/>
     <feBlend in="rg" in2="blue" mode="screen"/>
    </filter>
   </defs>
  </svg>
 </span>
}
