// One entry per catalog card, shared by its angles and lighting variants.
// Keep the browser usable when localStorage is blocked (including file URLs).
const memory=new Map()
function read(key,fallback){
 if(memory.has(key))return memory.get(key)
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function write(key,value){
 try{
  localStorage.setItem(key,JSON.stringify(value))
  memory.delete(key)
  return true
 }catch{
  memory.set(key,value)
  return false
 }
}

const savedKey=id=>'mockfacet_saved_'+id
const recentKey=id=>'mockfacet_recent_'+id
const guestSaved='mockups/saved',guestRecent='mockups/recent'
// A negative favorite timestamp is a removal, not a missing value.
const time=value=>Array.isArray(value)?value[0]:Math.abs(value??0)

export function createLibrary(auth,config,cardId,ids){
 const changes=new Set(),early=[]
 let state,account
 function publish(next){
  state=next
  for(const notify of changes)notify()
 }
 function local(key){
  const list=read(key,[])
  return Array.isArray(list)?list.filter(id=>cardId(id)!=null):[]
 }
 function guest(){
  publish({user:null,saved:[...new Set(local(guestSaved).map(cardId))],recent:local(guestRecent)})
 }
 // Only send known card IDs and timestamps. Each metadata field is patched
 // independently, so saving one card never replaces the rest of the library.
 function valid(data){
  const result={}
  for(const id of ids){
   const s=data?.[savedKey(id)],r=data?.[recentKey(id)]
   if(Number.isSafeInteger(s)&&s)result[savedKey(id)]=s
   if(Array.isArray(r)&&r.length===2&&Number.isSafeInteger(r[0])&&cardId(r[1])===id)
    result[recentKey(id)]=r
  }
  return result
 }

 function connect(user){
  const prefix='mockups/library/'+user.id
  const queueKey=prefix+'/pending'
  const pending=()=>valid(read(queueKey,{}))
  let cloud=valid(read(prefix,{}))
  let timer,busy=false,failed=false,loaded=false,retry=2000
  const lifetime=new AbortController()
  const {signal}=lifetime
  const imported=local(guestSaved).map(cardId)
  if(imported.length){
   // Legacy likes have no timestamps. Rank them below real changes so a
   // second browser with old data cannot restore a deliberately removed card.
   const edits=pending()
   imported.forEach((id,i)=>edits[savedKey(id)]??=imported.length-i)
   if(write(queueKey,edits))write(guestSaved,[])
  }
  function show(){
   const edits=pending(),all={...cloud,...edits}
   const saved=ids.filter(id=>all[savedKey(id)]>0).sort((a,b)=>all[savedKey(b)]-all[savedKey(a)])
   const recent=ids.map(id=>all[recentKey(id)]).filter(Boolean).sort((a,b)=>b[0]-a[0]).map(r=>r[1])
   publish({user,saved,recent,failed,loading:!loaded&&!failed,
    syncing:busy||!loaded||Object.keys(edits).length>0})
  }
  function schedule(delay=0){
   clearTimeout(timer)
   timer=setTimeout(sync,delay)
  }
  function edit(key,makeValue){
   const edits=pending()
   const stamp=Math.max(Date.now(),time(cloud[key])+1,time(edits[key])+1)
   write(queueKey,{...edits,[key]:makeValue(stamp)})
   show()
   schedule(120)
  }
  // Pin the request to this session even if another tab changes accounts
  // while a request is in flight. Never copy a token into the library cache.
  async function request(data){
   const {data:{session}}=await auth.getSession()
   if(signal.aborted||session?.user.id!==user.id)throw Error('Session changed')
   const response=await fetch(config.url+'/auth/v1/user',{
    method:data?'PUT':'GET',cache:'no-store',keepalive:!!data,
    signal:AbortSignal.any?AbortSignal.any([signal,AbortSignal.timeout(12000)]):signal,
    headers:{apikey:config.key,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:data&&JSON.stringify({data})
   })
   if(!response.ok)throw Error('Could not sync library')
   const result=await response.json()
   if(result.id!==user.id||!result.user_metadata)throw Error('Unexpected account response')
   for(const [key,value] of Object.entries(data??{})){
    if(JSON.stringify(result.user_metadata[key])!==JSON.stringify(value))throw Error('Unconfirmed change')
   }
   return valid(result.user_metadata)
  }
  async function sync(){
   if(busy||signal.aborted)return
   busy=true
   try{
    if(!loaded||failed||!Object.keys(pending()).length)cloud=await request()
    if(signal.aborted)return
    loaded=true
    const sent=pending(),patch={}
    for(const [key,value] of Object.entries(sent)){
     if(!(key in cloud)||time(value)>time(cloud[key]))patch[key]=value
    }
    if(Object.keys(patch).length)cloud=await request(patch)
    if(signal.aborted)return
    // A second click while waiting for the server must survive this response.
    const edits=pending()
    for(const [key,value] of Object.entries(sent)){
     if(time(edits[key])===time(value))delete edits[key]
    }
    write(prefix,cloud)
    if(Object.keys(sent).length)write(queueKey,edits)
    failed=false
    retry=2000
    if(Object.keys(edits).length)schedule()
   }catch{
    if(signal.aborted)return
    failed=true
    schedule(retry)
    retry=Math.min(60000,retry*2)
   }finally{
    busy=false
    if(!signal.aborted)show()
   }
  }
  const refresh=()=>{if(!document.hidden)schedule()}
  for(const event of ['focus','online','pageshow'])window.addEventListener(event,refresh,{signal})
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&!failed&&Object.keys(pending()).length){clearTimeout(timer);sync()}
   else refresh()
  },{signal})
  window.addEventListener('storage',event=>{
   if(event.key===queueKey||event.key===prefix){
    cloud=valid(read(prefix,{}))
    show()
   }
  },{signal})
  show()
  schedule()
  return {edit,refresh,close(){
   lifetime.abort()
   clearTimeout(timer)
   // Keep only unconfirmed edits for the next sign-in to this account.
   memory.delete(prefix)
   try{localStorage.removeItem(prefix)}catch{}
  }}
 }

 function change(kind,scene,saved){
  if(state.user===undefined){early.push([kind,scene,saved]);return}
  const id=cardId(scene)
  if(id==null)return
  if(account){
   if(kind==='saved')account.edit(savedKey(id),now=>saved?now:-now)
   else account.edit(recentKey(id),now=>[now,scene])
  }else{
   const next=state[kind].filter(item=>cardId(item)!==id)
   if(kind==='recent'||saved)next.unshift(kind==='recent'?scene:id)
   write('mockups/'+kind,next.slice(0,24))
   guest()
  }
 }
 if(!auth)guest()
 else{
  state={saved:[],recent:[],loading:true}
  auth.onAuthStateChange((_event,session)=>{
   const user=session?.user??null
   if(state.user?.id===user?.id&&state.user!==undefined)return
   account?.close()
   account=null
   if(user)account=connect(user)
   else guest()
   for(const args of early.splice(0))change(...args)
  })
  window.addEventListener('storage',event=>{
   if(state.user===null&&[guestSaved,guestRecent].includes(event.key))guest()
  })
 }
 return {
  subscribe(notify){changes.add(notify);return ()=>changes.delete(notify)},
  snapshot:()=>state,
  refresh:()=>account?.refresh(),
  remember:id=>change('recent',id),
  favorite:(id,saved)=>change('saved',id,saved)
 }
}
