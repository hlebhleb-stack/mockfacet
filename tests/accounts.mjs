import {run} from './setup.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// The real Supabase client, two separate browser profiles and a local stand-in
// for the Auth API. No real account data or credentials are used.
await run(async(browser,url)=>{
 const config={url:new URL(url).origin,key:'sb_publishable_test',methods:['github','google']}
 const body=(await readFile('web.html','utf8')).replace(/const accountConfig=.*?;const handsetSources=/,
  'const accountConfig='+JSON.stringify(config)+';const handsetSources=')
 const session=id=>({user:{id,email:id+'@example.com',app_metadata:{provider:id==='alice'?'github':'google'},user_metadata:{}},
  access_token:id,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'})
 const server={alice:{name:'Alice'},bob:{}}
 const tokenKey='sb-127-auth-token'
 let failed=false,delay=0
 async function device(mobile){
  const p=await browser.newPage({reducedMotion:'reduce',...(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{})})
  await p.route(url,route=>route.fulfill({contentType:'text/html',body}))
  await p.route('**/auth/v1/**',async route=>{
   const request=route.request()
   if(request.url().includes('/logout'))return route.fulfill({status:204})
   assert.equal(request.url(),url+'auth/v1/user')
   const id=request.headers().authorization.slice(7)
   assert.ok(id in server)
   if(failed)return route.fulfill({json:{}})
   if(request.method()==='PUT'){
    const {data}=request.postDataJSON()
    assert.ok(Object.keys(data).every(key=>/^mockfacet_(recent|saved)_\d+$/.test(key)))
    if(delay)await new Promise(r=>setTimeout(r,delay))
    Object.assign(server[id],data)
   }
   await route.fulfill({json:{...session(id).user,user_metadata:server[id]}})
  })
  await p.addInitScript(({tokenKey,account,mobile})=>{
   if(sessionStorage.seeded)return
   sessionStorage.seeded='yes'
   localStorage.setItem(tokenKey,JSON.stringify(account))
   if(!mobile){
    localStorage.setItem('mockups/saved','[41,42,99]')
    localStorage.setItem('mockups/recent','[36]')
   }
  },{tokenKey,account:session('alice'),mobile})
  await p.goto(url+'#library')
  await p.getByRole('button',{name:'Account',exact:true}).waitFor()
  return p
 }
 async function filter(p,name){
  await p.click('.categories>button')
  await p.getByRole('menuitemradio',{name,exact:true}).click()
 }
 const ids=async(p,list)=>p.waitForFunction(expected=>[...document.querySelectorAll('.entry')].map(e=>e.dataset.id).join()===expected,list.join())
 const heart=(p,id)=>p.locator('[data-id="'+id+'"] .heart button')
 const refresh=p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))
 const wait=async test=>{
  for(let i=0;i<100&&!test();i++)await new Promise(r=>setTimeout(r,50))
  assert.ok(test(),test.toString())
 }
 const pc=await device(false)
 await wait(()=>server.alice.mockfacet_saved_42>0)
 assert.deepEqual(Object.keys(server.alice),['name','mockfacet_saved_42'])
 const phone=await device(true)
 await filter(phone,'Saved')
 await ids(phone,[42])
 await filter(phone,'All')
 await heart(phone,52).tap()
 await wait(()=>server.alice.mockfacet_saved_52>0)
 await filter(pc,'Saved')
 await ids(pc,[52,42])
 await heart(pc,42).click()
 await wait(()=>server.alice.mockfacet_saved_42<0)
 await filter(phone,'Saved')
 await ids(phone,[52])
 await pc.reload()
 await filter(pc,'Saved')
 await ids(pc,[52])
 await filter(pc,'All')
 await pc.click('#result-33')
 await wait(()=>server.alice.mockfacet_recent_33?.[1]===33)
 await filter(phone,'Recent')
 await ids(phone,[33])
 console.log('✓ legacy favorites, mobile sync both ways, removal after reload, private guest history')
 await filter(phone,'All')
 failed=true
 await heart(phone,36).tap()
 await filter(phone,'Saved')
 await phone.getByText('Retry',{exact:true}).waitFor()
 await phone.reload()
 await filter(phone,'Saved')
 await ids(phone,[36,52])
 await phone.getByText('Retry',{exact:true}).waitFor()
 failed=false
 await phone.getByText('Retry',{exact:true}).dispatchEvent('click')
 await wait(()=>server.alice.mockfacet_saved_36>0)
 delay=400
 await filter(phone,'All')
 const firstSend=phone.waitForRequest(r=>r.method()==='PUT')
 await heart(phone,34).tap()
 await firstSend
 await heart(phone,34).tap()
 await wait(()=>server.alice.mockfacet_saved_34<0)
 delay=0
 await refresh(phone)
 await phone.tap('.account-trigger')
 await phone.tap('[aria-label="Close account"]')
 await phone.waitForSelector('.account-dialog',{state:'detached'})
 assert.equal(await phone.locator('.account-trigger').evaluate(n=>getComputedStyle(n).outlineStyle),'none')
 await phone.locator('.account-trigger').press('Enter')
 await phone.waitForSelector('.account-dialog[open]')
 await phone.keyboard.press('Escape')
 await phone.waitForSelector('.account-dialog',{state:'detached'})
 assert.ok(await phone.locator('.account-trigger').evaluate(n=>n===document.activeElement&&n.matches(':focus-visible')))
 await phone.click('.account-trigger')
 await phone.getByText('Library synced').waitFor()
 await phone.locator('.library-links button').filter({hasText:'Saved'}).click()
 await ids(phone,[36,52])
 console.log('✓ retry after reload and rapid heart changes during an in-flight write')
 await phone.click('.account-trigger')
 await phone.getByRole('button',{name:'Sign out'}).click()
 await phone.getByRole('button',{name:'Sign up',exact:true}).waitFor()
 await phone.locator('.empty').waitFor()
 await phone.click('.account-trigger')
 await phone.locator('.account-switch button').click()
 const badge=phone.getByText('Last used',{exact:true})
 await badge.waitFor()
 assert.match(await badge.locator('..').innerText(),/GitHub/)
 for(const width of [320,375,390,430,1280]){
  await phone.setViewportSize({width,height:800})
  assert.ok(await badge.evaluate(node=>{
   const label=node.previousElementSibling.getBoundingClientRect(),pill=node.getBoundingClientRect()
   return (pill.left>=label.right||pill.top>=label.bottom)&&pill.right<=innerWidth
  }),'Last used badge overlaps at '+width)
 }
 await phone.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[tokenKey,session('bob')])
 await phone.reload()
 await filter(phone,'Saved')
 await phone.getByText('No saved mockups').waitFor()
 await filter(phone,'Recent')
 await phone.getByText('No recent mockups').waitFor()
 await filter(phone,'All')
 await heart(phone,38).click()
 await wait(()=>server.bob.mockfacet_saved_38>0)
 assert.equal(server.alice.mockfacet_saved_38,undefined)
 assert.equal(server.alice.name,'Alice')
 console.log('✓ Last used label, account isolation and sign-out')
})
