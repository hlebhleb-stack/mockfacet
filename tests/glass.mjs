import {PNG} from 'pngjs'
import {run} from './setup.mjs'
import assert from 'node:assert/strict'

// Place high contrast stripes in the real scrolling photo slot. Merely
// checking the computed filter misses browsers that silently skip it.
await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true,reducedMotion:'reduce'})
 const chart=new PNG({width:732,height:412})
 for(let y=0;y<chart.height;y++)for(let x=0;x<chart.width;x++){
  const g=(x+y)%28<14?22:250
  chart.data.set([g,g,g,255],(y*chart.width+x)*4)
 }
 await page.goto(url)
 await page.locator('#result-33 img').evaluate(async(image,src)=>{
  image.src=src
  await image.decode()
 },'data:image/png;base64,'+PNG.sync.write(chart).toString('base64'))
 const home=page.getByRole('button',{name:'MockFacet home'})
 const clip=await home.boundingBox()
 const shot=async()=>PNG.sync.read(await page.screenshot({clip})).data
 const scroll=async top=>page.locator('.catalog').evaluate(async(c,y)=>{
  c.scrollTop=y
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 },top)
 await scroll(160)
 const glass=await shot()
 assert.deepEqual(await home.boundingBox(),clip)
 const style=await page.addStyleTag({content:'.glass-logo,.glass-logo canvas{filter:none!important;backdrop-filter:none!important}'})
 const flat=await shot()
 assert.ok(glass.filter((n,i)=>i%4===0&&Math.abs(n-flat[i])>30).length>150,'facets bend the photo')
 await style.evaluate(el=>el.remove())
 await scroll(168)
 const shifted=await shot()
 assert.notDeepEqual(shifted,glass)
 await page.addStyleTag({content:'.glass-logo{visibility:hidden}'})
 const background=await shot()
 for(const [x,y] of [[5,5],[66,66],[125,125]]){
  const i=4*(y*132+x)
  assert.deepEqual(shifted.subarray(i,i+4),background.subarray(i,i+4),'center and corners are clear')
 }
 await home.tap()
 assert.equal(await page.locator('.catalog').evaluate(n=>n.scrollTop),0)
 console.log('✓ live refraction, transparent logo cutout, sticky home action')
})
