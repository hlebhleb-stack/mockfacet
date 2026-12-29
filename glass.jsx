import {useDark} from './theme'
import {memo} from 'react'
import {GlassLayer} from './vendor/liquid-glass/glass-layer'

// The browser blurs the live backdrop. The lens only draws the animated
// silhouette, bridges and highlights, without reading any page pixels.
const optics={tintColor:'#efeff4',shadow:.26,rim:.45,inner:.54,reflection:.65}
const flatOptics={...optics,shadow:0}
const night={...optics,tintColor:'#292a31',rim:.22,inner:.26,reflection:.28}
const nightFlat={...night,shadow:0}
export const Glass=memo(function Glass({still=false,fixedContent=false,shadow=true}){
 const dark=useDark()
 return <GlassLayer material="matte" tint={dark?.87:.72} optics={dark?(shadow?night:nightFlat):(shadow?optics:flatOptics)}
  fixedContent={fixedContent} swell={!still} pull={false}/>
})
