import {ChevronLeft} from 'lucide-react'
import {lightingFor} from './lighting.mjs'
import {Glass} from './glass'
import {DarkSide} from './dark-side'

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
 return <Button className="back" aria-label={label} title="Catalog" onClick={onClick} icon={<ChevronLeft aria-hidden="true"/>}/>
}

export function Slider({min,max,value,onValueChange,...props}){
 return <input type="range" className="slider" min={min} max={max} value={value}
  style={{'--progress':100*(value-min)/(max-min)+'%'}}
  onChange={event=>onValueChange(event.currentTarget.valueAsNumber)} {...props}/>
}

const finishes={Silver:'#d4d4d2',Black:'#262629',Glacier:'#a8b8ce',Burgundy:'#542a32'}
export function Finishes({value,onChange,group}){
 return <div className="finishes" role="radiogroup" aria-label="iPhone color">
  {Object.entries(finishes).map(([name,color])=><label key={name} title={name} style={{'--swatch':color}}>
   <input type="radio" name={group} value={name} aria-label={name}
    checked={value===name} onChange={()=>onChange(name)}/>
   <span/>
  </label>)}
 </div>
}
