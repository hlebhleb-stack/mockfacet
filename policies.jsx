import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft} from 'lucide-react'

const email='glebaaagleb@gmail.com'
const owner='Dihtievsky Gleb'
const notices={
 privacy:{
  label:'Privacy',title:'Privacy policy',
  content:<>
   <p>{owner} operates MockFacet and is responsible for how the site handles your information.</p>
   <h2>Files and preferences</h2>
   <p>Your browser creates the mockup on your device. Images and videos you open in the editor stay there. Reloading clears the current project, so download your work before leaving.</p>
   <p>Search runs locally. Your browser remembers saved and recent mockup IDs and the lighting you chose until you change them or clear site data.</p>
   <h2>Hosting</h2>
   <p>Vercel hosts mockfacet.com. It may process your IP address, approximate location, browser details and request logs. We rely on our legitimate interest in delivering the site, fixing errors and preventing abuse. See <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noopener noreferrer">Vercel’s privacy notice</a> for details about data transfers and retention.</p>
   <h2>Accounts</h2>
   <p>MockFacet currently works without an account. When registration opens, we may use an email address, an account ID and sign-in records to verify your identity, maintain your session and help you recover access. We’ll explain which details are required, who processes them and how to delete them before you register.</p>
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
   <p>Keep a copy of your originals. Refreshing the page resets the editor, and available export formats depend on your browser.</p>
   <h2>Templates and exports</h2>
   <p>You can combine a scene or device with your content and download the result. Check third-party rights before publishing. Access to the editor does not transfer rights to the underlying templates, models or trademarks.</p>
   <p>MockFacet is independent of Apple. Apple and iPhone are trademarks of Apple Inc. Device renders may differ from the physical product.</p>
   <h2>Access</h2>
   <p>When registration becomes available, use an email address you control. Keep your sign-in details private and report any unauthorized use of your account.</p>
   <p>Do not use MockFacet to impersonate others, mislead people, disrupt the service or access someone else’s account.</p>
  </>
 },
 cookies:{
  label:'Cookies',title:'Cookies and storage',
  content:<>
   <p>MockFacet uses browser storage to remember your choices. The editor sets no advertising or analytics cookies.</p>
   <h2>On this device</h2>
   <p>Saved keeps the IDs of mockups you mark with a heart. Recent keeps the last 24 mockup IDs you opened. For scenes with two lighting options, the browser remembers your last choice.</p>
   <p>These entries contain no images or videos. They stay until you change them or clear site data. If you block storage, your choices may last only for this visit.</p>
   <h2>Sign-in cookies</h2>
   <p>Accounts aren’t available yet. When sign-in launches, we may use session cookies to keep you signed in and protect your account. We’ll list their purpose and lifetime here before launch.</p>
   <h2>Clearing site data</h2>
   <p>Tap the heart again to remove a saved mockup. To reset everything, find mockfacet.com in your browser’s site data settings and clear its data. Download work in progress first. Files already on your device won’t be affected.</p>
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
    if(!active)e.currentTarget.focus({preventScroll:true})
    if(active!==id)onOpen(id)
   }}><span>{label}</span></a>)}
  <span ref={line} className="policy-line" aria-hidden="true"/>
 </nav>
}

export function CatalogFooter({onOpen}){
 return <footer className="catalog-footer">
  <span>© <span className="year">{new Date().getFullYear()} </span>MockFacet</span>
  <Links onOpen={onOpen}/>
  <nav className="social-links" aria-label="MockFacet links">
   <a href="https://github.com/hlebhleb-stack/mockfacet" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
     <path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.73 1.16 1.73 1.16 1 1.72 2.64 1.22 3.28.94.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15a10.77 10.77 0 0 1 5.64 0c2.15-1.46 3.1-1.15 3.1-1.15.61 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.15 5.55.41.35.77 1.03.77 2.08v3.1c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z"/>
    </svg>
   </a>
   <a href="https://x.com/mockfacet" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" title="X (Twitter)">
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
     <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.585-6.64 7.585H.47l8.6-9.835L0 1.154h7.594l5.243 6.932 6.064-6.933Zm-1.29 19.492h2.039L6.488 3.24H4.3Z"/>
    </svg>
   </a>
  </nav>
 </footer>
}

export function PolicyDialog({id,onOpen,onDismiss}){
 const modal=useRef(null)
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
   <button aria-label="Back to catalog" onClick={onDismiss}><ArrowLeft aria-hidden="true"/></button>
   <Links active={id} onOpen={onOpen}/>
  </header>
  <article>
   <h1 id="policy-title" tabIndex={-1}>{title}</h1>
   <time dateTime="2026-12-15">December 15, 2026</time>
   {content}
   <address>{owner}<br/><a href={'mailto:'+email}>{email}</a></address>
  </article>
 </dialog>
}
