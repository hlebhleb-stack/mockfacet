import {memo} from 'react'
import {GlassLayer} from './vendor/liquid-glass/glass-layer'

// The browser blurs the live backdrop. The lens only draws the animated
// silhouette, bridges and highlights, without reading any page pixels.
const optics={tintColor:'#efeff4',shadow:.26,rim:.45,inner:.54,reflection:.65}
const flatOptics={...optics,shadow:0}
export const Glass=memo(function Glass({still=false,fixedContent=false,shadow=true}){
 return <GlassLayer material="matte" tint={.72} optics={shadow?optics:flatOptics}
  fixedContent={fixedContent} swell={!still} pull={false}/>
})
