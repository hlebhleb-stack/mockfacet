import {PanelGlass} from './glass'
import {useEffect, useRef, useState} from 'react'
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
const auth = config && location.protocol !== 'file:' ? createClient(config.url, config.key, {
 auth: {flowType: 'pkce'}
}).auth : null

export function AccountButton(){
 const [open, setOpen] = useState(false)
 const [session, setSession] = useState(null)
 const [mode, setMode] = useState('signup')
 const [email, setEmail] = useState('')
 const [code, setCode] = useState('')
 const [sent, setSent] = useState(false)
 const [pending, setPending] = useState(false)
 const [error, setError] = useState('')
 const dialog = useRef(null)
 const title = useRef(null)
 const trigger = useRef(null)
 const busy = useRef(false)

 useEffect(() => {
  if(!auth) return
  const {data: {subscription}} = auth.onAuthStateChange((_event, current) => setSession(current))
  return () => subscription.unsubscribe()
 }, [])

 useEffect(() => {
  if(open && !dialog.current.open){
   dialog.current.showModal()
   title.current.focus({preventScroll:true})
  }
 }, [open])

 if(!auth) return null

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
  trigger.current?.focus({preventScroll:true})
 }

 function dismiss(){
  const panel = dialog.current
  if(!panel?.open || panel.hasAttribute('data-closing')) return
  panel.setAttribute('data-closing', '')
  // Wait for the actual transition, including a reversed or reduced-motion entry.
  const transitions = panel.getAnimations().map(animation => animation.finished)
  Promise.allSettled(transitions).then(() => panel.close())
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
   if(result.data?.url) location.assign(result.data.url)
   return result
  }, 'Could not open this provider. Try again or choose another sign-in method.')
 }

 return <>
  <Button ref={trigger} className="account-trigger" aria-haspopup="dialog" onClick={() => setOpen(true)}>
   {session ? 'Account' : 'Sign up'}
  </Button>
  {open && <dialog ref={dialog} className="account-dialog frost" aria-labelledby="account-title" onClose={close}
   onClick={event => {
    if(pending || event.target !== event.currentTarget) return
    const {left,top,right,bottom} = event.currentTarget.getBoundingClientRect()
    const {clientX:x,clientY:y} = event
    if(x < left || x > right || y < top || y > bottom) dismiss()
   }}
   onCancel={event => {event.preventDefault(); if(!pending) dismiss()}}>
   <PanelGlass/>
   <div className="account-heading">
    <img src={mockfacet} width="40" height="40" alt="" draggable={false}/>
    <h2 ref={title} tabIndex={-1} id="account-title" aria-live="polite">
     <span key={mode}>{session ? 'Your account' : mode === 'signup' ? 'Create an account' : 'Sign in'}</span>
    </h2>
    <button className="close" type="button" aria-label="Close account" disabled={pending}
     onClick={dismiss}><X aria-hidden="true"/></button>
   </div>
   {session ? <>
    <p>{session.user.email || 'Signed in with a connected provider'}</p>
    <button type="button" className="account-submit" disabled={pending}
     onClick={() => run(() => auth.signOut({scope:'local'}), 'Could not sign out. Try again.', dismiss)}>Sign out</button>
   </> : <>
    {!sent && enabledProviders.length > 0 && <div className="account-providers">
     {enabledProviders.map(([id, name, Logo]) => <button key={id} type="button" disabled={pending}
      onClick={() => oauth(id)}><Logo/>Continue with {name}</button>)}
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
   </>}
   {error && <p className="account-error" role="alert">{error}</p>}
  </dialog>}
 </>
}
