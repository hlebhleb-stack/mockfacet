import {Toolbar,insert} from './figma-plugin/bridge'
import {initialFinishes,standard} from './devices.mjs'
import {Glass} from './glass'
import {useCallback,useEffect,useLayoutEffect,useRef,useState,useMemo,useSyncExternalStore} from 'react'
import {createRoot} from 'react-dom/client'
import {RangeSlider} from './vendor/liquid-glass/controls/RangeSlider'
import {ThemeButton,Button,BackButton,Finishes,Lighting,LightDial} from './controls'
import {ChevronDown,ChevronLeft,ChevronRight,Maximize2,Minimize2,Check,X,Move,Rotate3d,RotateCcw,Play,SlidersHorizontal,Plus,RefreshCw,Download,CloudUpload,ZoomIn,ZoomOut,Layers,Copy} from 'lucide-react'
import {requestFrame} from './renderer'
import {exportLayers} from './layers'
import {fadeFinish,fadeThumbnail,useFormatMotion,usePanel,usePreviewMotion,useRail} from './motion'
import {MotionTrack} from './MotionTrack'
import {emptyTrack} from './keyframes.mjs'
import {Camera,Diamond} from 'lucide-react'
import {Timeline} from './timeline'
import {useInspection,minZoom,maxZoom,zoomStep,zoomScale} from './inspect'
import {useRotation} from './rotation'
import {PolicyDialog,currentNotice} from './policies'
import {Library,remember,library} from './library'
import {ProjectDialog,projectThumbnail} from './projects'
import {decodeFile} from './project-store'
import {baseId,lightingFor,initialLighting,studioAngle} from './lighting.mjs'
import {release,encodeClip} from './video'
import {Backdrop,backgrounds,savedBackgrounds,Swatch} from './BackdropLayer'
import {loopSeconds} from './backdrop'
import wallpaper from './assets/images.jpeg'

const demo=new Image()
demo.src=wallpaper
const devices=scenes.filter(s=>!s.photo)
const photos=scenes.filter(s=>s.photo&&s.id===baseId(s.id))
const photoIndex=s=>photos.findIndex(p=>p.id===baseId(s?.id))
const formats=[
 ['16:9','3840 × 2160',3840,16/9],['16:9','1920 × 1080',1920,16/9],
 ['4:5','1080 × 1350',1080,4/5],['1:1','1080 × 1080',1080,1],
 ['9:16','1080 × 1920',1080,9/16]]
const frames=[['9:16',9/16],['4:5',4/5],['1:1',1],['16:9',16/9]]
const portrait=matchMedia('(orientation: portrait)')
function observeOrientation(change){
 portrait.addEventListener('change',change)
 return ()=>portrait.removeEventListener('change',change)
}
function FrameOptions({fixed,automatic,original,choose}){
 const options=[['Auto',null],...frames]
 if(original&&!frames.some(([,ratio])=>ratio===original))options.push(['Original',original])
 return <div className="frame-options" role="group" aria-label="Frame size">
  {options.map(([label,ratio])=>{
   const shape=ratio??automatic
   return <button key={label} data-ratio={label} aria-pressed={fixed===ratio}
    title={ratio?label:'Adapt to screen'} onClick={()=>choose(ratio)}>
    <i aria-hidden="true" style={{width:20*Math.min(1,shape),height:20/Math.max(1,shape)}}/>
    {label}
   </button>
  })}
 </div>
}
const defaults={bright:100,glass:30,pos:50}
function cropAxis({width,height}){
 const extra=height-width*2622/1206
 if(extra>=.5)return 'Vertical'
 return width-height*1206/2622>=.5?'Horizontal':null
}
// Retain the starting direction for legacy links and directional searches.
const front=[0,0,0]
const orientation=id=>({41:[33,0,0],43:[-32,0,0],44:[22,-32,-30],45:[-25,-24,24],46:[8,-59,-38]})[id>=51?id-10:id]||front
const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘V':'Ctrl V'
function draw(target,c){
 if(target.width!==c.width)target.width=c.width
 if(target.height!==c.height)target.height=c.height
 const ctx=target.getContext('2d')
 ctx.globalCompositeOperation='copy'
 ctx.drawImage(c,0,0)
 ctx.globalCompositeOperation='source-over'
 if(target.id==='hero')target.dispatchEvent(new Event('paint'))
}
function Adjustment({label,value,onChange,min=0,max=100,hint}){
 return <div className="adjust"><div>{label}{hint&&<small className="crop-help">{hint}</small>}<output>{value}%</output></div>
  <RangeSlider label={label} min={min} max={max} value={value} onChange={onChange}/></div>
}
const hashFor=s=>'#'+s.name.toLowerCase().replaceAll(' ','-')
const linkedScene=()=>scenes.find(s=>hashFor(s)===location.hash)
const home=!__FIGMA__&&!location.hash&&!location.search
const start=linkedScene()||(home?devices.find(s=>s.id===42):null)
const touchScreen=matchMedia('(pointer:coarse)')
function Editor(){
 const [catalog,browse]=useState(!start)
 const user=useSyncExternalStore(library.subscribe,()=>library.snapshot().user)
 const [project,setProject]=useState(null),[projects,showProjects]=useState(null)
 const [initialView,setInitialView]=useState(home?{scale:.83,x:0,y:-.035}:null)
 const [notice,setNotice]=useState(currentNotice)
 function openNotice(id){
  if(__FIGMA__){setNotice(id);return}
  if(notice)history.replaceState(history.state,'','#'+id)
  else history.pushState({fromFooter:true},'','#'+id)
  setNotice(id)
 }
 function dismissNotice(){
  if(__FIGMA__){setNotice(null);return}
  if(history.state?.fromFooter)history.back()
  else{
   history.replaceState(null,'','#library')
   setNotice(null)
  }
 }
 useEffect(()=>{if(start)remember(start.id)},[])
 const [mode,setMode]=useState(Number(!!start&&!start.photo))
 const [lighting,chooseLighting]=useState(()=>initialLighting(start))
 function setLighting(id){
  const {cover,key}=lightingFor(id)
  chooseLighting(old=>old[cover]===id?old:{...old,[cover]:id})
  try{localStorage.setItem(key,String(id))}catch{}
 }
 const litPhotos=useMemo(()=>photos.map(p=>scenes.find(s=>s.id===lighting[p.id])??p),[lighting])
 const [selected,select]=useState(()=>[Math.max(0,photoIndex(start)),Math.max(0,devices.indexOf(start))])
 const [cameraMode,setCameraMode]=useState(false)
 const [orbit,setOrbit]=useState([0,0])
 const [rotation,rotate]=useState(()=>orientation(start?.id))
 const [colors,setColors]=useState(initialFinishes)
 const setFinish=(device,color)=>setColors(old=>({...old,[device]:color}))
 const vertical=useSyncExternalStore(observeOrientation,()=>portrait.matches)
 const [photoFormat,setFormat]=useState(null)
 const autoFormat=vertical?2:0
 const format=photoFormat??(!mode?autoFormat:0)
 const [fixedAspect,setFixedAspect]=useState(null)
 const holder=useRef(null)
 const [workspaceAspect,measure]=useState(null)
 useLayoutEffect(()=>{
  if(__FIGMA__||catalog||!mode)return
  const node=holder.current
  function resize(){
   const {width,height}=node.getBoundingClientRect()
   measure(innerWidth>=1000&&innerHeight>550&&width&&height?width/height:null)
  }
  resize()
  const observer=new ResizeObserver(resize)
  observer.observe(node)
  return ()=>observer.disconnect()
 },[catalog,mode])
 const fluid=!__FIGMA__&&!vertical&&workspaceAspect!==null
 const automatic=fluid?workspaceAspect:formats[autoFormat][3]
 const originalAspect=project?.settings?.sourceAspect??project?.settings?.view?.aspect
 const deviceAspect=fixedAspect??automatic
 const frameLabel=fluid&&!fixedAspect?'Auto':frames.find(([,value])=>value===deviceAspect)?.[0]??'Original'
 const [panel,setPanel]=useState(''),[expanded,expand]=useState(false),[drag,setDrag]=useState(false)
 const [input,setInput]=useState(demo),[settings,adjust]=useState(defaults)
 const [lightAngle,setLightAngle]=useState(studioAngle)
 const litSettings=useMemo(()=>({...settings,lightAngle}),[settings,lightAngle])
 const axis=input===demo?null:cropAxis(input)
 const initialAdjust=axis==='Vertical'?{...defaults,pos:0}:defaults
 const adjusted=Object.keys(defaults).some(k=>settings[k]!==initialAdjust[k])||(!!mode&&lightAngle!==studioAngle)
 const [background,setBackground]=useState('pearl')
 const backdropTime=useRef(0)
 const alpha=background==='transparent'
 const gradient=!!mode&&!alpha
 const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
 const cursor=useRef(0)
 const [track,setTrack]=useState(emptyTrack)
 const [timeline,setTimeline]=useState(false)
 const animated=!!mode&&track.keys.length>1
 const exportMenu=gradient||animated
 const video=input.clip
 const [playing,play]=useState(true),[percent,progress]=useState(0)
 const controller=useRef()
 useEffect(()=>()=>controller.current?.abort(),[catalog,input])
 useEffect(()=>()=>{if(video)release(video)},[video])
 const [decoding,setDecoding]=useState(false)
 const [saving,save]=useState(false),[message,notify]=useState(''),[ready,setReady]=useState(null)
 const dismiss=useRef(false),hero=useRef(),picker=useRef(),request=useRef(0),timer=useRef(),swipe=useRef(null)
 const group=mode?devices:litPhotos,position=selected[mode],sc=group[position],finish=colors[sc.device]
 const [ratio,pixels,width,aspect]=formats[format]
 const direction=useRef(0),savedTimer=useRef()
 const [done,setDone]=useState(null)
 const focusSearch=useRef(false),wasCatalog=useRef(catalog)
 const cropped=!!axis
 // Keep a fixed camera frame while rotating. Only covers and downloads trim transparent margins.
 const setup=useMemo(()=>mode?{...litSettings,device:sc.device,finish}:settings,[settings,litSettings,mode,sc.device,finish])
 const opts=useMemo(()=>({...setup,rotation:mode?rotation:null,orbit}),[setup,mode,rotation,orbit])
 const [lightweight,quick]=useState(false)
 // A fast gesture frame is not the final render of the same pose.
 const composition=useMemo(()=>({sc,input,settings,opts,width,aspect,lightweight}),[sc,input,settings,opts,width,aspect,lightweight])
 const previewReady=!decoding&&ready===composition
 // Export renders the current pose and finish independently of the preview.
 const canExport=previewReady||(!decoding&&!!mode&&ready?.sc===sc&&ready.input===input&&ready.settings===settings)
 const [renderFailed,failRender]=useState(false),[retry,reload]=useState(0)
 const live=useRef()
 useLayoutEffect(()=>{live.current={catalog,sc,input,lightweight,finish}})
 const rail=useMemo(()=>{
  const from=Math.min(Math.max(0,position-2),Math.max(0,group.length-6))
  return group.length<=6?group:group.slice(from,from+6)
 },[group,position])
 const strip=useRail(position,mode,expanded,catalog)
 const layoutPanel=panel==='save'?'':panel
 const adjustPanel=usePanel(panel==='adjust'),sizePanel=usePanel(panel==='format')
 const savePanel=usePanel(panel==='save')
 const layersPanel=usePanel(panel==='layers')
 const [layerTarget,setLayerTarget]=useState('')
 const dropping=usePanel(!!drag),status=decoding?'Opening media…':message
 const toastPanel=usePanel(!!status),lastStatus=useRef('')
 useLayoutEffect(()=>{if(status)lastStatus.current=status},[status])
 function toast(text){clearTimeout(timer.current);notify(text);timer.current=setTimeout(()=>notify(''),3400)}
 function toggle(name){setPanel(panel===name?'':name)}
 useLayoutEffect(()=>{
  if(catalog&&focusSearch.current){
   focusSearch.current=false
   const field=document.getElementById('search')
   field.focus();field.select()
  }else if(wasCatalog.current&&!catalog&&!touchScreen.matches){
   document.querySelector('main .back')?.focus({preventScroll:true})
  }
  wasCatalog.current=catalog
 },[catalog])
 function returnToGrid(){
  if(!__FIGMA__&&history.state?.fromGrid)history.back()
  else openCatalog()
 }
 function openCatalog(){
  expand(false);setPanel('');browse(true);setDone(null)
  if(!__FIGMA__&&location.hash!=='#library')history.replaceState(null,'','#library')
 }
 function pick(sc,follow=false){
  if(catalog||sc.photo){cursor.current=0;setTrack(emptyTrack);setTimeline(false)}
  if(!__FIGMA__&&!follow){
   if(catalog)history.pushState({fromGrid:true},'',hashFor(sc))
   else history.replaceState(history.state,'',hashFor(sc))
  }
  if(catalog){
   setReady(null)
   setProject(null)
   setBackground('pearl');setOrbit([0,0]);setCameraMode(false)
   setInitialView(null)
   setFixedAspect(null)
   setFormat(null)
  }
  browse(false);if(catalog)expand(false);dismiss.current=false
  const next=Number(!sc.photo),i=next?devices.indexOf(sc):photoIndex(sc)
  if(lightingFor(sc.id))setLighting(sc.id)
  direction.current=next===mode?Math.sign(i-position):next-mode
  if(next){
   if(sc!==group[position]||!mode)rotate(orientation(sc.id))
  }
  remember(sc.id)
  select(old=>old.map((v,k)=>k===next?i:v))
  setMode(next);setPanel('')
 }
 useEffect(()=>{
  const follow=()=>{
   const id=currentNotice(),target=linkedScene()
   setNotice(id)
   if(id)browse(true)
   else if(target)pick(target,true)
   else openCatalog()
  }
  window.addEventListener('hashchange',follow)
  return ()=>window.removeEventListener('hashchange',follow)
 })
 function choose(i){pick(group[(i+group.length)%group.length])}
 function step(dir){choose(position+dir)}
 // Only direct manipulation records a pose. Seeking, layout and playback
 // also change these values, but must never write back to the timeline.
 const [editId,setEditId]=useState(0)
 const record=useCallback(()=>{if(timeline)setEditId(id=>id+1)},[timeline])
 const turn=useCallback(value=>{
  record()
  if(cameraMode)setOrbit(old=>{
   const [x,y]=value([...old,0])
   return [x,Math.min(12,Math.max(-65,y))]
  })
  else rotate(value)
  quick(true)
 },[record,cameraMode])
 const stage=useRef(null)
 const captureControls=useFormatMotion(stage)
 const [moving,setMoving]=useState(false)
 useEffect(()=>{if(catalog||!mode)setMoving(false)},[catalog,mode])
 const inspect=(!!mode||touchScreen.matches&&expanded)&&!catalog&&!renderFailed
 const [zoomed,zoom,frame,view,pan]=useInspection(inspect,stage,hero,dismiss,!!mode,initialView,deviceAspect,record)
 const cropDrag=useRef(null)
 const canSlide=axis==='Vertical'&&!expanded&&!saving&&!catalog&&(panel==='adjust'||(!mode&&!panel))
 function beginSlide(e){
  if(!canSlide||e.button!==0||!e.isPrimary){cropDrag.current=null;return}
  const height=e.currentTarget.clientHeight
  const travel=height*(input.height*1206/(input.width*2622)-1)
  cropDrag.current={id:e.pointerId,x:e.clientX,y:e.clientY,pos:settings.pos,
   distance:Math.max(60,Math.min(height*.75,travel*(mode ? .85 : .55))),active:false}
  e.target.setPointerCapture(e.pointerId)
 }
 function slide(e){
  const drag=cropDrag.current
  if(!canSlide||drag?.id!==e.pointerId)return
  const dy=drag.y-e.clientY
  if(!drag.active){
   if(Math.abs(dy)<4||Math.abs(dy)<Math.abs(e.clientX-drag.x))return
   drag.active=true
   swipe.current=null
   dismiss.current=true
  }
  const pos=Math.round(Math.min(100,Math.max(0,drag.pos+dy*100/drag.distance)))
  if(pos!==settings.pos)update('pos',pos)
 }
 const display=usePreviewMotion(hero,expanded,layoutPanel,cropped,!!mode,mode?deviceAspect:aspect,pan,timeline)
 const scale=frame?.scale??1
 const zoomLabel=Number(scale.toFixed(2))+'×'
 const magnified=scale>1
 const detail=useRef(null)
 // Keep the sharp crop visible across finish changes. Only a change of
 // framing, pose or screen makes it unsafe to display the previous pixels.
 useLayoutEffect(()=>{
  const layer=detail.current
  if(!layer)return
  layer.hidden=true
  layer.parentElement.querySelector('.finish-fade')?.remove()
 },[frame,sc,rotation,orbit,settings,lightAngle,input,lightweight,catalog,mode])
 useLayoutEffect(()=>{
  if(!frame||frame.scale<1||video||lightweight||catalog||!mode)return
  const layer=detail.current
  let stale=false
  async function sharpen(){
   try{
    const size=Math.min(2400,Math.ceil(Math.max(stage.current.clientWidth,stage.current.clientHeight)*devicePixelRatio))
    const result=await requestFrame('detail',sc,input,size,{...opts,view:frame})
    if(!stale&&result){
     if(!layer.hidden&&layer.dataset.finish!==finish)fadeFinish(layer)
     draw(layer,result)
     layer.dataset.finish=finish
     if(layer.hidden)layer.hidden=false
    }
    result?.close?.()
   }catch(error){
    if(!stale)layer.hidden=true
    console.warn('Detail unavailable',error)
   }
  }
  let timer
  if(layer.hidden)timer=setTimeout(sharpen,140)
  else sharpen()
  return ()=>{stale=true;clearTimeout(timer)}
 },[frame,video,lightweight,catalog,mode,sc,input,opts])
 useRotation(stage,!!mode&&!catalog&&!panel,turn,view,pan,moving,cameraMode)
 const moveButton=<Button className="move-device" icon={<Move/>} aria-label="Move device" aria-pressed={moving}
  title={moving?'Switch to rotation':'Move device'} onClick={()=>{setCameraMode(false);setMoving(v=>!v)}}/>
 const magnifier=!mode&&inspect&&<Button className="inspect" icon={zoomed?<ZoomOut/>:<ZoomIn/>}
  title={zoomed?'Fit preview':'Zoom preview'} aria-label={zoomed?'Fit preview':'Zoom preview'} onClick={zoom}/>
 function update(key,value){
  record()
  adjust(s=>s[key]===value?s:{...s,[key]:value})
  quick(true)
 }
 useEffect(()=>{
  if(!lightweight)return
  const t=setTimeout(()=>quick(false),170)
  return ()=>clearTimeout(t)
 },[settings,lightweight,rotation,orbit,lightAngle])
 // Do not reveal pixels from the previous session when reopening a card or removing a screenshot.
 useLayoutEffect(()=>{
  hero.current.parentElement.querySelector('.finish-fade')?.remove()
  delete hero.current.dataset.frame
  for(const c of document.querySelectorAll('.thumb canvas'))delete c.dataset.ready
 },[catalog,input])
 useEffect(()=>{
  if(catalog)return
  failRender(false)
  let stale=false,warm
  // Keep the current video frame when changing the case, even while paused.
  const liveVideo=mode&&video?.readyState>=2?video:null
  const w=mode?(lightweight?520:liveVideo?(magnified?1440:720):expanded?1920:1360):
    lightweight?(aspect<=1?540:1120):aspect<=1?1080:Math.min(width,touchScreen.matches&&!expanded?1440:Math.max(1920,Math.round(window.innerWidth*devicePixelRatio/16)*16))
  async function preview(){
   let c
   try{
    c=await requestFrame('preview',sc,liveVideo||input,w,opts,aspect)
    if(!c)return
    if(stale){
     // A continuous gesture can outpace the worker. Present intermediate frames
     // without marking the latest pose as displayed.
     const now=live.current
     if(mode&&lightweight&&now.lightweight&&!now.catalog&&now.sc===sc&&now.input===input&&now.finish===finish)draw(hero.current,c)
     return
    }
    display(c,{sc,input,aspect,direction:direction.current,lightweight,finish,rotation},draw)
    setReady(composition)
    if(!video&&!mode&&!lightweight&&!expanded&&w<=2560){
     warm=setTimeout(async()=>{
      const pair=lightingFor(sc.id)
      if(pair){
       const alt=sc.id===pair.dark?pair.light:pair.dark
       try{await requestFrame('warm',scenes.find(s=>s.id===alt),input,w,opts,aspect)}catch{return}
      }
      if(touchScreen.matches)return
      for(const delta of [1,-1]){
       if(stale)return
       const neighbor=group[(position+group.length+delta)%group.length]
       try{await requestFrame('warm',neighbor,input,w,opts,aspect)}catch{return}
      }
     },320)
    }
   }catch(e){if(!stale){console.error(e);setReady(null);failRender(true)}}
   finally{if(liveVideo)c?.close?.()}
  }
  preview()
  return ()=>{stale=true;clearTimeout(warm)}
 },[catalog,sc,input,opts,mode,aspect,width,expanded,lightweight,retry,mode&&!!video&&magnified])
 useEffect(()=>{
  if(catalog||mode||lightweight)return
  let stale=false
  async function fill(){
   for(let s of rail){
    if(stale)return
    const c=await requestFrame('thumb',s,input,320,opts,aspect)
    if(stale||!c)return
    const thumb=document.getElementById('thumb'+s.id)
    fadeThumbnail(thumb,s.id)
    draw(thumb,c)
    thumb.dataset.ready='true'
    await new Promise(resolve=>setTimeout(resolve,10))
   }
  }
  fill().catch(e=>{if(!stale)toast('Try another screenshot')})
  return ()=>{stale=true}
 },[catalog,rail,mode,input,opts,lightweight,aspect,retry])
 useEffect(()=>{
  if(!video||catalog||saving||!playing){video?.pause();return}
  let active=true
  video.play().catch(()=>{if(active)play(false)})
  return ()=>{active=false;video.pause()}
 },[video,catalog,saving,playing])
 useEffect(()=>{
  if(!video||catalog||saving||!previewReady||lightweight)return
  let stopped=false,animation,last=-1
  async function tick(){
   if(stopped)return
   if(!video.seeking&&video.readyState>=2&&video.currentTime!==last){
    last=video.currentTime
    try{
     const frame=await requestFrame('motion',sc,video,mode?(magnified?1440:720):aspect<=1?540:960,opts,aspect)
     if(frame&&!stopped){
      const target=hero.current
      if(target.width===frame.width&&target.height===frame.height){
       const g=target.getContext('2d')
       if(mode)g.clearRect(0,0,target.width,target.height)
       g.drawImage(frame,0,0)
       if(mode)target.dispatchEvent(new Event('paint'))
      }else draw(target,frame)
     }
     frame?.close?.()
    }catch{if(!stopped){play(false);toast('Video playback failed')}return}
   }
   if(!stopped&&playing)animation=requestAnimationFrame(tick)
  }
  if(!playing)video.addEventListener('seeked',tick)
  tick()
  return ()=>{
   stopped=true
   video.removeEventListener('seeked',tick)
   cancelAnimationFrame(animation)
  }
 },[video,composition,catalog,saving,previewReady,lightweight,playing,magnified])
 function restore(){
  request.current++;setDecoding(false);setInput(demo);adjust(defaults);setPanel('');notify('')
 }
 const previousOwner=useRef(user?.id)
 useLayoutEffect(()=>{
  if(previousOwner.current&&previousOwner.current!==user?.id){
   showProjects(null)
   restore();setProject(null);setInitialView(null)
   if(!catalog)openCatalog()
  }
  previousOwner.current=user?.id
 },[user?.id])
 function outputView(){
  // Only Auto trims the empty edges of an untouched transparent cutout.
  if(!mode||(!view.current&&alpha&&!fixedAspect))return null
  return {...(view.current??{scale:1,x:0,y:0}),aspect:deviceAspect}
 }
 function saveSnapshot(){
  const box=outputView()
  const state={version:1,scene:sc.id,colors,rotation,orbit,adjust:settings,angle:lightAngle,format,background,
   fixedFrame:mode?!!fixedAspect:photoFormat!==null,sourceAspect:mode&&!fixedAspect?originalAspect:undefined,
   motion:mode&&track.keys.length?{...track,cursor:cursor.current}:undefined,phase:backdropTime.current,paused,playing,videoTime:video?.currentTime??0,view:box,mediaType:input.file?.type}
  const title=mode?sc.device+' '+finish:sc.name
  showProjects({title,settings:state,file:input.file,thumbnail:projectThumbnail(hero.current,state)})
  setPanel('')
 }
 function resume({project:row,input:media}){
  const next=row.settings
  const target=scenes.find(item=>item.id===next.scene)
  request.current++
  pick(target)
  cursor.current=next.motion?.cursor??0
  setTrack(next.motion??emptyTrack);setTimeline(!!next.motion)
  setDecoding(false);setInput(media??demo);setMoving(false)
  setColors(next.colors);rotate(next.rotation);setOrbit(next.orbit??[0,0]);adjust(next.adjust);setLightAngle(next.angle)
  setBackground(next.background);setPaused(next.paused);play(next.motion?false:next.playing)
  backdropTime.current=next.phase
  // Legacy photos already had a deliberate export size. Legacy 3D views
  // recorded the browser window, which is available as Original in Auto.
  setFormat(target.photo&&next.fixedFrame!==false?next.format:null)
  setInitialView(target.photo?null:next.view)
  setFixedAspect(!target.photo&&next.fixedFrame?next.view?.aspect??null:null)
  setProject({...row,file:media?.file})
  failRender(false);setDone(null);quick(false);showProjects(null)
 }
 async function useFile(file){
  const clip=file?.type.startsWith('video/')
  if(!clip&&!/^image\/(png|jpeg|webp)$/.test(file?.type))return toast('Choose PNG, JPEG, WebP or video')
  const id=++request.current
  setDecoding(true)
  try{
   const media=await decodeFile(file)
   if(request.current!==id){if(media.clip)release(media.clip);return}
   const crop=cropAxis(media)
   notify('');setInput(media);play(true);adjust(s=>({...s,pos:crop==='Vertical'?0:50}))
   expand(false);setPanel(!clip&&!catalog&&crop?'adjust':'')
  }catch{if(id===request.current)toast(clip?'Video unreadable — try MP4 or WebM':'File unreadable — try another screenshot')}
  finally{if(id===request.current)setDecoding(false)}
 }
 useEffect(()=>{
  if(notice||projects){
   const prevent=e=>e.preventDefault()
   window.addEventListener('dragover',prevent)
   window.addEventListener('drop',prevent)
   return ()=>{
    window.removeEventListener('dragover',prevent)
    window.removeEventListener('drop',prevent)
   }
  }
  const paste=e=>{const f=e.clipboardData?.files?.[0];if(f){e.preventDefault();useFile(f)}}
  const over=e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();setDrag(true)}}
  const out=e=>{if(!e.relatedTarget)setDrag(false)}
  const drop=e=>{setDrag(false);if(e.dataTransfer.files.length){e.preventDefault();useFile(e.dataTransfer.files[0])}}
  const key=e=>{
   if(document.querySelector('dialog[open]'))return
   if((e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey))||(e.key==='/'&&!e.target.closest('input'))){
    e.preventDefault()
    if(catalog){
     const el=document.getElementById('search')
     el.focus();el.select()
    }else{focusSearch.current=true;returnToGrid()}
    return
   }
   if(catalog)return
   if(e.key==='Escape'){
    if(panel){document.getElementById(panel==='format'?formatId:panel)?.focus();setPanel('')}
    else if(expanded)expand(false)
    else returnToGrid()
    return
   }
   if(e.target.closest('input,select,[role="tablist"],[role="radiogroup"],[role="slider"],.modes')||e.metaKey||e.ctrlKey||e.altKey)return
   if(mode&&!cameraMode&&['BracketLeft','BracketRight'].includes(e.code)){
    e.preventDefault()
    turn(([x,y,z])=>[x,y,z+(e.code==='BracketRight'?1:-1)*(e.shiftKey?1:5)])
    return
   }
   if(mode&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    const delta=e.shiftKey?1:5
    turn(([x,y,z])=>[x+(e.key==='ArrowRight'?delta:e.key==='ArrowLeft'?-delta:0),y+(e.key==='ArrowDown'?delta:e.key==='ArrowUp'?-delta:0),z])
    return
   }
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
  }
  const away=e=>{if(!catalog&&!e.target.closest('.popup,.trigger,.finder,[data-slide-crop]')){if(e.type==='pointerdown')dismiss.current=!!panel;setPanel('')}}
  const events={paste,dragover:over,dragleave:out,drop,keydown:key,pointerdown:away,focusin:away}
  for(let name in events)window.addEventListener(name,events[name])
  return ()=>{for(let name in events)window.removeEventListener(name,events[name])}
 })
 function stillSource(){
  if(!video)return input
  const source=Object.assign(document.createElement('canvas'),{width:video.videoWidth,height:video.videoHeight})
  source.getContext('2d').drawImage(video,0,0)
  return source
 }
 async function layers(target){
  if(!mode||!canExport||saving)return
  const viewBox=outputView()??{scale:1,x:0,y:0,aspect:deviceAspect}
  controller.current=null;setPanel('');setLayerTarget(target);save(true)
  document.getElementById('layers').focus({preventScroll:true})
  try{
   toast(await exportLayers(target,{sc,source:stillSource(),options:{...opts,view:viewBox},background,time:backdropTime.current}))
  }catch(error){
   toast(error.message==='hidden'?'Turn the screen toward you and keep it in frame':
    error.message==='clipboard'?'Clipboard unavailable. Download the layers as ZIP.':'Could not export layers. Try again.')
  }finally{setLayerTarget('');save(false)}
 }
 async function download(asVideo,toCanvas=false){
  if(saving){controller.current?.abort();return}
  if(!canExport)return
  const box=outputView()
  let exportOpts=box?{...opts,view:box}:opts
  if(animated&&asVideo)exportOpts.view={...box,aspect:deviceAspect}
  if(gradient)exportOpts={...exportOpts,background,time:backdropTime.current}
  progress(0)
  controller.current=asVideo?new AbortController():null
  setPanel('');clearTimeout(savedTimer.current);setDone(null);save(true)
  try{
   const source=asVideo?input:stillSource()
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const c=asVideo?await encodeClip({...composition,opts:exportOpts,motion:animated?track:null},controller.current.signal,progress,!!mode&&alpha):await requestFrame('export',sc,source,mode?0:width,exportOpts,aspect)
   if(!c.png&&!c.blob)throw Error()
   if(__FIGMA__&&toCanvas){
    const bytes=new Uint8Array(await c.png.arrayBuffer())
    toast(await insert({name:sc.name,layers:[{name:'Mockup',x:0,y:0,width:c.width,height:c.height,bytes}]}))
    return
   }
   if(c.silent)toast('Saved without audio — unsupported audio codec')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(c.blob??c.png)
   a.download=(mode?(sc.device===standard?'iPhone-17-3D-':'iPhone-3D-')+finish.replaceAll(' ','-'):sc.name.replaceAll(' ','-'))+'-'+c.width+'x'+c.height+'.'+(c.ext??'png')
   document.body.append(a);a.click();a.remove();setDone(composition);savedTimer.current=setTimeout(()=>setDone(null),1150);setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }catch(e){if(!controller.current?.signal.aborted){console.error(e);toast(asVideo?'Video export failed — try Chrome or a smaller size':'Export failed — try another size')}}
  finally{save(false)}
 }
 const toggleFocus=()=>{setPanel('');expand(!expanded)}
 const isAdjust=panel==='adjust',isSize=panel==='format'
 const rolling=video?playing:!paused
 const exporting=saving&&!layerTarget,encoding=exporting&&!!controller.current
 const formatId=mode?'background':'format'
 const formatLabel=mode?'Frame size and background':'Export size'
 return <>
 {__FIGMA__&&<Toolbar load={useFile} flat={()=>download(false,true)} layered={()=>layers('insert')} editing={!catalog} device={mode} disabled={saving||decoding||(!catalog&&!canExport)} toast={toast}/>}
 <PolicyDialog id={notice} onOpen={openNotice} onDismiss={dismissNotice}/>
 {user&&projects&&<ProjectDialog key={user.id} user={user} snapshot={projects==='list'?null:projects} active={project}
  onClose={()=>showProjects(null)} onOpen={resume} onDelete={row=>{if(project?.id===row.id)setProject(null)}}
  onSaved={row=>{setProject(row);showProjects(null);toast(row.warning||'Project saved')}}/>}
 <Library onProjects={()=>showProjects('list')} open={catalog} onNotice={openNotice} lighting={lighting} setLighting={setLighting} input={input} settings={litSettings} colors={colors} setFinish={setFinish} pick={pick}
   background={background} uploaded={input!==demo} upload={()=>picker.current.click()} remove={restore}/>
 <main data-zoomed={zoomed} data-solid={gradient?true:undefined} hidden={catalog} data-panel={layoutPanel} data-cropped={cropped} data-media={input!==demo} className={(mode?'device ':'scene ')+(expanded?'expanded':'')}>
  <input id="file" ref={picker} hidden type="file" accept="image/png,image/jpeg,image/webp,video/*" onChange={e=>{if(e.target.files.length)useFile(e.target.files[0]);e.target.value=''}}/>
  <div className="workspace">
   <section className="artboard" data-fluid={!!mode&&fluid&&!fixedAspect} data-wide={mode?fluid&&!fixedAspect||deviceAspect===16/9:aspect>1} aria-label="Preview">
   <div ref={holder} className="frame-holder stage-slot" style={{'--aspect':mode?deviceAspect:aspect}}>
   <div className="stage" aria-live="polite" ref={stage}
    data-slide-crop={canSlide||undefined} title={canSlide?'Drag up or down to reposition the screen':undefined}
    onPointerDown={beginSlide} onPointerMove={slide}
    onLostPointerCapture={()=>{cropDrag.current=null}}
    onTouchCancel={()=>{swipe.current=null}}
    onTouchStart={e=>swipe.current=!mode&&!panel&&!zoomed&&e.touches.length===1?e.touches[0]:null}
    onTouchEnd={e=>{let start=swipe.current,end=e.changedTouches[0];swipe.current=null
     if(start&&end&&!e.touches?.length&&Math.abs(start.clientX-end.clientX)>50&&Math.abs(start.clientY-end.clientY)<40){dismiss.current=true;step(start.clientX>end.clientX?1:-1)}}}>
    {(!ready||ready.input!==input)&&!renderFailed&&<span className="loading-preview" role="status">Loading preview…</span>}
    <canvas id="hero" data-moving={lightweight} aria-busy={!previewReady&&!renderFailed} aria-label={mode&&cameraMode?'Drag to orbit camera.':mode&&moving?'Drag to move the phone.':mode&&zoomed?'Drag to rotate. Shift-drag or use two fingers to pan.':mode?'Drag to rotate iPhone. Scroll or twist to tilt. Use Shift and arrow keys for fine steps, or brackets to tilt.':sc.name+' mockup'} ref={hero} onClick={()=>{if(!mode&&!dismiss.current&&!zoomed){if(canSlide&&panel)setPanel('');else toggleFocus()};dismiss.current=false}}/>
    {!!mode&&!catalog&&<Backdrop lightAngle={lightAngle} orbit={orbit} hero={hero} view={frame} aspect={deviceAspect} value={background} video={video} time={backdropTime} paused={!video&&(paused||saving)}/>}
    {!!mode&&zoomed&&<canvas className="detail" hidden ref={detail} aria-hidden="true"/>}
    {!!mode&&!panel&&!renderFailed&&<div className="guides" aria-hidden="true" data-move={moving}
     data-center-x={!frame?.x} data-center-y={!frame?.y}/>}
    {renderFailed&&<div className="render-error" role="alert">Preview unavailable<Button onClick={()=>reload(v=>v+1)}>Retry</Button></div>}
   </div></div>
    <header data-glass-group="row">
     {!expanded&&<BackButton label="Catalog" onClick={returnToGrid}/>}
    {user&&!expanded&&<Button className="project-save" icon={<CloudUpload/>} aria-label="Save project" title="Save project"
     disabled={saving||!canExport} onClick={saveSnapshot}/>}
    {!expanded&&lightingFor(sc.id)&&<Lighting scene={sc} onChange={id=>pick(scenes.find(s=>s.id===id))}/>}
    {!!mode&&!catalog&&<div className="frost zoom-control" data-glass-host=""
     onPointerDownCapture={e=>e.currentTarget.dataset.pointer='true'}
     onKeyDownCapture={e=>delete e.currentTarget.dataset.pointer}
     onBlur={e=>delete e.currentTarget.dataset.pointer}>
     <Glass fixedContent/>
     <button className="orbit-camera" aria-label="Orbit camera" title="Orbit camera · Drag to change viewpoint" aria-pressed={cameraMode}
      onClick={()=>{setMoving(false);setCameraMode(v=>!v)}}><Camera/></button>
     <RangeSlider label="Zoom" valueText={zoomLabel} min={zoomStep(minZoom)} max={zoomStep(maxZoom)}
      value={zoomStep(scale)} onChange={step=>{record();zoom(zoomScale(step))}}/>
     <output>{zoomLabel}</output>
    </div>}
    {(video||gradient)&&!(timeline&&video&&animated)&&<Button className="playback" disabled={saving} icon={rolling?<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2.5v11m6-11v11" stroke="currentColor" strokeLinecap="round"/></svg>:<Play/>}
     aria-label={(rolling?'Pause ':'Play ')+(video?'video':'background')} onClick={()=>video?play(v=>!v):setPaused(v=>!v)}/>}
    {expanded&&!!mode&&moveButton}
    {expanded&&magnifier}
    {!!mode&&!expanded&&<ThemeButton/>}
    <Button id="expand" icon={expanded?<Minimize2/>:<Maximize2/>} aria-label={expanded?'Exit preview':'Expand preview'} title={expanded?'Exit preview (Esc)':'Expand preview'} onClick={toggleFocus}/>
    </header>
    <footer hidden={expanded}>
     <div className="screen-actions" data-glass-group="row">
   <div className="import">
    <Button id="pick" aria-label={input===demo?'Add screenshot or video':video?'Replace video':'Replace screenshot'} onClick={()=>picker.current.click()} title={'Drop a screenshot or video, or paste with '+shortcut}>
      {input===demo?<Plus className="mobile-icon"/>:<RefreshCw className="mobile-icon"/>}
      <span>{input===demo?'Add media':'Replace'}</span>
    </Button>
    {input!==demo&&<Button icon={<X/>} aria-label={video?'Remove video':'Remove screenshot'} title={video?'Remove video':'Remove screenshot'} onClick={restore}/>}
   </div>
   <div className="tools">
    {!expanded&&<Button className="trigger" id="adjust" aria-label="Adjust" aria-expanded={isAdjust} title={mode?'Adjust device':'Adjust screen'} onClick={()=>toggle('adjust')}><SlidersHorizontal className="mobile-icon"/><span>Adjust</span></Button>}
    {adjustPanel&&<div ref={adjustPanel} inert={!isAdjust} data-closing={!isAdjust} className="frost popup controls" role="group" aria-label={mode?'Adjust device':'Adjust screen'}>
     <div className="topline"><strong>Adjust</strong>{adjusted&&<button className="reset" onClick={()=>{record();adjust(initialAdjust);if(mode)setLightAngle(studioAngle)}}>Reset</button>}<button className="close" aria-label="Close adjustments" onClick={()=>{setPanel('');document.getElementById('adjust').focus()}}><X/></button></div>
     {!!mode&&<LightDial value={lightAngle} onChange={v=>{if(v!==lightAngle){record();setLightAngle(v);quick(true)}}}/>}
     <Adjustment label="Brightness" value={settings.bright} min={55} max={125} onChange={v=>update('bright',v)}/>
     <Adjustment label="Reflection" value={settings.glass} onChange={v=>update('glass',v)}/>
     {cropped&&<Adjustment label={axis+' crop'} hint={axis==='Vertical'?'Drag ↕ on preview':null} value={settings.pos} onChange={v=>update('pos',v)}/>}
    </div>}

   </div>
   {!!mode&&!expanded&&<div className="layer-tools">
    <Button id="layers" className="trigger" onClick={()=>toggle('layers')} aria-label="Export layers" title="Export layers for Figma or After Effects"
     disabled={saving||!canExport} aria-expanded={panel==='layers'} aria-busy={!!layerTarget}>
     <Layers/><span>{layerTarget?'Preparing…':'Layers'}</span>
    </Button>
    {layersPanel&&<div ref={layersPanel} inert={panel!=='layers'} className="frost popup layer-options" role="group" aria-label="Layer export">
     <button onClick={()=>layers(__FIGMA__?'insert':'figma')}><Copy/>{__FIGMA__?'Insert layers':'Copy to Figma'}</button>
     <button onClick={()=>layers('zip')}><Download/>Download layers<small>ZIP</small></button>
    </div>}
   </div>}
     </div>
   <div className="export" data-glass-group="row">
    <Button id={formatId} className="trigger" onClick={()=>toggle('format')} aria-expanded={isSize} aria-label={mode?formatLabel+', '+(fixedAspect||fluid?'':'Auto ')+frameLabel+', '+savedBackgrounds[background]:formatLabel} title={mode?formatLabel:pixels}>
     {mode?<><Swatch value={background}/>{frameLabel}</>:format<2?ratio+' ' +(format?'HD':'4K'):ratio}<ChevronDown className="down"/>
    </Button>
    {sizePanel&&<div ref={sizePanel} inert={!isSize} data-closing={!isSize} className="frost popup sizes" role="group" aria-label={formatLabel}>
     {mode?<><FrameOptions fixed={fixedAspect} automatic={automatic} original={originalAspect}
      choose={value=>{captureControls();setFixedAspect(value);setDone(null);setPanel('');document.getElementById('background').focus({preventScroll:true})}}/>
     <div className="background-options" role="group" aria-label="Background">
      {Object.entries(backgrounds).map(([key,label])=><button key={key} aria-pressed={background===key} onClick={()=>{setBackground(key);setDone(null);setPanel('');document.getElementById(formatId).focus({preventScroll:true})}}>
       <Swatch value={key}/><span>{label}</span></button>)}
     </div></>:[...formats,['Auto',formats[autoFormat][1]]].map(([label,px],i)=><button key={i} aria-pressed={i===(photoFormat??formats.length)} onClick={()=>{captureControls();setFormat(i===formats.length?null:i);setPanel('');document.getElementById('format').focus({preventScroll:true})}}>
      <span>{label}</span><small>{px}</small><Check/></button>)}
    </div>}
    <Button id="save" className="trigger" aria-label={encoding?'Cancel video export':exportMenu?'Export':video?'Export video':'Export'}
     disabled={saving?!encoding:!canExport} aria-expanded={exportMenu?panel==='save':undefined} aria-busy={exporting}
     onClick={()=>exportMenu&&!saving?toggle('save'):download(!!video)}
     title={encoding?'Cancel video export':exportMenu?'Export image or video':video?mode?'Export transparent WebM':'Export video':'Download PNG'}>
      {!exporting&&(done===composition?<Check className="mobile-icon"/>:<Download className="mobile-icon"/>)}<span aria-live="polite" key={exporting?"busy":done===composition?"done":"ready"}>{exporting?encoding?<span className="export-progress">{percent}%<X aria-hidden="true"/></span>:"Saving":done===composition?"Saved":video&&mode&&alpha?'WebM':'Export'}</span>
    </Button>
    {savePanel&&exportMenu&&<div ref={savePanel} inert={panel!=='save'} className="frost popup export-options" role="group" aria-label="Export as">
     <button onClick={()=>download(false)}>Image<small>PNG</small></button>
     <button onClick={()=>download(true)}>Video<small>{video?'Full clip':animated?track.duration+'s':loopSeconds+'s loop'}</small></button>
    </div>}
   </div>
    </footer>
   </section>
  </div>
  {video&&!catalog&&!expanded&&!timeline&&<Timeline video={video} pause={()=>play(false)} disabled={saving}/>}
  {!!mode&&!expanded&&<div className="orbit-tools">
   {timeline&&!catalog&&<MotionTrack key={input.file?.name} track={track} editId={editId} cursor={cursor} setTrack={next=>{setTrack(next);setDone(null)}} video={video} play={play} disabled={saving||!!projects||!!panel}
    capture={()=>({rotation,orbit,angle:lightAngle,scale,x:view.current?.x??0,y:view.current?.y??0,finish,...settings})}
    apply={pose=>{
     rotate(pose.rotation);setOrbit(pose.orbit??[0,0]);setLightAngle(pose.angle);pan.current?.pose(pose);quick(true)
     if(pose.finish&&pose.finish!==finish)setFinish(sc.device,pose.finish)
     if(pose.bright!==undefined){
      const {bright,glass,pos}=pose
      adjust(old=>old.bright===bright&&old.glass===glass&&old.pos===pos?old:{bright,glass,pos})
     }
    }}/>}
   <Finishes device={sc.device} group="editor-finish" value={finish} onChange={(device,color)=>{record();setFinish(device,color)}}/>
   <span className="gesture">
    <span aria-hidden={!cameraMode}><Camera/>Drag to orbit · Shift-drag to pan</span>
    <span aria-hidden={cameraMode||moving||zoomed}><Rotate3d/>Drag to rotate · Scroll to tilt</span>
    <span aria-hidden={cameraMode||moving||!zoomed}><Rotate3d/>Drag to rotate · Shift-drag to pan</span>
    <span aria-hidden={!moving}><Move/>Drag to move · Click Move again to rotate</span>
   </span>
   <div className="orbit-actions" data-glass-group="row">
    {!__FIGMA__&&<Button icon={<Diamond/>} title="Animate" aria-label="Animate" aria-expanded={timeline}
     onClick={()=>{setTimeline(!timeline);if(video)play(false)}}/>}
    {moveButton}
    <Button icon={<RotateCcw/>} title="Reset rotation" aria-label="Reset rotation" onClick={()=>{record();setMoving(false);setCameraMode(false);setOrbit([0,0]);zoom();quick(false);rotate(front)}}/>
   </div>
  </div>}
  {!mode&&<nav data-portrait={aspect<=1} className="rail" aria-label="Mockups">
   <Button className="prev" icon={<ChevronLeft/>} title="Previous (←)" aria-label="Previous mockup" onClick={()=>step(-1)}/>
   <div ref={strip} className="strip" style={{"--count":rail.length}} role="group" aria-label="Scenes">
     <span key={mode} hidden aria-hidden="true" className="marker"/>
     {rail.map(s=><button className="thumb" key={baseId(s.id)} aria-label={s.name} title={s.name} aria-pressed={sc===s} onClick={()=>pick(s)}>
       <canvas id={'thumb'+s.id} width="320" height="180" aria-hidden="true"/></button>)}
   </div>
   <Button className="next" icon={<ChevronRight/>} title="Next (→)" aria-label="Next mockup" onClick={()=>step(1)}/>
  </nav>}
 </main>
  {dropping&&<div ref={dropping} className="drop"><div data-glass-host="" className="frost"><Glass still/>Drop screenshot or video</div></div>}
  {toastPanel&&<div ref={toastPanel} data-glass-host="" className="frost notice" role="status"><Glass still/>{status||lastStatus.current}</div>}
 </>
}
demo.decode().then(()=>createRoot(document.getElementById('root')).render(<Editor/>))
