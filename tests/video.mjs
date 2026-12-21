import {chromium} from 'playwright'
import {run,zoomValue} from './setup.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 page.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await page.goto(url)
 const bytes=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
  canvas.width=180;canvas.height=390
  const stream=canvas.captureStream(30)
  const recorder=new MediaRecorder(stream),chunks=[]
  recorder.ondataavailable=e=>chunks.push(e.data)
  const done=new Promise(resolve=>recorder.onstop=resolve)
  recorder.start()
  for(let i=0;i<16;i++){
   g.fillStyle=i<8?'red':'blue'
   g.fillRect(0,0,180,390)
   await new Promise(resolve=>setTimeout(resolve,45))
  }
  recorder.stop();await done
  return {type:recorder.mimeType.split(";")[0],data:Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))}
 })
 await page.setInputFiles('#file',{name:'clip.'+bytes.type.split('/')[1],mimeType:bytes.type,buffer:Buffer.from(bytes.data)})
 console.log(bytes.type,bytes.data.length)
 await page.waitForSelector('[aria-label="Replace video"],.notice:has-text("unreadable")')
 if(await page.locator('.notice').count())throw Error(await page.locator('.notice').textContent())
 await page.click('#result-36')
 await page.waitForSelector('#hero[data-frame="36"][aria-busy=false]')
 const buttons=await page.locator('header button,.import button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()).sort((a,b)=>a.x-b.x))
 assert.ok(buttons.every((b,i)=>!i||buttons[i-1].right<=b.left))
 await page.click('[aria-label="Pause video"]')
 await page.click('[aria-label="Play video"]')
 await page.click('#format')
 await page.locator('.sizes button').nth(3).click()
 await page.waitForSelector('#save:enabled')
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#save')])
 const name=download.suggestedFilename()
 console.log(name)
 assert.match(name,/1080x1080\.(mp4|webm)$/)
 const result=await page.evaluate(async bytes=>{
  const v=document.createElement('video')
  v.src=URL.createObjectURL(new Blob([new Uint8Array(bytes)]))
  await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail})
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=c.height=1080
  const values=[]
  for(const time of [.1,v.duration-.1]){
   await new Promise(resolve=>{v.onseeked=resolve;v.currentTime=time})
   g.drawImage(v,0,0)
   values.push([...g.getImageData(540,540,1,1).data])
  }
  return values
 },[...await readFile(await download.path())])
 console.log(result)
 assert.ok(result[0][0]>150&&result[1][2]>150)
 // MediaRecorder sometimes writes no duration. A finalized export is seekable.
 await page.setInputFiles('#file',{name,mimeType:'video/'+name.split('.').pop(),buffer:await readFile(await download.path())})
 const track=page.getByRole('slider',{name:'Video position'})
 await track.waitFor()
 await page.waitForSelector('#save:enabled')
 for(const fraction of [.14,.85]){
  await page.setViewportSize(fraction<.5?{width:320,height:640}:{width:667,height:375})
  const bounds=await track.boundingBox()
  await track.tap({position:{x:bounds.width*fraction,y:22}})
  await page.waitForSelector('[aria-label="Play video"]')
  await page.waitForFunction(red=>{
   const c=document.querySelector('#hero'),g=c.getContext('2d')
   const [r,,b]=g.getImageData(c.width*.46,c.height*.5,1,1).data
   return red?r>b+60:b>r+60
  },fraction<.5)
 }
 await page.setViewportSize({width:320,height:640})
 console.log('✓ touch seek and pause in portrait and landscape')
 await page.click('.back')
 await page.click('#result-42')
 await page.waitForSelector('#hero[data-frame="42"][aria-busy=false]')
 // The poster is red, but we paused on blue. Inspect the first new frame
 // before the playback loop has a chance to correct a stale poster.
 await page.evaluate(()=>{
  const hero=document.querySelector('#hero')
  const observer=new MutationObserver(()=>{
   observer.disconnect()
   const [r,,b]=hero.getContext('2d').getImageData(hero.width/2,hero.height/2,1,1).data
   window.keptVideoFrame=b>r+60
  })
  observer.observe(hero,{attributes:true,attributeFilter:['data-frame']})
 })
 await page.getByRole('radio',{name:'Black',exact:true}).tap()
 await page.waitForFunction(()=>window.keptVideoFrame!==undefined)
 assert.equal(await page.evaluate(()=>window.keptVideoFrame),true)
 console.log('✓ finish change retains the paused frame')
 await page.getByRole('slider',{name:'Zoom'}).fill(zoomValue(.5))
 const [alpha]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.click('#save')])
 console.log(alpha.suggestedFilename())
 assert.match(alpha.suggestedFilename(),/\.webm$/)
 // WebKit can encode alpha but may discard it when playing WebM.
 const decoder=process.env.BROWSER==='webkit'?await chromium.launch():null
 const reader=decoder?await decoder.newPage():page
 const pixels=await reader.evaluate(async data=>{
  const v=document.createElement('video')
  v.src=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:'video/webm'}))
  await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail})
  const c=document.createElement('canvas'),g=c.getContext('2d')
  await new Promise(resolve=>{v.onseeked=resolve;v.currentTime=.15})
  c.width=v.videoWidth;c.height=v.videoHeight
  g.drawImage(v,0,0)
  const center=g.getImageData(c.width/2,0,1,c.height).data
  let rows=0
  for(let i=3;i<center.length;i+=4)if(center[i]>127)rows++
  return [g.getImageData(0,0,1,1).data[3],center[4*(c.height/2)+3],rows/Math.min(c.width,c.height)]
 },[...await readFile(await alpha.path())])
 console.log('alpha',pixels)
 await decoder?.close()
 assert.ok(pixels[0]<=2&&pixels[1]>=253)
 assert.ok(pixels[2]>.41&&pixels[2]<.45,'0.5× WebM must retain the margin')
 await page.getByRole('slider',{name:'Zoom'}).fill(zoomValue(1))
 await page.click('#background')
 assert.deepEqual(await page.locator('.background-options button').allTextContents(),['Transparent','Horizon','Drift','Ember'])
 const swatches=await page.locator('.background-options canvas').evaluateAll(nodes=>nodes.map(c=>c.toDataURL()))
 assert.equal(new Set(swatches).size,3,'Every gradient needs a distinct preview')
 await page.click('.background-options [data-swatch=horizon]')
 await page.waitForSelector('main[data-solid=true]')
 await page.click('#save')
 const [still]=await Promise.all([page.waitForEvent('download'),page.click('.export-options button:first-child')])
 assert.match(still.suggestedFilename(),/\.png$/)
 const {PNG}=await import('pngjs')
 const snap=PNG.sync.read(await readFile(await still.path()))
 const center=4*(snap.width*(snap.height/2)+snap.width/2)
 assert.ok(snap.data[center+2]>snap.data[center]+60,'PNG must show the current blue frame, not the poster')
 assert.equal(snap.data[3],255)
 await page.tap('#layers')
 const [zip]=await Promise.all([page.waitForEvent('download'),page.tap('.layer-options button:last-child')])
 const {unzipSync}=await import('fflate')
 const files=unzipSync(await readFile(await zip.path()))
 const display=PNG.sync.read(Buffer.from(files['Screen.png']))
 assert.equal(display.width,snap.width)
 assert.equal(display.height,snap.height)
 assert.ok(display.data[center+2]>display.data[center]+60)
 assert.equal(display.data[3],0)
 assert.ok(files['Background.png'])
 console.log('✓ layered export keeps the paused frame and separates the gradient')
 await page.click('#save')
 await page.click('.export-options button:last-child')
 await page.waitForSelector('#save[aria-busy=true]')
 const positions=await page.locator('.export-progress').evaluate(label=>{
  const text=label.firstChild,original=text.data
  const xs=[9,10,100].map(value=>{
   text.data=value+'%'
   return label.querySelector('svg').getBoundingClientRect().x
  })
  text.data=original
  return xs
 })
 assert.equal(new Set(positions).size,1,'Cancel icon moved with progress')
 await page.click('#save')
 await page.waitForSelector('#save[aria-busy=false]')
 await page.getByRole('slider',{name:'Zoom'}).fill(zoomValue(3))
 await page.keyboard.down('Shift')
 await page.waitForSelector('main[data-zoomed=true]')
 const box=await page.locator('.stage').boundingBox()
 const side=Math.min(box.width,box.height)
 await page.mouse.move(box.x+box.width/2-side*.22,box.y+box.height/2)
 await page.mouse.down()
 await page.mouse.move(box.x+box.width/2+side*.22,box.y+box.height/2)
 await page.mouse.up()
 await page.keyboard.up('Shift')
 await page.tap('#save')
 const [solid]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.tap('.export-options button:last-child')])
 assert.match(solid.suggestedFilename(),/\.(webm|mp4)$/)
 const [,w,h]=solid.suggestedFilename().match(/-(\d+)x(\d+)\./)
 assert.equal(Math.max(+w,+h),1440)
 assert.ok(Math.abs(w-h*box.width/box.height)<3)
 const bg=await page.evaluate(async data=>{
  const v=document.createElement('video')
  v.src=URL.createObjectURL(new Blob([new Uint8Array(data)]))
  await new Promise((ok,fail)=>{v.onloadeddata=ok;v.onerror=fail})
  await new Promise(resolve=>{v.onseeked=resolve;v.currentTime=.1})
  const g=document.createElement('canvas').getContext('2d')
  g.drawImage(v,0,0,300,150)
  return [2,147].map(y=>[...g.getImageData(2,y,1,1).data])
 },[...await readFile(await solid.path())])
 console.log(solid.suggestedFilename(),bg)
 assert.ok(bg.every(pixel=>pixel[3]===255))
 assert.ok(bg[0].slice(0,3).every(c=>c<16)&&bg[1].slice(0,3).every(c=>c>220))
 await page.click('main [aria-label="Remove video"]')
 await page.waitForSelector('.timeline',{state:'detached'})
 await page.waitForSelector('main [aria-label="Play background"]')
 const sample=()=>page.locator('.stage .backdrop').evaluate(c=>{
  const g=document.createElement('canvas').getContext('2d')
  g.drawImage(c,0,0,32,32)
  return g.canvas.toDataURL()
 })
 for(const name of ['horizon','ember','drift']){
  if(name!=='horizon'){
   await page.tap('#background')
   await page.tap('.background-options [data-swatch='+name+']')
  }
  await page.tap('main [aria-label="Play background"]')
  const before=await sample()
  await page.waitForTimeout(300)
  assert.notEqual(await sample(),before,name+' must animate on play')
  await page.tap('main [aria-label="Pause background"]')
  const paused=await sample()
  await page.waitForTimeout(150)
  assert.equal(await sample(),paused,name+' must freeze on pause')
 }
 await page.tap('[aria-label="Reset rotation"]')
 await page.waitForSelector('main[data-zoomed=false]')
 await page.tap('#save')
 const [image]=await Promise.all([page.waitForEvent('download'),page.tap('.export-options button:first-child')])
 const drift=PNG.sync.read(await readFile(await image.path()))
 const [r,g,b,a]=drift.data.subarray(4*(drift.width-1),4*drift.width)
 assert.ok(a===255&&r>=180&&r<=195&&r===g&&g===b,'Drift must export a neutral silver upper right corner')
 assert.ok(drift.data[4*drift.width*(drift.height-1)]>245,'Drift must keep the lower left white')
 await page.tap('#background')
 await page.tap('.background-options [data-swatch=ember]')
 await page.tap('#save')
 const [warm]=await Promise.all([page.waitForEvent('download'),page.tap('.export-options button:first-child')])
 const ember=PNG.sync.read(await readFile(await warm.path()))
 const top=4*Math.floor(ember.width/2),bottom=top+4*ember.width*(ember.height-1)
 assert.ok(ember.data[top]>110&&ember.data[top]>ember.data[top+1]&&ember.data[top+1]>ember.data[top+2]+25,'Ember must have burnt orange shadows')
 assert.ok(ember.data[bottom]>240&&ember.data[bottom+1]>175&&ember.data[bottom+1]>ember.data[bottom+2],'Ember must have apricot highlights')
 await page.tap('#background')
 await page.tap('.background-options [data-swatch=transparent]')
 await page.waitForSelector('main .playback',{state:'detached'})
 console.log('✓ still video frame, independent gradient playback and transparent reset')
})
