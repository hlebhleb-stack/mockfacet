import {run} from './setup.mjs'
import assert from 'node:assert/strict'

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'})
 await page.goto(url)
 // Align a card heart with the search edge, then bring the upper row
 // within the shader's merge distance. Both search edges should stay intact.
 await page.waitForSelector('.searchbox')
 await page.evaluate(()=>document.fonts.ready)
 const search=page.locator('.searchbox')
 await page.waitForSelector('.searchbox:not([data-glass-starting])')
 if(await search.evaluate(node=>node.hasAttribute('data-glass-ready'))){
  const edge=()=>search.evaluate(node=>{
   const canvas=node.querySelector('canvas'),rect=canvas.getBoundingClientRect()
   const box=node.getBoundingClientRect(),ctx=canvas.getContext('2d')
   const dx=canvas.width/rect.width,dy=canvas.height/rect.height
   return [box.top+2,box.bottom-2].map(y=>{
    const row=ctx.getImageData((box.right-48-rect.left)*dx,(y-rect.top)*dy,24*dx,1).data
    return row.filter((_,i)=>i%4===3).reduce((a,b)=>a+b,0)/(row.length/4)
   })
  })
  const before=await edge()
  await page.evaluate(()=>{
   const bar=document.querySelector('.catalog-bar')
   bar.style.rowGap='1px'
   const bottom=document.querySelector('.searchbox').getBoundingClientRect().bottom
   document.querySelector('.catalog').scrollTop=document.querySelector('.entry .heart').getBoundingClientRect().top-bottom+4
  })
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
  const after=await edge()
  assert.ok(after.every((a,i)=>Math.abs(a-before[i])<10),'search must not merge with the row above or a scrolling heart')
  await page.evaluate(()=>{
   document.querySelector('.catalog-bar').style.rowGap=''
   document.querySelector('.catalog').scrollTop=0
  })
 }
 const heart=page.locator('.entry[data-id="33"] .heart button')
 for(const saving of [true,false]){
  const inset=await heart.evaluate(async button=>{
   button.click()
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const icon=button.querySelector('.heart-fill'),[pulse]=icon.getAnimations()
   pulse.currentTime=pulse.effect.getTiming().duration*.45
   const top=parseFloat(getComputedStyle(icon).clipPath.slice(6))
   await pulse.finished
   return top
  })
  assert.ok(inset>0&&inset<100)
  assert.equal(await heart.getAttribute('aria-pressed'),String(saving))
 }
 await page.tap('.categories>button')
 await page.getByRole('menuitemradio',{name:'Scenes'}).tap()
 await page.waitForSelector('.filter-menu',{state:'hidden'})
 // The heart must sample the fading cover before transitionend, even after a reversal.
 const card=page.locator('.entry[data-id="36"]')
 await card.scrollIntoViewIfNeeded()
 await card.locator('[data-scene="37"][data-ready=true]').waitFor({state:'attached'})
 if(await card.locator('.heart[data-glass-ready]').count()){
  const samples=await card.evaluate(async node=>{
   const canvas=node.querySelector('.heart canvas'),g=canvas.getContext('2d')
   const toggle=node.querySelector('.lighting'),layer=node.querySelector('[data-scene="37"]')
   const samples=new Set()
   const start=performance.now()
   toggle.click()
   while(performance.now()-start<500){
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const opacity=Number(getComputedStyle(layer).opacity)
    if(opacity>0&&opacity<1)samples.add(g.getImageData(canvas.width/2,canvas.height/2,1,1).data[0])
   }
   toggle.click()
   return samples.size
  })
  assert.ok(samples>=3,'heart glass should track the cover throughout the fade')
 }
 await page.tap('.entry[data-id="38"] .lighting')
 await page.waitForSelector('#result-38[data-lighting="39"] [data-scene="38"]',{state:'hidden'})
 await page.tap('#result-38')
 const ready=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]')
 await ready(39)
 for(const [trigger,panel] of [['#adjust','.controls'],['#format','.sizes']]){
  await page.tap(trigger)
  if(panel==='.controls')assert.ok(await page.locator(panel).evaluate(node=>{
   const style=getComputedStyle(node)
   return (style.backdropFilter||style.webkitBackdropFilter).includes('blur(')&&!node.querySelector('.panel-glass')
  }))
  await page.waitForFunction(selector=>getComputedStyle(document.querySelector(selector)).opacity==='1',panel)
  await page.tap(trigger)
  await page.waitForFunction(selector=>{
   const node=document.querySelector(selector)
   if(!node?.inert||!node.offsetHeight)return false
   const opacity=Number(getComputedStyle(node).opacity)
   return opacity>0&&opacity<1
  },panel)
  await page.waitForSelector(panel,{state:'detached'})
 }
 for(const id of ['pick','save','adjust']){
  const button=page.locator('#'+id)
  assert.ok(await button.getAttribute('aria-label'))
  assert.ok(await button.locator('.mobile-icon').isVisible())
  assert.equal((await button.boundingBox()).width,44)
 }
 await page.tap('header .lighting')
 await ready(38)
 await page.waitForFunction(()=>[...document.querySelectorAll('canvas[data-light]')].some(c=>{
  const opacity=Number(getComputedStyle(c).opacity)
  return opacity>0&&opacity<1
 }))
 await page.tap('header .lighting')
 await ready(39)
 await page.waitForSelector('canvas[data-light]',{state:'detached'})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.tap('header .lighting')
 await ready(38)
 assert.equal(await page.locator('canvas[data-light]').count(),0)
})

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await page.goto(url)
 await page.locator('.cutout').scrollIntoViewIfNeeded()
 await page.waitForSelector('.cutout img[data-ready=true]')
 const color=name=>page.getByRole('radio',{name,exact:true}).tap()
 const fade=async selector=>{
  await page.waitForFunction(selector=>{
   const node=document.querySelector(selector+' .finish-fade')
   if(!node)return false
   const opacity=Number(getComputedStyle(node).opacity)
   return opacity>0&&opacity<1
  },selector,{timeout:5000})
  assert.equal(await page.locator(selector+' .finish-fade').count(),1)
 }
 await color('Black')
 await fade('.cutout')
 const swatch=page.locator('.cutout input:checked+span')
 await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.cutout input:checked+span')).scale)>1.1)
 assert.equal(await swatch.locator('svg').count(),0)
 assert.equal(await swatch.evaluate(n=>getComputedStyle(n).outlineStyle),'none')
 await color('Glacier')
 await color('Burgundy')
 await page.waitForSelector('.finish-fade',{state:'detached'})
 await page.tap('#result-42')
 await page.waitForSelector('#hero[data-frame="42"][aria-busy=false]')
 await color('Silver')
 await fade('.stage')
 await color('Black')
 await page.waitForSelector('#hero[aria-busy=false]')
 await page.waitForSelector('.finish-fade',{state:'detached'})
 await page.tap('.back')
 await page.setInputFiles('#file','assets/images.jpeg')
 await page.locator('.cutout').scrollIntoViewIfNeeded()
 await page.waitForSelector('.cutout canvas[data-finish=Black]')
 await color('Silver')
 await fade('.cutout')
 await page.emulateMedia({reducedMotion:'reduce'})
 await color('Burgundy')
 await page.waitForSelector('.cutout canvas[data-finish=Burgundy]')
 assert.equal(await page.locator('.finish-fade').count(),0)
 console.log('✓ finish transitions, rapid changes, uploads and reduced motion')
})
