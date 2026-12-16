import {memo,useLayoutEffect,useRef} from 'react'
import {GlassLayer} from './vendor/liquid-glass/glass-layer'

// The engine batches these invalidations into its next frame. Only visit
// surfaces that can see the changed preview, never the entire document.
const compactBar=matchMedia('(max-width:999px)')
export function resampleGlass(root,area,fade){
 if(!root)return
 // The compact toolbar has its own opaque white background.
 if(compactBar.matches&&root.classList.contains('catalog-bar'))return
 for(const node of root.querySelectorAll('[data-glass-ready]')){
  if(node.closest('[inert]'))continue
  const box=node.getBoundingClientRect()
  if(!box.width||box.bottom<=0||box.top>=innerHeight)continue
  if(area&&(box.bottom<area.top||box.top>area.bottom||box.right<area.left||box.left>area.right))continue
  node.dispatchEvent(new CustomEvent('glass-refresh',{detail:fade}))
 }
}

export function previewChanged(source,fade){
 const card=source.closest('.entry')
 if(!card)return
 const area=card.getBoundingClientRect()
 if(area.bottom<=0||area.top>=innerHeight)return
 resampleGlass(card,null,fade)
 if(compactBar.matches)return
 const bar=card.closest('.catalog').querySelector('.catalog-bar')
 if(area.top<bar.getBoundingClientRect().bottom)resampleGlass(bar,area,fade)
}

// Keep refraction and rim lighting. Mirroring the surrounding page adds a
// second DOM snapshot, pixel readback and cross-fade for every control.
const optics={tintColor:'#fafafe',shadow:.35,mirror:0,refraction:1.15,frostEdge:.45,rim:.78}
const flatOptics={...optics,shadow:0}
const skip='[data-glass-host],.filter-menu,.popup,.account-dialog'
// Local controls move together with their backdrop. They don't need to
// capture the sticky navigation, other cards or an entire editor on scroll.
const backdrop='.entry,.artboard,.social-links,.empty'
export const Glass=memo(function Glass({still=false,fixedContent=false,shadow=true}){
 return <GlassLayer optics={shadow?optics:flatOptics} backdrop={backdrop} fixedContent={fixedContent} except={skip} blur={7} tint={.53} swell={!still} pull={false}/>
})

// Keep the shader's overscan out of the scrollable area on short screens.
export const PanelGlass=memo(function PanelGlass(){
 const surface=useRef(null)
 useLayoutEffect(()=>{
  const node=surface.current,panel=node.parentElement
  const follow=()=>{node.style.translate='0 '+panel.scrollTop+'px'}
  follow()
  panel.addEventListener('scroll',follow,{passive:true})
  return ()=>panel.removeEventListener('scroll',follow)
 },[])
 return <div ref={surface} className="panel-glass" data-glass-host="" aria-hidden="true">
  <GlassLayer optics={optics} blur={17} tint={.72} swell={false} pull={false} except={skip}/>
 </div>
})
