import {run,zoomValue} from './setup.mjs'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Both clients use the bundled Supabase SDK. Intercept the Data and Storage
// APIs locally so this suite never needs a real account or private files.
const files=new Map()
let uploads=0
async function storage(req,res){
 assert.equal(req.headers.authorization,'Bearer test')
 const bytes=[]
 for await(const part of req)bytes.push(part)
 const body=Buffer.concat(bytes)
 res.setHeader('content-type','application/json')
 if(req.method==='DELETE'){
  for(const key of JSON.parse(body).prefixes)files.delete(key)
  return res.end('[]')
 }
 const key=req.url.split('/mockfacet-projects/')[1]
 assert.ok(key.startsWith('74e85653-65b4-4ba7-8360-2566dc698801/'))
 if(req.method==='POST'){
  const form=await new Response(body,{headers:{'content-type':req.headers['content-type']}}).formData()
  const file=Array.from(form.values()).find(x=>x instanceof Blob)
  files.set(key,Buffer.from(await file.arrayBuffer()))
  uploads++
  return res.end(JSON.stringify({Key:key,Id:crypto.randomUUID()}))
 }
 assert.ok(files.has(key))
 res.setHeader('content-type','application/octet-stream')
 res.end(files.get(key))
}
await run(async(browser,url)=>{
 const config={url:new URL(url).origin,key:'sb_publishable_test',methods:['google']}
 const body=(await readFile('web.html','utf8')).replace(/const accountConfig=.*?;const handsetSources=/,
  'const accountConfig='+JSON.stringify(config)+';const handsetSources=')
 const rows=new Map()
 const profile={id:'74e85653-65b4-4ba7-8360-2566dc698801',email:'studio@example.com',user_metadata:{}}
 const session={user:profile,access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer'}
 async function device(viewport){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500,reducedMotion:'reduce'})
  await page.route(url,r=>r.fulfill({contentType:'text/html',body}))
  await page.route('**/auth/v1/user',route=>{
   Object.assign(profile.user_metadata,route.request().postDataJSON()?.data)
   return route.fulfill({json:profile})
  })
  await page.route('**/rest/v1/mockfacet_projects*',route=>{
   const req=route.request()
   assert.equal(req.headers().authorization,'Bearer test')
   const filter=new URL(req.url()).searchParams
   const post=req.postDataJSON()
   let result=[...rows.values()].filter(row=>['id','owner_id','updated_at'].every(k=>!filter.has(k)||filter.get(k)==='eq.'+row[k]))
   if(req.method()==='POST'){
    assert.equal(post.owner_id,profile.id)
    result=[post]
   }
   if(['POST','PATCH'].includes(req.method()))for(const row of result){
    Object.assign(row,post,{updated_at:new Date().toISOString()})
    rows.set(row.id,row)
   }
   if(req.method()==='DELETE')for(const row of result)rows.delete(row.id)
   // PostgREST only returns requested columns. The save response omits settings.
   const columns=filter.get('select')
   if(columns&&columns!=='*')result=result.map(row=>Object.fromEntries(columns.split(',').map(key=>[key,row[key]])))
   const single=req.headers().accept?.includes('object+json')
   return route.fulfill({json:single?(result[0]??null):result})
  })
  await page.addInitScript(value=>localStorage.setItem('sb-127-auth-token',JSON.stringify(value)),session)
  await page.goto(url+'#library')
  await page.getByText('Account',{exact:true}).waitFor()
  return page
 }
 let desktop=await device({width:1280,height:800}),phone=await device({width:320,height:680})
 const dialog=p=>p.locator('.projects')
 async function save(p,title){
  await p.click('.project-save:enabled')
  const field=p.locator('[aria-label="Project name"]')
  assert.ok(await field.evaluate(n=>document.activeElement===n&&n.selectionStart===0&&n.selectionEnd===n.value.length))
  assert.doesNotMatch(await field.inputValue(),/·/)
  if(p===phone){
   await field.press('ArrowLeft')
   await field.press('ArrowRight')
   const caret=await field.evaluate(n=>n.selectionStart)
   await p.evaluate(()=>visualViewport.dispatchEvent(new Event('resize')))
   assert.deepEqual(await field.evaluate(n=>[n.selectionStart,n.selectionEnd]),[caret,caret])
  }
  await p.fill('[aria-label="Project name"]',title)
  await dialog(p).locator('.account-submit').click()
  await dialog(p).waitFor({state:'detached'})
  await p.waitForSelector('main:not([hidden]) .project-save:enabled',{timeout:3000})
  assert.ok(await p.locator('.stage').isVisible())
 }
 async function list(p){
  await p.click('.account-trigger')
  await p.click('.project-link')
  await dialog(p).waitFor()
 }
 async function open(p,title){
  await list(p)
  await p.locator('.project-open').filter({hasText:title}).click()
  await p.waitForSelector('main:not([hidden]) #hero[aria-busy=false]',{state:'attached'})
 }
 async function header(p){
  const rects=await p.locator('header>button:visible,.import button:visible').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()).sort((a,b)=>a.x-b.x))
  assert.ok(rects.every((b,i)=>!i||rects[i-1].right<=b.left),JSON.stringify(rects))
 }
 await phone.emulateMedia({reducedMotion:'no-preference'})
 await phone.tap('#result-42')
 await phone.tap('.project-save:enabled')
 const fading=closing=>phone.waitForFunction(closing=>{
  const panel=document.querySelector('dialog.projects[open]')
  if(!panel||panel.hasAttribute('data-closing')!==closing)return false
  const style=getComputedStyle(panel)
  return Number(style.opacity)>0&&Number(style.opacity)<1&&style.scale==='none'&&style.translate==='none'
 },closing)
 await fading(false)
 const name=phone.getByRole('textbox',{name:'Project name'})
 assert.equal(await name.inputValue(),'iPhone 18 Pro Silver')
 await name.evaluate(async n=>{
  n.setSelectionRange(2,n.value.length)
  visualViewport.dispatchEvent(new Event('resize'))
  await Promise.allSettled(n.closest('dialog').getAnimations().map(a=>a.finished))
 })
 assert.deepEqual(await name.evaluate(n=>[n.selectionStart,n.selectionEnd]),[0,'iPhone 18 Pro Silver'.length])
 await phone.keyboard.type('Mobile')
 assert.equal(await name.inputValue(),'Mobile')
 await phone.tap('[aria-label="Close projects"]')
 await fading(true)
 await dialog(phone).waitFor({state:'detached'})
 await phone.tap('.back')
 await phone.waitForSelector('.catalog:visible')
 await phone.emulateMedia({reducedMotion:'reduce'})
 await desktop.setInputFiles('#file',{name:'preview.webp',mimeType:'image/webp',buffer:await readFile('assets/preview33.webp')})
 await desktop.click('#result-42')
 await desktop.click('#background')
 await desktop.click('[data-swatch=graphite]')
 await desktop.getByRole('slider',{name:'Zoom'}).fill(zoomValue(2))
 await desktop.keyboard.press('Tab')
 await desktop.keyboard.press('ArrowLeft')
 await desktop.click('.move-device')
 const box=await desktop.locator('.stage').boundingBox()
 await desktop.mouse.move(400,300);await desktop.mouse.down()
 await desktop.mouse.move(480,350);await desktop.mouse.up()
 await desktop.click('#adjust')
 await desktop.getByRole('slider',{name:'Reflection'}).fill('77')
 await desktop.click('[aria-label="Close adjustments"]')
 assert.equal(uploads,0)
 await desktop.click('[aria-label="Animate"]')
 await desktop.click('.add-key')
 await desktop.click('[aria-label="Extra rotation"]')
 await desktop.click('[aria-label="Easing"]')
 await desktop.click('.curve-list button:has-text("Linear")')
 await desktop.press('.keyline input','End')
 await desktop.click('.add-key')
 await save(desktop,'Studio draft')
 assert.equal(uploads,1)
 assert.deepEqual([...files.values()][0],await readFile('assets/preview33.webp'))
 const original=structuredClone([...rows.values()][0].settings)
 assert.equal(original.background,'graphite')
 assert.ok(original.view.x>0&&original.view.y>0)
 assert.equal(original.motion.keys[0].spin,1)
 assert.equal(original.motion.keys[0].ease,'Linear')
 await open(phone,'Studio draft')
 assert.equal(await phone.locator('.key-markers button').count(),2)
 await phone.tap('[aria-label="Animate"]')
 await header(phone)
 async function checkRatio(page,ratio){
  const stage=await page.locator('.stage').boundingBox()
  assert.ok(Math.abs(stage.width/stage.height-ratio)<.001,JSON.stringify(stage))
 }
 assert.equal(original.fixedFrame,false)
 const full=await desktop.locator('.stage').boundingBox()
 assert.ok(Math.abs(original.view.aspect-full.width/full.height)<.001)
 assert.ok(full.width>1220&&box.width>1220)
 await checkRatio(phone,4/5)
 await phone.setViewportSize({width:680,height:320})
 await phone.waitForFunction(()=>document.querySelector('#background').textContent.includes('16:9'))
 await checkRatio(phone,16/9)
 await phone.setViewportSize({width:320,height:680})
 await phone.waitForFunction(()=>document.querySelector('#background').textContent.includes('4:5'))
 await checkRatio(phone,4/5)
 await phone.click('#background')
 await phone.click('[data-ratio="9:16"]')
 await checkRatio(phone,9/16)
 assert.equal(await phone.locator('.zoom-control output').textContent(),'2×')
 await phone.click('#adjust')
 assert.equal(await phone.getByRole('slider',{name:'Reflection'}).inputValue(),'77')
 await phone.getByRole('slider',{name:'Brightness'}).fill('83')
 await phone.click('[aria-label="Close adjustments"]')
 await save(phone,'Updated')
 assert.equal(uploads,1)
 const second=[...rows.values()][0].settings
 assert.equal(second.fixedFrame,true)
 assert.equal(second.view.aspect,9/16)
 assert.equal(second.adjust.bright,83)
 assert.deepEqual(second.rotation,original.rotation)
 assert.deepEqual(second.motion,original.motion)
 assert.ok(Math.abs(second.view.x-original.view.x)<.001)
 assert.ok(Math.abs(second.view.y-original.view.y)<.001)
 await desktop.click('.project-save')
 await dialog(desktop).locator('.account-submit').click()
 await dialog(desktop).getByText(/changed on another device/).waitFor()
 await dialog(desktop).getByRole('button',{name:'Save a copy'}).click()
 await dialog(desktop).waitFor({state:'detached'})
 assert.equal(files.size,2)
 assert.equal(rows.size,2)
 await desktop.click('.back')
 await list(desktop)
 await desktop.click('[aria-label="Delete Studio draft"]')
 await desktop.click('.danger')
 await desktop.locator('.project-open').filter({hasText:'Updated'}).waitFor()
 assert.equal(files.size,1)
 assert.equal(rows.size,1)
 await dialog(desktop).locator('.project-open').click()
 await desktop.waitForSelector('#hero[data-frame="42"][aria-busy=false]',{state:'attached'})
 await desktop.waitForSelector('.detail:visible')
 await checkRatio(desktop,9/16)
 await desktop.click('.back')
 // Old projects have an implicit browser aspect, including nonstandard ratios.
 const legacy=[...rows.values()][0].settings
 delete legacy.fixedFrame
 legacy.view.aspect=2.17
 await open(desktop,'Updated')
 assert.ok((await desktop.locator('.stage').boundingBox()).width>1220)
 await desktop.click('#background')
 await desktop.click('[data-ratio="Original"]')
 await checkRatio(desktop,2.17)
 console.log('✓ cloud save, original bytes, cross-device framing, update without re-upload, conflict, copy and delete')
 // Open fresh browser profiles for the second pair to exclude cached media.
 desktop=await device({width:1280,height:800})
 phone=await device({width:320,height:680})
 const bytes=await desktop.evaluate(async()=>{
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
  canvas.width=180;canvas.height=390
  const stream=canvas.captureStream(30)
  const recorder=new MediaRecorder(stream),chunks=[]
  recorder.ondataavailable=e=>chunks.push(e.data)
  const done=new Promise(resolve=>recorder.onstop=resolve)
  recorder.start()
  for(let i=0;i<18;i++){
   g.fillStyle=i<8?'red':'blue'
   g.fillRect(0,0,180,390)
   await new Promise(resolve=>setTimeout(resolve,45))
  }
  recorder.stop();await done
  return {type:recorder.mimeType.split(';')[0],data:Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))}
 })
 await desktop.setInputFiles('#file',{name:'clip.'+bytes.type.split('/')[1],mimeType:bytes.type,buffer:Buffer.from(bytes.data)})
 await desktop.waitForSelector('[aria-label="Replace video"]')
 await desktop.click('#result-36')
 await desktop.click('main header .lighting')
 await desktop.click('#format')
 await desktop.locator('.sizes button').nth(3).click()
 await desktop.click('[aria-label="Pause video"]')
 await desktop.waitForTimeout(100)
 await save(desktop,'Motion')
 await open(phone,'Motion')
 await phone.waitForSelector('[aria-label="Play video"]')
 assert.equal(await phone.locator('#hero').getAttribute('data-frame'),'37')
 assert.match(await phone.locator('#format').innerText(),/1:1/)
 await header(phone)
 await save(phone,'Motion 2')
 assert.equal(uploads,3)
 console.log('✓ restored video, paused playback, lighting and output ratio')
},storage)
