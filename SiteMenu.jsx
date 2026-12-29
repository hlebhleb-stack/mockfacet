import {useEffect,useRef,useState} from 'react'
import {Menu,UserRound,FolderOpen,Heart,History,LayoutGrid,Mail} from 'lucide-react'
import {ThemeButton,Button} from './controls'
import {usePanel} from './motion'
import {email} from './policies'

export function SiteMenu({catalog,onBrowse,onProjects,account,user,loading}){
 const [open,show]=useState(false)
 const root=useRef(),trigger=useRef()
 const panel=usePanel(open)
 useEffect(()=>{
  if(!open)return
  if(!catalog){show(false);return}
  const away=e=>{if(!root.current?.contains(e.target))show(false)}
  document.addEventListener('pointerdown',away,true)
  document.addEventListener('focusin',away)
  return ()=>{
   document.removeEventListener('pointerdown',away,true)
   document.removeEventListener('focusin',away)
  }
 },[open,catalog])
 function close(){
  trigger.current.focus({preventScroll:true})
  show(false)
 }
 return <div className="site-tools" ref={root} onKeyDown={e=>{
  if(e.key==='Escape'&&open){e.stopPropagation();close()}
 }}>
  <Button ref={trigger} aria-label="Site menu" aria-expanded={open} icon={<Menu/>} onClick={()=>show(!open)}/>
  {panel&&<nav ref={panel} className="site-menu frost" aria-label="MockFacet" inert={!open}
   onClick={e=>{if(e.target.closest('button,a'))close()}}>
   <section>
    <button onClick={()=>onBrowse('All')}><LayoutGrid/>All mockups</button>
    <button onClick={()=>onBrowse('Saved')}><Heart/>Saved</button>
    <button onClick={()=>onBrowse('Recent')}><History/>Recent</button>
    {user&&<button onClick={onProjects}><FolderOpen/>My projects</button>}
   </section>
   <section>
    <ThemeButton menu/>
    {account&&<button disabled={loading} onClick={()=>account('login',trigger.current)}><UserRound/>{user?'Account settings':'Log in'}</button>}
    <a href={'mailto:'+email}><Mail/>Support</a>
   </section>
  </nav>}
 </div>
}
