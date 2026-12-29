import {PNG} from 'pngjs'
import {run} from './setup.mjs'
import assert from 'node:assert/strict'

await run(async (browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
 await page.goto(url+'#library')
 const lines=page.locator('.entry[data-id="36"] .lighting')
 await page.tap('.entry[data-id="34"] .lighting')
 await lines.tap()
 await page.tap('.entry[data-id="38"] .lighting')
 await page.reload()
 await page.waitForSelector('#result-36[data-lighting="37"] img[data-scene="37"][data-ready=true]')
 await page.waitForSelector('#result-38[data-lighting="39"]')
 await page.waitForSelector('#result-34[data-lighting="35"] img[data-scene="35"][data-ready=true]')
 await page.tap('#result-34')
 // Probe fixed coordinates on the original, uncropped plates.
 async function fullPlate(){
  await page.tap('#format')
  await page.locator('.sizes button').first().tap()
  await page.waitForFunction(()=>document.querySelector('#hero').width/document.querySelector('#hero').height>1.7)
 }
 await fullPlate()
 const frame=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]')
 await frame(35)
 const windowPixels=()=>page.locator('#hero').evaluate(c=>[.42,.70].map(x=>
  c.getContext('2d').getImageData(c.width*x,c.height*.42,1,1).data[0]))
 // The window beside the palm must stay dark even inside the bounce area.
 const windowRed=await page.locator('#hero').evaluate(c=>
  c.getContext('2d').getImageData(c.width*.52,c.height*.72,1,1).data[0])
 assert.ok(windowRed<28,'hand lighting must not spill onto the window')
 const night=await windowPixels()
 await page.tap('header .lighting')
 await frame(34)
 const day=await windowPixels()
 assert.ok(night[0]<day[0]*.5)
 assert.ok(Math.abs(night[1]-day[1])<10)
 await page.tap('.back')
 await page.waitForSelector('#result-34[data-lighting="34"]')
 await page.tap('#result-36')
 await fullPlate()
 await frame(37)
 const sample=()=>page.locator('#hero').evaluate(c=>{
  const ctx=c.getContext('2d')
  return [.2,.47].map(x=>ctx.getImageData(c.width*x,c.height*.5,1,1).data[0])
 })
 const dark=await sample()
 await page.tap('header .lighting')
 await frame(36)
 const light=await sample()
 assert.ok(dark[0]<light[0]*.5)
 assert.ok(Math.abs(dark[1]-light[1])<10)
 await page.tap('.back')
 await page.waitForSelector('#result-36[data-lighting="36"]')
 await page.waitForSelector('#result-38[data-lighting="39"]')
 await page.setInputFiles('#file','assets/images.jpeg')
 await lines.tap()
 await page.waitForSelector('#result-36[data-lighting="37"] canvas[data-scene="37"][data-ready=true]')
 await page.tap('#result-36')
 await frame(37)
 console.log('✓ independent lighting, persistence, screen exposure and uploaded previews')
})

// On a light cover, separately clipped layers used to leave a dark, one-pixel arc.
await run(async (browser,url)=>{
 const page=await browser.newPage({viewport:{width:1512,height:960},deviceScaleFactor:2})
 await page.goto(url+'#library')
 await page.click('[data-id="38"] .lighting')
 await page.mouse.move(0,0)
 const card=page.locator('#result-38')
 for(const src of ['img','canvas']){
  if(src==='canvas')await page.setInputFiles('#file','assets/images.jpeg')
  await card.locator(src+'[data-scene="39"][data-ready=true]').waitFor()
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#result-38 [data-scene="38"]')).visibility==='hidden')
  const box=await card.boundingBox()
  const clip={x:Math.floor(box.x)-3,y:Math.floor(box.y)-3,width:42,height:42}
  const {data}=PNG.sync.read(await page.screenshot({clip}))
  let darkest=255
  for(let i=0;i<data.length;i+=4)darkest=Math.min(darkest,data[i])
  assert.ok(darkest>227,src+' dark edge: '+darkest)
 }
 await page.click('[data-id="38"] .lighting')
 await card.locator('canvas[data-scene="38"][data-ready=true]').waitFor()
 console.log('✓ daylight corners with default and custom screens')
})

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
 await page.goto(url+'#front')
 const frame=()=>page.waitForSelector('#hero[data-frame="42"][aria-busy=false]:not([data-moving=true])')
 await frame()
 await page.tap('#adjust')
 const dial=page.getByRole('slider',{name:'Light direction'})
 const angle=()=>dial.getAttribute('aria-valuenow')
 assert.equal(await angle(),'315')
 assert.equal(await dial.getAttribute('title'),null)
 const rotation=()=>dial.evaluate(node=>parseFloat(node.style.getPropertyValue('--angle')))
 const startAngle=await rotation()
 await dial.press('Home')
 assert.equal(await rotation()-startAngle,45)
 await dial.press('End')
 assert.equal(await rotation()-startAngle,44)
 await page.tap('.controls .reset')
 assert.equal(await rotation(),startAngle)
 const sample=async()=>{
  await frame()
  return page.locator('#hero').evaluate(c=>{
   const thumb=document.createElement('canvas')
   thumb.width=thumb.height=64
   const ctx=thumb.getContext('2d')
   ctx.drawImage(c,0,0,64,64)
   const data=ctx.getImageData(0,0,64,64).data
   return Array.from(data.filter((_,i)=>i%4===0))
  })
 }
 const initial=await sample()
 const {x,y,width,height}=await dial.boundingBox()
 const cx=x+width/2,cy=y+height/2
 await page.touchscreen.tap(cx+23,cy)
 assert.equal(await angle(),'90')
 await page.mouse.move(cx+23,cy)
 await page.mouse.down()
 await page.mouse.move(cx+45,cy+45,{steps:4})
 await page.mouse.up()
 assert.equal(await angle(),'135')
 const opposite=await sample()
 assert.ok(initial.some((r,i)=>Math.abs(r-opposite[i])>5),'light must change rendered pixels')
 await dial.press('Shift+ArrowLeft')
 assert.equal(await angle(),'134')
 await dial.press('Home')
 await dial.press('ArrowLeft')
 assert.equal(await angle(),'345')
 await page.tap('.controls .reset')
 assert.equal(await angle(),'315')
 const reset=await sample()
 assert.ok(initial.every((r,i)=>Math.abs(r-reset[i])<=1),'Reset restores original light and pose')
 console.log('✓ 3D studio light direction, touch, pointer capture, keyboard and reset')
})
