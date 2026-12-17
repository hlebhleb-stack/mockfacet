import {animateSurface,useDialogHeight} from './motion'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {CloudUpload,FolderOpen,Trash2,X} from 'lucide-react'
import {deleteProject,listProjects,loadProject,ProjectError,saveProject} from './project-store'
import {release} from './video'

// Reproduce the same crop in the small library preview. Keep the original file
// separate from this thumbnail so reopening never recompresses the screen.
export function projectThumbnail(hero,settings){
 const thumb=document.createElement('canvas')
 const {view,background}=settings
 const aspect=view?.aspect??hero.width/hero.height
 thumb.width=Math.max(1,Math.round(240*Math.min(1,aspect)))
 thumb.height=Math.max(1,Math.round(240/Math.max(1,aspect)))
 const g=thumb.getContext('2d'),w=thumb.width,h=thumb.height
 g.fillStyle='#eeeef0'
 g.fillRect(0,0,w,h)
 if(view&&background!=='transparent')g.drawImage(hero.parentNode.querySelector('.backdrop'),0,0,w,h)
 if(view){
  const side=Math.min(w,h),size=side*view.scale
  g.drawImage(hero,(w-size)/2+view.x*side,(h-size)/2+view.y*side,size,size)
 }else g.drawImage(hero,0,0,w,h)
 return thumb.toDataURL('image/jpeg',.76)
}

export function ProjectDialog({user,snapshot,active,onSaved,onOpen,onClose,onDelete}){
 const ref=useRef(),name=useRef(),alive=useRef(true)
 const [items,setItems]=useState([]),[more,setMore]=useState(false)
 const [busy,setBusy]=useState(''),[error,setError]=useState('')
 const [confirm,setConfirm]=useState(null)
 async function dismiss(done=onClose){
  const dialog=ref.current
  if(!dialog?.open||dialog.hasAttribute('data-closing'))return
  dialog.setAttribute('data-closing','')
  await animateSurface(dialog,false)?.finished.catch(()=>{})
  if(alive.current)done()
 }
 async function run(label,action){
  if(busy||ref.current?.hasAttribute('data-closing'))return
  setError('');setBusy(label)
  try{await action()}catch(e){
   if(alive.current)setError(e instanceof ProjectError?e.message:'Could not reach your projects. Check your connection and try again.')
  }finally{if(alive.current)setBusy('')}
 }
 async function refresh(offset=0){
  const rows=await listProjects(user,offset)
  setItems(old=>offset?[...old,...rows]:rows)
  setMore(rows.length===20)
 }
 useLayoutEffect(()=>{
  const dialog=ref.current
  dialog.showModal()
  animateSurface(dialog,true)
  const field=name.current
  const events=new AbortController()
  if(field){
   // Focus within the original tap. WebKit may collapse the range as the
   // keyboard comes up. Never reselect after the user edits or moves the caret.
   const initial=field.value
   const {signal}=events
   const selectName=()=>{
    if(!signal.aborted&&document.activeElement===field&&field.value===initial)
     field.setSelectionRange(0,initial.length)
   }
   field.focus({preventScroll:true})
   for(const event of ['pointerdown','keydown','beforeinput','input','compositionstart','blur'])
    field.addEventListener(event,()=>events.abort(),{signal})
   selectName()
   window.visualViewport?.addEventListener('resize',selectName,{once:true,signal})
   Promise.allSettled(dialog.getAnimations().map(a=>a.finished)).then(()=>requestAnimationFrame(selectName))
  }
  return ()=>{events.abort();alive.current=false;dialog.close()}
 },[])
 useDialogHeight(ref,[items.length,confirm?.id,busy,error].join(':'))
 useEffect(()=>{if(!snapshot)run('Loading…',()=>refresh())},[])
 function save(copy){
  const title=name.current.value.trim()
  if(!title){name.current.focus();setError('Enter a project name.');return}
  run('Saving…',async()=>{
   const result=await saveProject(user,copy?null:active,title,snapshot)
   if(alive.current)await dismiss(()=>onSaved(result))
  })
 }
 function open(item){
  run('Opening…',async()=>{
   const result=await loadProject(user,item)
   if(alive.current)await dismiss(()=>onOpen(result))
   else if(result.input?.clip)release(result.input.clip)
  })
 }
 function remove(){
  run('Deleting…',async()=>{
   await deleteProject(user,confirm)
   setItems(old=>old.filter(row=>row.id!==confirm.id))
   onDelete(confirm)
   setConfirm(null)
  })
 }
 const title=snapshot?'Save project':confirm?'Delete project?':'Projects'
 return <dialog ref={ref} className="account-dialog frost projects" data-naming={snapshot?'':undefined} aria-labelledby="project-title"
  onCancel={e=>{e.preventDefault();if(!busy)confirm?setConfirm(null):dismiss()}}
  onClick={e=>{
   if(busy||e.target!==ref.current)return
   const box=ref.current.getBoundingClientRect()
   if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismiss()
  }}>
  <div className="account-heading">
   {snapshot?<CloudUpload/>:confirm?<Trash2/>:<FolderOpen/>}
   <h2 key={title} id="project-title">{title}</h2>
   <button className="close" aria-label="Close projects" disabled={!!busy} onClick={()=>dismiss()}><X/></button>
  </div>
  {snapshot?<form className="account-form" onSubmit={e=>{e.preventDefault();save(false)}}>
   <input ref={name} aria-label="Project name" maxLength={80} required autoComplete="off"
    autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="done"
    placeholder="Project name" defaultValue={active?.title??snapshot.title} disabled={!!busy}/>
   <p>{snapshot.file?'Your original file and settings':'Your settings'} will be saved privately to your account.</p>
   <button className="account-submit" disabled={!!busy}>{busy||(active?'Save changes':'Save project')}</button>
   {active&&<button type="button" className="project-text" disabled={!!busy} onClick={()=>save(true)}>Save a copy</button>}
  </form>:confirm?<>
   <p>“{confirm.title}” and its original file will be removed from your account. This cannot be undone.</p>
   <div className="account-providers library-links">
    <button disabled={!!busy} onClick={()=>setConfirm(null)}>Cancel</button>
    <button className="danger" disabled={!!busy} onClick={remove}>{busy||'Delete'}</button>
   </div>
  </>:<>
   {!items.length&&!busy&&!error&&<p>Open a mockup and use the cloud button to save your first project.</p>}
   {items.map(item=><div className="project-row" key={item.id}>
    <button className="project-open" disabled={!!busy} onClick={()=>open(item)}>
     {item.thumbnail?.startsWith('data:image/jpeg;base64,')&&<img src={item.thumbnail} alt=""/>}
     <span><strong>{item.title}</strong><small>{new Date(item.updated_at).toLocaleString('en',{dateStyle:'medium',timeStyle:'short'})}</small></span>
    </button>
    <button aria-label={'Delete '+item.title} disabled={!!busy} onClick={()=>{setConfirm(item);setError('')}}><Trash2/></button>
   </div>)}
   {busy&&<p className="sync-status" role="status">{busy}</p>}
   {!busy&&more&&!error&&<button className="project-text" onClick={()=>run('Loading…',()=>refresh(items.length))}>Load more</button>}
  </>}
  {error&&<p className="account-error" role="alert">{error}</p>}
  {error&&!snapshot&&<button className="project-text" disabled={!!busy} onClick={()=>{setConfirm(null);run('Loading…',()=>refresh())}}>Refresh projects</button>}
 </dialog>
}
