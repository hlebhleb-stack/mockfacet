import {SiteMenu} from './SiteMenu'
import {animateSurface,useDialogHeight} from './motion'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {X} from 'lucide-react'
import {createClient} from '@supabase/supabase-js'
import {Button} from './controls'
import {GoogleLogo, GitHubLogo, XLogo} from './provider-logos'
import mockfacet from './mockfacet.svg'

const providers = [
 ['google', 'Google', GoogleLogo],
 ['github', 'GitHub', GitHubLogo],
 ['x', 'X', XLogo]
]
const config = accountConfig
const enabledProviders = providers.filter(([id]) => config?.methods.includes(id))
export const client = config && location.protocol !== 'file:' ? createClient(config.url, config.key, {
 auth: {flowType: 'pkce'}
}) : null
export const auth = client?.auth

const lastKey='mockups/last-provider'
const requestKey='mockups/oauth-provider'
const callback=new URLSearchParams(location.search).has('code')
function lastProvider(){
 try{return localStorage.getItem(lastKey)}catch{return null}
}

export function AccountButton({catalog,library,refresh,onBrowse,onProjects}){
 const {user,saved,recent,failed,syncing}=library
 const [open, setOpen] = useState(false)
 const [last, setLast] = useState(lastProvider)
 const [mode, setMode] = useState('signup')
 const [email, setEmail] = useState('')
 const [code, setCode] = useState('')
 const [sent, setSent] = useState(false)
 const [pending, setPending] = useState(false)
 const [error, setError] = useState('')
 const dialog = useRef(null)
 const title = useRef(null)
 const keyboard = useRef(false)
 const busy = useRef(false)
 const showProjects=useRef(false)

 useEffect(() => {
  if(!auth) return
  const {data: {subscription}} = auth.onAuthStateChange((event, session) => {
   if(!session||!['SIGNED_IN','INITIAL_SESSION'].includes(event))return
   const identities=session.user.identities??[]
   const latest=identities.slice().sort((a,b)=>Date.parse(b.last_sign_in_at)-Date.parse(a.last_sign_in_at))[0]
   let method=latest?.provider??session.user.app_metadata?.provider
   try{
    const requested=sessionStorage.getItem(requestKey)
    if(callback&&requested&&identities.some(i=>i.provider===requested))method=requested
    sessionStorage.removeItem(requestKey)
   }catch{}
   if(method==='twitter')method='x'
   if(!config.methods.includes(method))return
   setLast(method)
   try{localStorage.setItem(lastKey,method)}catch{}
  })
  return () => subscription.unsubscribe()
 }, [])

 useLayoutEffect(() => {
  if(open && !dialog.current.open){
   dialog.current.showModal()
   animateSurface(dialog.current,true)
   title.current.focus({preventScroll:true})
  }
 }, [open])
 useDialogHeight(dialog,[open,user?.id,mode,sent,error].join(':'))

 const opener=useRef(null)
 function account(next,node){
  opener.current=node
  keyboard.current=node.matches(':focus-visible')
  switchMode(next)
  refresh()
  setOpen(true)
 }
 const menu=!__FIGMA__&&<SiteMenu {...{catalog,onBrowse,onProjects,user}} loading={user===undefined} account={auth&&account}/>
 if(!auth)return menu

 function switchMode(next){
  setMode(next)
  setSent(false)
  setCode('')
  setError('')
 }

 function close(){
  setOpen(false)
  switchMode('signup')
  setEmail('')
  if(keyboard.current)opener.current?.focus({preventScroll:true})
  else opener.current?.blur()
  if(showProjects.current&&user)onProjects()
  showProjects.current=false
 }

 function dismiss(){
  const panel = dialog.current
  if(!panel?.open || panel.hasAttribute('data-closing')) return
  panel.setAttribute('data-closing', '')
  const exit=animateSurface(panel,false)
  if(exit)exit.onfinish=()=>panel.close()
  else panel.close()
 }

 async function run(action, message, done){
  if(busy.current || dialog.current?.hasAttribute('data-closing')) return
  busy.current = true
  setPending(true)
  setError('')
  try{
   const result = await action()
   if(result.error) throw result.error
   done?.()
  }catch{
   setError(message)
  }finally{
   busy.current = false
   setPending(false)
  }
 }

 function submit(event){
  event.preventDefault()
  const address = email.trim()
  if(sent){
   run(() => auth.verifyOtp({email:address, token:code.trim(), type:'email'}),
    'That code is invalid or expired. Request a new code and try again.')
  }else{
   run(() => auth.signInWithOtp({email:address, options:{shouldCreateUser:mode === 'signup'}}),
    'Could not send a code. Check the email address or try another sign-in method.',
    () => setSent(true))
  }
 }

 function oauth(provider){
  const redirectTo = new URL(location.pathname, location.origin).href
  run(async () => {
   const result = await auth.signInWithOAuth({provider, options:{redirectTo, skipBrowserRedirect:true}})
   if(result.data?.url){
    try{sessionStorage.setItem(requestKey,provider)}catch{}
    location.assign(result.data.url)
   }
   return result
  }, 'Could not open this provider. Try again or choose another sign-in method.')
 }

 return <>
  <Button className="account-trigger" aria-haspopup="dialog" disabled={user===undefined}
   onClick={event => account('signup',event.currentTarget)}>
   {user ? 'Account' : 'Sign up'}
  </Button>
  {menu}
  {open && <dialog ref={dialog} className="account-dialog frost" aria-labelledby="account-title" onClose={close}
   onPointerDown={()=>{keyboard.current=false}}
   onKeyDown={e=>{if(['Tab','Escape','Enter',' '].includes(e.key))keyboard.current=true}}
   onClick={event => {
    if(pending || event.target !== event.currentTarget) return
    const {left,top,right,bottom} = event.currentTarget.getBoundingClientRect()
    const {clientX:x,clientY:y} = event
    if(x < left || x > right || y < top || y > bottom) dismiss()
   }}
   onCancel={event => {event.preventDefault(); if(!pending) dismiss()}}>
   <div className="account-heading">
    <img src={mockfacet} width="40" height="40" alt="" draggable={false}/>
    <h2 ref={title} tabIndex={-1} id="account-title" aria-live="polite">
     <span key={mode}>{user ? 'Your account' : mode === 'signup' ? 'Create an account' : 'Sign in'}</span>
    </h2>
    <button className="close" type="button" aria-label="Close account" disabled={pending}
     onClick={dismiss}><X aria-hidden="true"/></button>
   </div>
   {user ? <>
    <p>{user.email || 'Signed in with a connected provider'}</p>
    <div className="account-providers library-links">
     <button type="button" className="project-link" onClick={()=>{showProjects.current=true;dismiss()}}>Projects</button>
     {['Saved','Recent'].map((label,i)=><button type="button" key={label} onClick={()=>{onBrowse(label);dismiss()}}>
      {label}<span>{library.loading?'…':(i?recent:saved).length}</span>
     </button>)}
    </div>
    <p className="sync-status" role="status">{failed?<>Sync paused. <button onClick={refresh}>Retry</button></>:syncing?'Syncing…':'Library synced'}</p>
    <button type="button" className="account-submit" disabled={pending}
     onClick={() => run(() => auth.signOut({scope:'local'}), 'Could not sign out. Try again.', dismiss)}>Sign out</button>
   </> : <>
    {!sent && enabledProviders.length > 0 && <div className="account-providers">
     {enabledProviders.map(([id, name, Logo]) => <button key={id} type="button" disabled={pending}
      onClick={() => oauth(id)}><Logo/><span>Continue with {name}</span>{last===id&&<small>Last used</small>}</button>)}
    </div>}
    {config.methods.includes('email') && <form className="account-form" onSubmit={submit}>
     {sent ? <>
      <p role="status">Enter the code sent to <strong>{email}</strong>.</p>
      <label htmlFor="account-code">Verification code</label>
      <input id="account-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}"
       required autoFocus value={code} onChange={event => setCode(event.target.value)} />
     </> : <>
      <label htmlFor="account-email">Email address</label>
      <input id="account-email" type="email" autoComplete="email" required disabled={pending}
       value={email} onChange={event => setEmail(event.target.value)} />
     </>}
     <button className="account-submit" disabled={pending}>{sent ? 'Verify code' : 'Send email code'}</button>
    </form>}
    <div className="account-switch">
     {!sent && (mode === 'login' ? 'New to MockFacet?' : 'Already have an account?')}
     <button type="button" disabled={pending}
      onClick={() => switchMode(sent ? mode : mode === 'login' ? 'signup' : 'login')}>
      {sent ? 'Request a new code' : mode === 'login' ? 'Sign up' : 'Sign in'}
     </button>
    </div>
    {!!saved.length&&<p className="sync-status">Signing in adds this browser’s saved mockups to your account.</p>}
   </>}
   {error && <p className="account-error" role="alert">{error}</p>}
  </dialog>}
 </>
}
