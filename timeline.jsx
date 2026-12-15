import {useEffect,useState} from 'react'
import {Slider} from './controls'

function clock(value,short){
 if(short)return value.toFixed(1)+'s'
 const seconds=Math.floor(value)
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

export function Timeline({video,pause,disabled}){
 const [time,setTime]=useState(video.currentTime)
 const [duration,setDuration]=useState(video.duration)
 useEffect(()=>{
  const update=()=>setTime(video.currentTime)
  const length=()=>setDuration(video.duration)
  update();length()
  video.addEventListener('timeupdate',update)
  video.addEventListener('durationchange',length)
  return ()=>{
   video.removeEventListener('timeupdate',update)
   video.removeEventListener('durationchange',length)
  }
 },[video])
 if(!Number.isFinite(duration)||duration<=0)return null
 const label=value=>clock(value,duration<10)
 const seek=next=>{
  pause()
  video.currentTime=Math.min(next,Math.max(0,duration-.001))
  setTime(next)
 }
 return <div className="timeline">
  <span>{label(time)}</span>
  <Slider aria-label="Video position" disabled={disabled} min={0} max={duration} step={.01}
    value={time} aria-valuetext={label(time)+' / '+label(duration)} onValueChange={seek}/>
  <span>{label(duration)}</span>
 </div>
}
