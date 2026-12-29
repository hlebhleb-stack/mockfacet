const {renderHandset,softwareMesh}=handset
import {render,texture} from './studio'
import {paintBackdrop} from './backdrop'

// Run one job at a time. A busy slider only needs its latest pending frame.
let worker,active=false,lastInput,remaining=0
function workerScene(sc){
 if(!sc.photo)return sc
 if((sc.phone||sc.photo).startsWith('data:'))return sc
 return {...sc,phone:sc.phone&&new URL(sc.phone,location.href).href,photo:sc.photo&&new URL(sc.photo,location.href).href}
}
const sent=new Set(),queue=new Map(),cache=new Map()
const stillTextures=new WeakMap()
const budget=12_000_000 // 48 MB of RGBA preview pixels, never cache full exports
if(typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'&&typeof Worker!=='undefined'){
 const sources=handsetSources.map(src=>new URL(src,location.href).href)
 const url=URL.createObjectURL(new Blob(['const handsetSources=',JSON.stringify(sources),';',document.getElementById('handset-engine').textContent,'\n;',renderSource],{type:'text/javascript'}))
 // WebKit can still be fetching the script after the constructor returns.
 const release=()=>URL.revokeObjectURL(url)
 try{
  worker=new Worker(url)
  worker.addEventListener('message',release,{once:true})
  worker.addEventListener('error',release,{once:true})
 }catch{release()}
}
const keyOf=({sc,width,settings,ratio})=>[sc.id,width,settings.cover,settings.pos,settings.glass,settings.bright,settings.rotation,settings.orbit,settings.finish,sc.photo?null:settings.lightAngle,ratio].join('/')
async function paint(params){
 let {sc,input,width,settings,ratio,output,dynamic}=params
 if(output&&settings.background){
  const frame=await paint({...params,output:false})
  try{
   const {width,height}=frame
   const canvas=Object.assign(document.createElement('canvas'),{width,height})
   const g=canvas.getContext('2d')
   paintBackdrop(g,settings.time,settings.background,frame,null,settings.orbit,settings.lightAngle)
   g.drawImage(frame,0,0)
   return {width,height,png:await new Promise(resolve=>canvas.toBlob(resolve))}
  }finally{frame.close?.()}
 }
 if(!sc.photo&&!worker){
  if(settings.figma){
   settings={...settings,region:await handset.layerRegion(settings)}
   if(!settings.region)return {empty:true}
  }
  const result=await renderHandset(input,width,settings,output)
  if(result){
   result.gpu=true
   result.region=settings.region
   if(settings.layer==='screen')result.layout=await handset.screenLayout(settings)
   return result
  }
  sc={...sc,mesh:await softwareMesh(sc.device,settings.layer)}
 }
 if(worker){
  try{
   const source=!dynamic&&lastInput===input?null:await createImageBitmap(input)
   const result=await new Promise((resolve,reject)=>{
    worker.onmessage=({data})=>{
     if(data.error)return reject(Error(data.error))
     if(data.gpu)data.result.gpu=true
     resolve(data.result)
    }
    worker.onerror=reject
    worker.onmessageerror=reject
    worker.postMessage({id:sc.id,scene:sent.has(sc.id)?null:workerScene(sc),source,width,settings,ratio,output},source?[source]:[])
   })
   lastInput=dynamic?null:input
   sent.add(sc.id)
   return result
  }catch{
   worker.terminate()
   worker=null
   lastInput=null
   return paint({sc,input,width,settings,ratio,output,dynamic})
  }
 }
 // Keep the same texture identity as the worker for offline software rendering.
 const cached=settings.cacheFinish&&stillTextures.get(input)
 const tex=cached&&cached.pos===settings.pos?cached.tex:texture(input,settings.pos,settings.figma&&settings.layer==='screen')
 if(settings.cacheFinish&&cached?.tex!==tex)stillTextures.set(input,{pos:settings.pos,tex})
 const c=await render(sc,width,tex,settings,ratio)
 if(!output)return c
 return {png:await new Promise(resolve=>c.toBlob(resolve,'image/png')),width:c.width,height:c.height,
  region:settings.region,layout:settings.layer==='screen'?await handset.screenLayout(settings):undefined}
}
function discard(key){
 const frame=cache.get(key)
 remaining-=frame.width*frame.height
 frame.close?.()
 cache.delete(key)
}
let cachedInput
async function pump(){
 if(active)return
 for(const kind of ['export','encode','preview','detail','library','thumb','motion','warm']){
  const job=queue.get(kind)
  if(!job)continue
  active=true
  queue.delete(kind)
  const {params,resolve,reject,key}=job
  try{
   const frame=cache.get(key)??await paint(params)
   if(key&&params.input===cachedInput&&!cache.has(key)){
    cache.set(key,frame)
    remaining+=frame.width*frame.height
    while(cache.size>1&&remaining>budget)discard(cache.keys().next().value)
   }
   resolve(frame)
  }catch(e){reject(e)}
  finally{active=false;queueMicrotask(pump)}
  return
 }
}
export function requestFrame(kind,sc,input,width,settings,ratio=16/9){
 if(!sc.photo&&settings.orbit?.some(Boolean)){
  settings={...settings,modelRotation:settings.rotation,rotation:handset.orbitPose(settings.rotation,settings.orbit)}
 }
 const dynamic=kind==='motion'||kind==='encode'||(kind==='preview'&&input instanceof HTMLVideoElement)
 if(!dynamic&&input!==cachedInput){
  for(const key of cache.keys())discard(key)
  cachedInput=input
 }
 if(!dynamic&&!sc.photo&&!input.clip&&width>520&&['preview','detail','library'].includes(kind))settings={...settings,cacheFinish:true}
 const params={sc,input,width,settings,ratio,dynamic,output:kind==='export'}
 const key=dynamic||params.output||settings.view?null:keyOf(params)
 const old=queue.get(kind)
 if(old){old.resolve(null);queue.delete(kind)}
 if(cache.has(key)){
  const frame=cache.get(key)
  cache.delete(key);cache.set(key,frame)
  return Promise.resolve(frame)
 }
 return new Promise((resolve,reject)=>{
  queue.set(kind,{params,key,resolve,reject})
  pump()
 })
}
