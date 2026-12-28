import {Glass} from './glass'
import {usePanel} from './motion'
import {useLayoutEffect,useRef,useState} from 'react'
import {BackButton} from './controls'
import {GitHubLogo,XLogo} from './provider-logos'

export const email='glebaaagleb@gmail.com'
const owner='Dihtievsky Gleb'
const notices={
 privacy:{
  label:'Privacy',title:'Privacy policy',
  content:<>
   <p>{owner} operates MockFacet and is responsible for how the site handles your information.</p>
   <h2>Files and preferences</h2>
   <p>Your browser creates the mockup on your device. Opening a file, marking a favorite or exporting a mockup keeps your media on this device. Reloading clears unsaved edits.</p>
   <h2>Projects</h2>
   <p>When you save a project, MockFacet stores the project name, settings, preview, modification time and original media in Supabase under your account. This lets you reopen and edit it on another device. Other users cannot browse your projects.</p>
   <p>You can delete a project and its file under Account → Projects. If you saved a separate copy, delete it separately. Clearing your browser data leaves cloud projects in your account.</p>
   <p>Search runs locally. Your browser remembers your lighting choices. As a guest, your saved and recent mockups stay in this browser.</p>
   <h2>Hosting</h2>
   <p>Vercel hosts mockfacet.com. It may process your IP address, approximate location, browser details and request logs. We rely on our legitimate interest in delivering the site, fixing errors and preventing abuse. See <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noopener noreferrer">Vercel’s privacy notice</a> for details about data transfers and retention.</p>
   <h2>Accounts</h2>
   <p>When you sign in, saved cards from this browser move to your account. Guest viewing history stays on this device. While signed in, MockFacet stores the IDs and timestamps of cards you save, remove or open in Supabase so Saved and Recent work across devices.</p>
   <p>MockFacet works without an account. If you choose to sign in, Supabase Auth processes your email address, account ID, and sign-in records. A social sign-in provider may share your account identifier and profile details with Supabase. Email the contact below to request deletion of your account.</p>
   <h2>Privacy requests</h2>
   <p>If you email us, we use your address and message to respond and keep the correspondence as needed to resolve your request.</p>
   <p>Depending on where you live, you can ask for a copy, correction or deletion of your data, restrict or object to processing, withdraw consent or contact a data protection authority.</p>
  </>
 },
 terms:{
  label:'Terms',title:'Terms of use',
  content:<>
   <p>These terms cover the MockFacet editor and the templates you use to make mockups.</p>
   <h2>Your work</h2>
   <p>You keep your rights to your own designs. Only use images, videos and other material you have permission to use. Check your mockup for private information before sharing it.</p>
   <p>Keep a copy of your originals. Refreshing the page discards unsaved edits, and available export formats depend on your browser.</p>
   <h2>Templates and exports</h2>
   <p>You can combine a scene or device with your content and download the result. Check third-party rights before publishing. Access to the editor does not transfer rights to the underlying templates, models or trademarks.</p>
   <p>MockFacet is independent of Apple. Apple and iPhone are trademarks of Apple Inc. Device renders may differ from the physical product.</p>
   <h2>Access</h2>
   <p>If you register, use an email address you control. Keep your sign-in details private and report any unauthorized use of your account.</p>
   <p>Do not use MockFacet to impersonate others, mislead people, disrupt the service or access someone else’s account.</p>
  </>
 },
 cookies:{
  label:'Cookies',title:'Cookies and storage',
  content:<>
   <p>MockFacet uses browser storage to remember your choices. The editor sets no advertising or analytics cookies.</p>
   <h2>On this device</h2>
   <p>Saved keeps the IDs of mockups you mark with a heart. Recent remembers mockups you opened. For scenes with two lighting options, the browser remembers your last choice.</p>
   <p>These entries contain no images or videos. They stay until you change them or clear site data. If you block storage, your choices may last only for this visit.</p>
   <h2>Sign-in storage</h2>
   <p>The browser remembers which sign-in method to label “Last used”. It keeps a copy of your account library while signed in. If a change cannot sync, this browser keeps it for the same account to retry.</p>
   <p>If you sign in, MockFacet stores session tokens in your browser’s local storage to keep you signed in. Signing out clears the session from this browser. The sign-in provider may use cookies on its own website.</p>
   <h2>Clearing site data</h2>
   <p>Tap the heart again to remove a saved mockup. Clearing site data for mockfacet.com removes local preferences and pending changes. Your synced library stays in your account. Download work in progress first.</p>
  </>
 }
}

export function currentNotice(){
 const id=location.hash.slice(1)
 return Object.hasOwn(notices,id)?id:null
}

function Links({active,onOpen}){
 const nav=useRef(null),line=useRef(null)
 const [hover,setHover]=useState(null)
 const selected=hover||active
 useLayoutEffect(()=>{
  const bar=nav.current,mark=line.current
  const label=bar.querySelector('[data-highlight] span')
  if(!label){
   mark.removeAttribute('data-visible')
   return
  }
  function align(){
   const rect=label.getBoundingClientRect()
   if(!rect.width)return
   const x=rect.left-bar.getBoundingClientRect().left
   // Fade in at the first label, then glide across gaps between links.
   mark.toggleAttribute('data-glide',mark.hasAttribute('data-visible'))
   mark.style.transform='translateX('+x+'px) scaleX('+rect.width+')'
   mark.setAttribute('data-visible','')
  }
  align()
  const observer=new ResizeObserver(align)
  observer.observe(bar)
  observer.observe(label)
  return ()=>observer.disconnect()
 },[selected])
 return <nav ref={nav} className="policy-links" aria-label="Policies"
  onPointerLeave={()=>setHover(null)} onPointerCancel={()=>setHover(null)}>
  {Object.entries(notices).map(([id,{label}])=>
   <a key={id} href={'#'+id} aria-current={active===id?'page':undefined}
    data-highlight={selected===id?'':undefined}
    onPointerEnter={e=>{if(e.pointerType!=='touch')setHover(id)}}
    onClick={e=>{
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    if(!active){
     if(e.detail===0)e.currentTarget.focus({preventScroll:true})
     else e.currentTarget.blur()
    }
    if(active!==id)onOpen(id)
   }}><span>{label}</span></a>)}
  <span ref={line} className="policy-line" aria-hidden="true"/>
 </nav>
}

export function CatalogFooter({onOpen}){
 return <footer className="catalog-footer">
  <span>© <span className="year">{new Date().getFullYear()} </span>MockFacet</span>
  <Links onOpen={onOpen}/>
  <nav className="social-links" data-glass-group="row" aria-label="MockFacet links">
   <a data-glass-host="" href="https://github.com/hlebhleb-stack/mockfacet" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
    <Glass shadow={false}/><GitHubLogo/>
   </a>
   <a data-glass-host="" href="https://x.com/mockfacet" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" title="X (Twitter)">
    <Glass shadow={false}/><XLogo/>
   </a>
  </nav>
 </footer>
}

export function PolicyDialog({id,onOpen,onDismiss}){
 const modal=usePanel(!!id)
 const previous=useRef(id)
 useLayoutEffect(()=>{if(id)previous.current=id},[id])
 return modal?<PolicySheet modal={modal} id={id||previous.current} onOpen={onOpen} onDismiss={onDismiss}/>:null
}

function PolicySheet({modal,id,onOpen,onDismiss}){
 useLayoutEffect(()=>{
  const dialog=modal.current
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 useLayoutEffect(()=>{
  const dialog=modal.current
  dialog.scrollTop=0
  dialog.querySelector('h1').focus({preventScroll:true})
 },[id])
 const {title,content}=notices[id]
 return <dialog ref={modal} className="policy" aria-labelledby="policy-title"
  onCancel={e=>{e.preventDefault();onDismiss()}}>
  <header>
   <BackButton label="Back to catalog" onClick={onDismiss}/>
   <Links active={id} onOpen={onOpen}/>
  </header>
  <article key={id}>
   <h1 id="policy-title" tabIndex={-1}>{title}</h1>
   <time dateTime="2026-12-17">December 17, 2026</time>
   {content}
   <address>{owner}<br/><a href={'mailto:'+email}>{email}</a></address>
  </article>
 </dialog>
}
