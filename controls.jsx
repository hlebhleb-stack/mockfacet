import {useLayoutEffect,useRef} from 'react'
import {LayoutGrid,Sun,Moon} from 'lucide-react'
import {finishes} from './devices.mjs'
import {lightingFor} from './lighting.mjs'
import {Glass} from './glass'
import {DarkSide} from './dark-side'

import {useDark,toggleTheme} from './theme'
export function ThemeButton({menu=false}){
 const dark=useDark(),label=dark?'Light mode':'Dark mode',icon=dark?<Sun/>:<Moon/>
 return menu?<button onClick={toggleTheme}>{icon}{label}</button>:
  <Button className="theme-toggle" aria-label={label} title={label} icon={icon} onClick={toggleTheme}/>
}

export function Lighting({scene,onChange}){
 const pair=lightingFor(scene.id)
 const dark=scene.id===pair.dark
 return <DarkSide data-glass-host="" layer={<Glass/>} duration={360} className="frost action lighting" data-icon="only" toggled={dark}
  aria-label="Night lighting" title={dark?'Switch to light':'Switch to dark'}
  onClick={()=>onChange(dark?pair.light:pair.dark)}/>
}

export function Button({icon,className='',children,...props}){
 return <button type="button" data-glass-host="" className={'frost action '+className} data-icon={icon&&!children?'only':undefined} {...props}>
  <Glass/>{icon}{children}
 </button>
}

export function BackButton({label,onClick}){
 return <Button className="back" aria-label={label} title="Catalog" onClick={onClick} icon={<LayoutGrid aria-hidden="true"/>}/>
}

export function Slider({min,max,value,onValueChange,...props}){
 return <input type="range" className="slider" min={min} max={max} value={value}
  style={{'--progress':100*(value-min)/(max-min)+'%'}}
  onChange={event=>onValueChange(event.currentTarget.valueAsNumber)} {...props}/>
}

const directions=['Top','Top right','Right','Bottom right','Bottom','Bottom left','Left','Top left']
export function LightDial({value,onChange}){
 const side=directions[Math.round(value/45)%8]
 const dial=useRef(null),angle=useRef(value)
 useLayoutEffect(()=>{
  // Crossing north should only travel a few degrees, including during Reset.
  angle.current=value+360*Math.round((angle.current-value)/360)
  dial.current.style.setProperty('--angle',angle.current+'deg')
 },[value])
 function point(e){
  const rect=e.currentTarget.getBoundingClientRect()
  const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
  if(Math.hypot(x,y)<5)return
  const degrees=Math.atan2(x,-y)*180/Math.PI
  const snap=Math.round(degrees/45)*45
  onChange(((Math.abs(degrees-snap)<4?snap:Math.round(degrees))+360)%360)
 }
 function key(e){
  const step=e.shiftKey?1:15
  const change={ArrowUp:step,ArrowRight:step,ArrowDown:-step,ArrowLeft:-step,PageUp:45,PageDown:-45}
  if(e.key==='Home')onChange(0)
  else if(e.key==='End')onChange(359)
  else if(e.key in change)onChange((value+change[e.key]+360)%360)
  else return
  e.preventDefault()
 }
 return <div className="light-direction">
  Light direction
  <span aria-hidden="true">{value}°</span>
  <div className="light-dial" role="slider" aria-label="Light direction" tabIndex={0}
   aria-valuemin={0} aria-valuemax={359} aria-valuenow={value} aria-valuetext={side+', '+value+'°'}
   ref={dial} onKeyDown={key}
   onPointerDown={e=>{
    if(!e.isPrimary||e.button!==0)return
    e.currentTarget.setPointerCapture(e.pointerId)
    point(e)
   }}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))point(e)}}>
   <Sun aria-hidden="true"/>
  </div>
 </div>
}

export function Finishes({device,value,onChange,group}){
 return <div className="finishes" role="radiogroup" aria-label="iPhone color">
  {Object.entries(finishes[device]).map(([name,color])=><label key={name} title={name} style={{'--swatch':color}}>
   <input type="radio" name={group} value={name} aria-label={name}
    checked={value===name} onChange={()=>onChange(device,name)}/>
   <span/>
  </label>)}
 </div>
}
