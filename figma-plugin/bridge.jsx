import {useEffect,useState} from 'react'
import {Scan,Plus,Layers} from 'lucide-react'
const send=m=>parent.postMessage({pluginMessage:m},'*')
export function Toolbar({load,flat,layered,editing,device,disabled,toast}){
 const [name,select]=useState(null),[busy,setBusy]=useState(false)
 useEffect(()=>{
  function receive(e){
   const m=e.data?.pluginMessage
   if(m?.type==='selection')select(m.name)
   if(m?.type==='image'){load(new File([m.bytes],'Selection.png',{type:'image/png'}));setBusy(false)}
   if(m?.type==='error'){setBusy(false);toast(m.message)}
  }
  window.addEventListener('message',receive)
  return ()=>window.removeEventListener('message',receive)
 })
 useEffect(()=>{send({type:'ready'})},[])
 return <div id="figma-tools">
  <button title={name||'Select one frame or image'} disabled={name===null||busy||disabled} onClick={()=>{setBusy(true);send({type:'use'})}}><Scan/>{busy?'Reading…':'Use selection'}</button>
  <span>{name??'Select a frame in Figma or add media below'}</span>
  {editing&&<button disabled={disabled} onClick={flat}><Plus/>Insert image</button>}
  {editing&&device&&<button className="primary" disabled={disabled} onClick={layered}><Layers/>Insert layers</button>}
  <i title="Resize" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))send({type:'resize',width:Math.round(e.clientX+10),height:innerHeight})}}/>
 </div>
}
export function insert({name,layers}){
 return new Promise((ok,fail)=>{
  function receive(e){
   const m=e.data?.pluginMessage
   if(!['inserted','error'].includes(m?.type))return
   cleanup()
   if(m.type==='inserted')ok('Added to Figma')
   else fail(Error(m.message))
  }
  function cleanup(){clearTimeout(timer);window.removeEventListener('message',receive)}
  const timer=setTimeout(()=>{cleanup();fail(Error('Insert timed out'))},60000)
  window.addEventListener('message',receive)
  send({type:'insert',name,layers})
 })
}
