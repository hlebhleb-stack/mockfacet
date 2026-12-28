import {useLayoutEffect,useEffect,useRef,useState} from 'react'
import {Pause,Play,Trash2,DiamondPlus,Diamond,Undo2,ChevronDown,ChevronLeft,ChevronRight,Rotate3d,Check} from 'lucide-react'
import {Button} from './controls'
import {usePanel} from './motion'
import {curves,maxKeys,samplePose} from './keyframes.mjs'

const paths={
 'Easy ease':'M2 18 C10 18 10 2 22 2',
 Linear:'M2 18 L22 2',
 'Ease in':'M2 18 Q18 18 22 2',
 'Ease out':'M2 18 Q6 2 22 2',
 Hold:'M2 18 H22 V2'
}
function Curve({name}){
 return <svg viewBox="0 0 24 20" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
function CurvePicker({value,disabled,change}){
 const [open,show]=useState(false)
 const root=useRef(),trigger=useRef(),panel=usePanel(open)
 useEffect(()=>{
  if(!open)return
  const away=e=>{if(!root.current?.contains(e.target))show(false)}
  document.addEventListener('pointerdown',away,true)
  document.addEventListener('focusin',away)
  return ()=>{
   document.removeEventListener('pointerdown',away,true)
   document.removeEventListener('focusin',away)
  }
 },[open])
 function close(){show(false);trigger.current.focus({preventScroll:true})}
 return <div ref={root} className="curve-picker" onKeyDown={e=>{
  if(open&&e.key==='Escape'){e.stopPropagation();close()}
 }}>
  <Button ref={trigger} aria-label="Easing" disabled={disabled} aria-expanded={open} onClick={()=>show(!open)}>
   <Curve name={value}/>{value}<ChevronDown/>
  </Button>
  {panel&&<div ref={panel} className="curve-list frost" inert={!open}>
   {Object.keys(curves).map(name=><button key={name} aria-pressed={value===name} onClick={()=>{change(name);close()}}>
    <Curve name={name}/>{name}{value===name&&<Check/>}
   </button>)}
  </div>}
 </div>
}

export function MotionTrack({track,setTrack,editId,cursor,video,play,capture,apply,disabled}){
 const {keys}=track
 const duration=video?.duration||track.duration
 const [time,setTime]=useState(cursor.current),[running,run]=useState(false)
 const [history,remember]=useState([])
 const drag=useRef(null)
 const [marker,moveMarker]=useState(null)
 function seek(t){cursor.current=t;setTime(t)}
 const current=keys.find(k=>k.t===time)
 const lastEdit=useRef(editId),batch=useRef(null)
 useLayoutEffect(()=>{
  if(lastEdit.current===editId)return
  lastEdit.current=editId
  if(!keys.length||(!current&&keys.length>=maxKeys))return
  stop()
  const now=performance.now()
  const same=batch.current?.time===time&&now-batch.current.at<400
  write({ease:'Easy ease',spin:0,...current,...capture(),t:time},same)
  batch.current={time,at:now}
 },[editId])
 const latest=useRef()
 latest.current=apply
 function stop(){
  run(false)
  if(video)play(false)
 }
 function jump(t){
  batch.current=null
  stop()
  seek(t)
  if(video)video.currentTime=t*duration
  if(keys.length)apply(samplePose(keys,t))
 }
 function togglePlayback(){
  if(running)return stop()
  jump(cursor.current>=1?0:cursor.current)
  run(true)
  if(video)play(true)
 }
 const toggleRef=useRef()
 toggleRef.current=togglePlayback
 useEffect(()=>{
  if(disabled||keys.length<2)return
  function key(e){
   if(e.code!=='Space'||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
   if(document.querySelector('dialog[open],.curve-list:not([inert])')||
      e.target.isContentEditable||e.target.closest('textarea,select,input:not([type=range]):not([type=radio])'))return
   e.preventDefault()
   if(!e.repeat)toggleRef.current()
  }
  window.addEventListener('keydown',key)
  return ()=>window.removeEventListener('keydown',key)
 },[disabled,keys.length])
 useEffect(()=>{
  if(!running)return
  if(disabled){stop();return}
  let id
  const start=performance.now()-cursor.current*duration*1000
  function tick(now){
   const t=video?video.currentTime/duration:(Math.max(0,now-start)/1000/duration)%1
   seek(t)
   latest.current(samplePose(keys,t))
   id=requestAnimationFrame(tick)
  }
  id=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(id)
 },[running,disabled,keys,duration,video])
 function edit(next,merge=false){
  batch.current=null
  if(!merge)remember(old=>[...old.slice(-29),track])
  setTrack(next)
 }
 function move(e,k){
  if(!drag.current||drag.current.key!==k)return
  const {left,width}=e.currentTarget.parentElement.getBoundingClientRect()
  if(Math.abs(e.clientX-drag.current.x)<3&&!marker)return
  const t=Math.round(10000*Math.max(0,Math.min(1,(e.clientX-left)/width)))/10000
  moveMarker({key:k,t})
 }
 function drop(k){
  drag.current=null
  moveMarker(null)
  if(!marker||marker.key!==k||keys.some(item=>item.t===marker.t))return jump(k.t)
  edit({...track,keys:keys.map(item=>item===k?{...k,t:marker.t}:item).sort((a,b)=>a.t-b.t)})
  stop();seek(marker.t);if(video)video.currentTime=marker.t*duration
  apply(k)
 }
 function write(key,merge){
  edit({...track,keys:[...keys.filter(k=>k!==current),key].sort((a,b)=>a.t-b.t)},merge)
 }
 const previous=keys.findLast(k=>k.t<time),next=keys.find(k=>k.t>time)
 const segment=next?(current??previous??keys[0]):previous??current
 function tune(options){
  edit({...track,keys:keys.map(k=>k===segment?{...k,...options}:k)})
 }
 const start=keys[0]?.t??0,end=keys.at(-1)?.t??0
 return <fieldset className="motion-track" disabled={disabled} aria-label="Animation timeline">
  <div className="motion-line">
   <div className="transport" data-glass-group="row">
    <Button icon={<ChevronLeft/>} aria-label="Previous keyframe" disabled={!previous} onClick={()=>jump(previous.t)}/>
    <Button icon={running?<Pause/>:<Play/>} aria-label={running?'Pause animation':'Play animation'} disabled={keys.length<2}
     title={running?'Pause (Space)':'Play (Space)'} aria-keyshortcuts="Space" onClick={togglePlayback}/>
    <Button icon={<ChevronRight/>} aria-label="Next keyframe" disabled={!next} onClick={()=>jump(next.t)}/>
   </div>
   <output>{((marker?.t??time)*duration).toFixed(2)}s</output>
   <span className="total-time">/</span>
   {video?<span>{duration.toFixed(1)}s</span>:<label className="duration-select">{duration}s<ChevronDown/>
    <select aria-label="Duration" disabled={running} value={track.duration}
     onChange={e=>edit({...track,duration:Number(e.target.value)})}>
     {Array.from({length:60},(_,i)=><option key={i} value={i+1}>{i+1}s</option>)}
    </select>
   </label>}
   <div className="key-tools" data-glass-group="row">
    <Button className="add-key" title={current?"Changes are saved to this keyframe automatically":"Add keyframe"} disabled={running||!!current||keys.length>=maxKeys} onClick={()=>{
     stop();write({ease:'Easy ease',spin:0,...current,...capture(),t:time})
    }}>{current?<Diamond/>:<DiamondPlus/>}{current?'Key '+(keys.indexOf(current)+1):'Add key'}</Button>
    <CurvePicker disabled={running||!segment} value={segment?.ease??'Easy ease'} change={ease=>tune({ease})}/>
    <Button disabled={running||!segment} title="Extra turn between keyframes" aria-label="Extra rotation"
     onClick={()=>tune({spin:segment.spin===0?1:segment.spin===1?-1:0})}>
     <Rotate3d/>{segment?.spin===1?'+360°':segment?.spin===-1?'−360°':'0°'}
    </Button>
   </div>
   <div className="key-edit" data-glass-group="row">
    <Button icon={<Trash2/>} aria-label="Delete keyframe" disabled={running||!current} onClick={()=>edit({...track,keys:keys.filter(k=>k!==current)})}/>
    <Button icon={<Undo2/>} aria-label="Undo timeline edit" disabled={running||!history.length} onClick={()=>{
     batch.current=null
     const prior=history.at(-1)
     remember(history.slice(0,-1));setTrack(prior)
     if(prior.keys.length)apply(samplePose(prior.keys,time))
    }}/>
   </div>
  </div>
  <div className="keyline">
   <div className="ruler" aria-hidden="true">
    {Array.from({length:9},(_,i)=><span key={i} style={{left:i*12.5+'%'}}>{+(duration*i/8).toFixed(2)}s</span>)}
   </div>
   <div className="key-channel">
    <i style={{left:start*100+'%',width:(end-start)*100+'%'}}/>
    <b style={{left:time*100+'%'}}/>
   </div>
   <input type="range" min="0" max="1" step="0.0001" value={time} aria-label="Animation time" onChange={e=>jump(e.target.valueAsNumber)}/>
   <div className="key-markers">{keys.map(k=><button key={k.t} style={{left:(marker?.key===k?marker.t:k.t)*100+'%'}} aria-label={'Keyframe at '+(k.t*duration).toFixed(2)+'s'}
     aria-pressed={k===current} onPointerDown={e=>{drag.current={key:k,x:e.clientX};e.currentTarget.setPointerCapture(e.pointerId)}}
     onPointerMove={e=>move(e,k)} onPointerUp={()=>drop(k)}
     onPointerCancel={()=>{drag.current=null;moveMarker(null)}} onClick={e=>{if(!e.detail)jump(k.t)}}><Diamond/></button>)}</div>
  </div>
 </fieldset>
}
