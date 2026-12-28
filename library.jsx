import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react'
import {Glass} from './glass'
import {Backdrop} from './BackdropLayer'
import {Button,Finishes,Lighting} from './controls'
import {Search,Heart,X,Rotate3d,ChevronDown,Check,Plus,RefreshCw} from 'lucide-react'
import {baseId,lightingFor,studioAngle} from './lighting.mjs'
import {indexCatalog} from './search.mjs'
import {indexCollections} from './collections.mjs'
import {fadeFinish,fillHeart,showCover} from './motion'
import {requestFrame} from './renderer'
import {CatalogFooter} from './policies'
import {AccountButton,auth} from './accounts'
import {createLibrary} from './library-sync'
import mockfacet from './mockfacet.svg'

const search=indexCatalog(scenes)
const {cardId,cards}=indexCollections(scenes)
const sceneById=new Map(scenes.map(s=>[s.id,s]))
const coverRotation=[36,-6,0]
const filters=['All','Scenes','Devices','Saved','Recent']
const mobileCatalog=matchMedia('(max-width:999px)')
function subscribeLayout(change){
 mobileCatalog.addEventListener('change',change)
 return ()=>mobileCatalog.removeEventListener('change',change)
}
const examples=['In hand','Transparent','Front view']
function CatalogFilter({value,onChange,open}){
 const [expanded,show]=useState(false)
 const root=useRef(),trigger=useRef(),menu=useRef()
 useLayoutEffect(()=>{
  if(!expanded)return
  if(!open){show(false);return}
  menu.current.querySelector('[aria-checked=true]').focus({preventScroll:true})
  const dismiss=e=>{if(!root.current?.contains(e.target))show(false)}
  document.addEventListener('pointerdown',dismiss,true)
  document.addEventListener('focusin',dismiss)
  return ()=>{
   document.removeEventListener('pointerdown',dismiss,true)
   document.removeEventListener('focusin',dismiss)
  }
 },[expanded,open])
 function close(){
  show(false)
  trigger.current.focus({preventScroll:true})
 }
 function key(e){
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){close();return}
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){
   const match=filters.findIndex(name=>name.toLowerCase().startsWith(e.key.toLowerCase()))
   if(match!==-1)menu.current.querySelector('[data-index="'+match+'"]').focus()
   return
  }
  const index=Number(e.target.dataset.index)
  const next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:filters.length-1}[e.key]
  if(next===undefined)return
  e.preventDefault()
  menu.current.querySelector('[data-index="'+((next+filters.length)%filters.length)+'"]').focus()
 }
 return <div className="categories" ref={root}>
  <Button ref={trigger} aria-haspopup="menu" aria-expanded={expanded}
   aria-controls="catalog-filters" aria-label={'Filter mockups, '+value}
   onClick={()=>show(!expanded)}
   onKeyDown={e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();show(true)}}}>
   {value}<ChevronDown aria-hidden="true"/>
  </Button>
  <div ref={menu} className="frost filter-menu" inert={!expanded} role="menu" id="catalog-filters"
   aria-label="Filter mockups" onKeyDown={key}>
   {filters.map((name,i)=><button key={name} data-index={i} tabIndex={-1} role="menuitemradio"
    aria-checked={name===value} onClick={()=>{onChange(name);close()}}>
    {name}<Check aria-hidden="true"/>
   </button>)}
  </div>
 </div>
}
export const library=createLibrary(auth,accountConfig,cardId,cards(scenes).map(card=>card.id))
export const remember=library.remember

function DeviceCover({covers,finish,id,onError}){
 const current=useRef(null)
 useLayoutEffect(()=>showCover(current.current),[finish])
 return <span className="cover-stack">
  {Object.entries(covers).map(([name,src])=>
   <img key={name} data-finish={name} data-scene={name===finish?id:undefined} ref={name===finish?current:null}
    src={src} draggable={false} decoding="async" alt="" onError={()=>onError(src)}
    onLoad={e=>{
     e.currentTarget.dataset.ready='true'
     if(e.currentTarget===current.current)showCover(current.current)
    }}/>)}
 </span>
}

// Rasterize uploaded screens near the viewport.
function usePreviews(grid,open,items,input,settings,demo,missing,colors){
 const painted=useRef(new WeakMap())
 useLayoutEffect(()=>{
  for(const target of grid.current.querySelectorAll('canvas[data-scene]')){
   target.width=target.height=1
   delete target.dataset.ready
   painted.current.delete(target)
  }
 },[grid,input])
 useEffect(()=>{
  if(!open)return
  let stopped=false,painting=false
  const queue=new Set(),visible=new Set()
  async function fill(){
   if(painting)return
   painting=true
   while(queue.size&&!stopped){
    const target=queue.values().next().value
    queue.delete(target)
    const sc=sceneById.get(Number(target.dataset.scene))
    const color=sc.photo?null:colors[sc.device]
    const previous=painted.current.get(target)
    if(previous?.settings===settings&&previous.color===color)continue
    try{
     const width=sc.photo?Math.min(1440,Math.ceil(target.clientWidth*devicePixelRatio/160)*160):960
     const c=await requestFrame('library',sc,input,Math.max(640,width),{...settings,device:sc.device,cover:true,rotation:sc.photo?null:coverRotation,finish:color})
     if(stopped)return
     if(!c)continue
     if(!visible.has(target)||!target.isConnected)continue
     if(color&&previous&&previous.color!==color)fadeFinish(target)
     target.width=c.width;target.height=c.height
     target.getContext('2d').drawImage(c,0,0)
     painted.current.set(target,{settings,color})
     if(color)target.dataset.finish=color
     target.dataset.ready='true'
    }catch{if(!stopped&&visible.has(target))target.dataset.ready='error'}
   }
   painting=false
  }
  const obs=new IntersectionObserver(changes=>{
   for(const {isIntersecting,target} of changes){
    if(isIntersecting){visible.add(target);queue.add(target)}
    else{
     visible.delete(target)
     queue.delete(target)
     target.width=target.height=1
     delete target.dataset.ready
     painted.current.delete(target)
    }
   }
   fill()
  },{root:grid.current,rootMargin:'280px'})
  for(const canvas of grid.current.querySelectorAll('canvas[data-scene]'))obs.observe(canvas)
  return ()=>{stopped=true;obs.disconnect()}
 },[grid,open,items,input,settings,demo,missing,colors])
}

export function Library({open,onNotice,onProjects,lighting,setLighting,input,settings,colors,setFinish,pick,uploaded,upload,remove,background}){
 const mobile=useSyncExternalStore(subscribeLayout,()=>mobileCatalog.matches)
 const [shortSearch,compact]=useState(false)
 const field=useRef(),grid=useRef(),position=useRef(0),last=useRef(),press=useRef()
 const [query,type]=useState(''),[scope,filter]=useState('All')
 const collection=useSyncExternalStore(library.subscribe,library.snapshot)
 const {saved,recent,user,failed,loading}=collection
 const personal=scope==='Saved'||scope==='Recent'
 useEffect(()=>{
  if(!user||!personal||!open)return
  library.refresh()
  const timer=setInterval(library.refresh,30000)
  return ()=>clearInterval(timer)
 },[user,personal,scope,open])
 const [missing,setMissing]=useState(()=>new Set())
 const [active,highlight]=useState(-1)
 useLayoutEffect(()=>{
  if(!open)return
  const observer=new ResizeObserver(([entry])=>compact(entry.contentRect.width<132))
  observer.observe(field.current)
  return ()=>observer.disconnect()
 },[open])
 const result=useMemo(()=>search(query),[query])
 const [leaving,holdOrder]=useState(null)
 const savedOrder=scope==='Saved'?(leaving&&leaving.user===user?leaving.order:saved):null
 const recentOrder=scope==='Recent'?recent:null
 const matchesByCard=useMemo(()=>{
  const matches=result.items
  if(scope==='Scenes')return cards(matches.filter(s=>s.photo))
  if(scope==='Devices')return cards(matches.filter(s=>!s.photo))
  if(scope==='Saved')return cards(matches,savedOrder)
  if(scope==='Recent')return cards(matches,recentOrder)
  const all=cards(matches)
  if(!query.trim())all.sort((a,b)=>Number(!!a.photo)-Number(!!b.photo))
  return all
 },[scope,result,query,savedOrder,recentOrder])
 // An explicit lighting search starts on the matching variant until the user switches it.
 const [override,setOverride]=useState(null)
 const items=useMemo(()=>matchesByCard.map(card=>{
  if(!lightingFor(card.id))return card
  const exact=result.items.filter(s=>baseId(s.id)===card.id)
  const id=override?.[card.id]===result||exact.length!==1?lighting[card.id]:exact[0].id
  return {...card,selected:sceneById.get(id)}
 }),[matchesByCard,result,lighting,override])
 const demo=!uploaded&&settings.bright===100&&settings.glass===30&&settings.pos===50
 usePreviews(grid,open,items,input,settings,demo,missing,colors)
 useLayoutEffect(()=>{
  if(!open)return
  grid.current.scrollTop=position.current
  const previous=document.getElementById('result-'+last.current)
  if(previous){
   previous.focus({preventScroll:true})
   const rect=previous.getBoundingClientRect()
   if(rect.bottom<=grid.current.querySelector('.catalog-bar').getBoundingClientRect().bottom||rect.top>=innerHeight)
    previous.scrollIntoView({block:'center'})
  }
 },[open])
 function toggle(sc,button){
  const saving=!saved.includes(sc.id)
  const animation=fillHeart(button.querySelector('.heart-fill'),saving)
  // Keep the unsaved card in place just long enough for the fill to recede.
  if(savedOrder&&!saving&&animation){
   const order=savedOrder.slice()
   holdOrder({user,order})
   const release=()=>holdOrder(current=>current?.order===order?null:current)
   animation.onfinish=animation.oncancel=release
  }else if(leaving)holdOrder(null)
  library.favorite(sc.id,saving)
 }
 function select(card){
  if(!card)return
  field.current.blur()
  last.current=card.id
  position.current=grid.current.scrollTop
  highlight(-1)
  pick(card.selected)
 }
 function change(value){
  type(value);highlight(-1);grid.current.scrollTop=0
 }
 function changeFilter(value){
  filter(value);highlight(-1);grid.current.scrollTop=0
 }
 function reset(value=''){
  filter('All');change(value)
  if(mobile)field.current.blur()
  else field.current.focus()
 }
 function key(e){
  if(e.isComposing||e.nativeEvent.isComposing)return
  if(e.key==='Escape'){
   if(query)change('')
   else field.current.blur()
   return
  }
  if(e.key==='Enter'){e.preventDefault();if(!items.length)field.current.blur();else select(items[Math.max(0,active)]);return}
  if(!items.length||!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return
  const horizontal=['ArrowLeft','ArrowRight'].includes(e.key)
  if(horizontal&&(active<0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey))return
  e.preventDefault()
  const cards=[...grid.current.querySelectorAll('.entry')]
  let next=active<0?(e.key==='ArrowUp'?cards.length-1:0):active
  if(active>=0){
   if(horizontal)next+=e.key==='ArrowLeft'?-1:1
   else{
    const a=cards[active].getBoundingClientRect()
    let best=Infinity
    cards.forEach((card,i)=>{
     const r=card.getBoundingClientRect()
     const dy=(r.top-a.top)*(e.key==='ArrowUp'?-1:1)
     const score=dy*5+Math.abs(r.left+r.width/2-a.left-a.width/2)
     if(dy>2&&score<best){best=score;next=i}
    })
   }
  }
  next=Math.max(0,Math.min(next,cards.length-1))
  highlight(next);cards[next].scrollIntoView({block:'nearest'})
 }
 const limited=scope!=='All'&&result.items.length>0
 const emptyList=!query.trim()&&(scope==='Recent'||scope==='Saved')
 return <section className="catalog" aria-label="Mockup catalog" hidden={!open} ref={grid}>
  <div className="catalog-bar" data-glass-group="row">
   <button type="button" data-glass-host="" className="catalog-brand frost" aria-label="MockFacet home" onClick={()=>{filter('All');change('')}}>
    <Glass/>
    <img draggable={false} src={mockfacet} alt="" width="32" height="32"/>
   </button>
   <CatalogFilter value={scope} onChange={changeFilter} open={open}/>
   <div data-glass-host="" className="frost searchbox" role="search"><Glass fixedContent/>
    <Search aria-hidden="true"/>
    <input type="search" id="search" autoComplete="off" spellCheck={false} enterKeyHint="search" ref={field}
    aria-label="Search mockups" aria-controls="results" placeholder={mobile||shortSearch?'Search':'Search mockups'} value={query}
    aria-activedescendant={items[active]?'result-'+items[active].id:undefined}
    onChange={event=>change(event.currentTarget.value)} onKeyDown={key} onClick={()=>highlight(-1)} onBlur={()=>highlight(-1)}/>
    {query&&<button aria-label="Clear search" onClick={()=>{change('');field.current.focus()}}><X/></button>}
   </div>
   <div className="upload">
    {uploaded&&<Button aria-label={input.clip?'Remove video':'Remove screenshot'} onClick={remove} icon={<X/>}/>}
    <Button className="primary" onClick={upload} aria-label={uploaded?input.clip?'Replace video':'Replace screenshot':'Add screenshot or video'}>
     <span className="upload-label">{uploaded?'Replace':'Add media'}</span>
     {uploaded?<RefreshCw aria-hidden="true"/>:<Plus aria-hidden="true"/>}
    </Button>
    <AccountButton catalog={open} library={collection} refresh={library.refresh} onProjects={onProjects} onBrowse={name=>{type('');changeFilter(name)}}/>
   </div>
  </div>
  <div className="sr-only" role="status">{items.length} mockups</div>
  {personal&&failed&&<p className="sync-status" role="status">Sync paused. <button onClick={library.refresh}>Retry</button></p>}
  <div className="shelf" id="results">
   {items.map((card,i)=>{
    const {id,selected,photo}=card,finish=colors[selected.device]
    const name=photo?selected.name:selected.device
    const label=photo?name+', '+selected.device:name+', rotate 360°'
    // Keep both lighting layers mounted so reversing a fade never clears the card.
    const pair=lightingFor(id)
    const layers=pair?[sceneById.get(id),sceneById.get(pair.dark===id?pair.light:pair.dark)]:[selected]
    return <article data-glass-group="" data-id={id} className={'entry '+(photo?'photo':'cutout')} key={id} data-active={active===i}>
     <button id={'result-'+id} className="open-result" data-base={pair&&selected.id===id?true:undefined} data-lighting={pair?selected.id:undefined}
      aria-label={label} onPointerDown={e=>{press.current=[e.clientX,e.clientY]}}
      onClick={e=>{
       const start=press.current
       press.current=null
       if(e.detail&&start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>8)return
       select(card)
      }}>
      {open&&!photo&&background!=='transparent'&&<Backdrop value={background} size={448}/>}
      {layers.map(layer=>{
       if(!open&&!photo&&demo)return null
       const preview=photo?layer.preview:settings.lightAngle===studioAngle&&sceneById.get(id).covers?.[finish]
       if(!photo&&demo&&preview&&!missing.has(preview))return <DeviceCover key={layer.id} id={layer.id}
        covers={sceneById.get(id).covers} finish={finish} onError={src=>setMissing(old=>new Set(old).add(src))}/>
       return demo&&preview&&!missing.has(preview)?
       <img key={layer.id} data-scene={layer.id} draggable={false} src={preview} onLoad={e=>{
        e.currentTarget.dataset.ready="true"
       }} onError={()=>setMissing(old=>new Set(old).add(preview))} loading={i<2?"eager":"lazy"} decoding="async" alt=""/>:
       <canvas key={layer.id} data-scene={layer.id} width="1" height="1" aria-hidden="true"/>
      })}
     </button>
     {(!mobile||!photo)&&<div data-glass-host="" className="frost model-tag" aria-hidden="true"><Glass still/>
      <span>{mobile?selected.device.replace('iPhone ',''):selected.device}</span>
      {!photo&&<span className="angle-count"><Rotate3d/>360°</span>}
     </div>}
     {pair&&<Lighting scene={selected} onChange={id=>{setOverride(old=>({...old,[pair.cover]:result}));setLighting(id)}}/>}
     {!photo&&<Finishes device={selected.device} group={'catalog-finish-'+id} value={finish} onChange={setFinish}/>}
     <div data-glass-host="" className="frost heart" data-saved={saved.includes(id)}><Glass/>
      <button aria-pressed={saved.includes(id)} title={saved.includes(id)?'Remove from saved':'Save mockup'} aria-label={(saved.includes(id)?'Remove from saved: ':'Save ')+name} onClick={e=>toggle(card,e.currentTarget)}><Heart/><Heart className="heart-fill"/></button>
     </div>
    </article>
   })}
  </div>
  {!items.length&&personal&&loading&&<div className="empty" role="status">Loading {scope}…</div>}
  {!items.length&&!(personal&&(loading||failed))&&<div className="empty">
   <strong>{emptyList?(scope==='Saved'?'No saved mockups':'No recent mockups'):'No matching mockups'}</strong>
   {(!mobile||emptyList)&&<p>{emptyList?(scope==='Saved'?'Use the heart to keep a mockup here.':'Mockups you open will appear here.'):limited?'Try searching the whole library.':'Try a device, angle or setting.'}</p>}
   <div className="empty-actions" data-glass-group="row">
    {limited?<button data-glass-host="" className="frost" onClick={()=>changeFilter('All')}><Glass/>Show all</button>:examples.map(item=><button data-glass-host="" className="frost" key={item} onClick={()=>reset(item)}><Glass/>{item}</button>)}
   </div>
  </div>}
  <CatalogFooter onOpen={onNotice}/>
 </section>
}
