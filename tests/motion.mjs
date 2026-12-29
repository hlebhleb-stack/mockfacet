import {run,zoomValue} from './setup.mjs'
import assert from 'node:assert/strict'

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:1512,height:945},reducedMotion:'no-preference'})
 await page.goto(url+'#frosted-glass')
 await page.waitForSelector('#hero[data-frame="34"][aria-busy=false]')
 await page.locator('#hero').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
 assert.ok(await page.locator('main [data-glass-matte]').evaluateAll(nodes=>
  nodes.every(n=>!getComputedStyle(n).cornerShape||getComputedStyle(n).cornerShape==='round')
 ),'native blur must fit inside the matte lens')
 for(const [left,right] of [['header .lighting','#expand'],['#format','#save']]){
  const a=await page.locator(left).boundingBox(),b=await page.locator(right).boundingBox()
  const gap=b.x-a.x-a.width
  assert.ok(gap>0&&gap<6,left+' must be within glass merge distance')
 }
 for(const trigger of ['#format','#format','#adjust','#adjust']){
  await page.click(trigger)
  assert.equal(await page.locator('#hero').evaluate(el=>el.getAnimations().length),0,
   'opening or closing a desktop menu must not animate the preview')
 }
 console.log('✓ first export menu leaves the preview still and action pairs stay close')
})

await run(async(browser,url)=>{
 for(const device of [false,true]){
  const page=await browser.newPage({viewport:device?{width:390,height:844}:{width:1440,height:844},
   isMobile:device,hasTouch:device,reducedMotion:'no-preference'})
  await page.goto(url+(device?'#front':'#frosted-glass'))
  await page.waitForSelector('#hero[data-frame][aria-busy=false]')
  await page.click(device?'#background':'#format')
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.sizes')).opacity==='1')
  const samples=await page.evaluate(async device=>{
   const stage=document.querySelector('.stage'),popup=document.querySelector('.sizes')
   const measure=()=>{
    const r=stage.getBoundingClientRect()
    return {ratio:r.width/r.height,menu:popup.getBoundingClientRect().right,opacity:Number(getComputedStyle(popup).opacity)}
   }
   const frames=[measure()]
   const choice=device?popup.querySelector('[data-ratio="9:16"]'):popup.querySelectorAll('button')[2]
   choice.click()
   do{
    await new Promise(requestAnimationFrame)
    frames.push(measure())
   }while(stage.hasAttribute('data-reframing')&&frames.length<150)
   return frames
  },device)
  const start=samples[0],end=samples.at(-1),ratio=device?9/16:4/5
  assert.ok(Math.abs(end.ratio-ratio)<.001)
  assert.ok(samples.some(s=>s.ratio<start.ratio-.01&&s.ratio>ratio+.01&&s.opacity>0&&s.opacity<1),
   'the actual crop should resize while the menu fades')
  assert.ok(Math.abs(samples[1].menu-start.menu)<10,'the outgoing menu must stay with its trigger')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.click(device?'#background':'#format')
  await page.click(device?'[data-ratio=Auto]':'.sizes button:last-child')
  assert.equal(await page.locator('.stage[data-reframing],.popup').count(),0)
  await page.close()
 }
 console.log('✓ photo and 3D framing interpolate with the menu and respect reduced motion')
})

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'})
 await page.goto(url+'#library')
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
 // Only the cover transitions. The lens stays translucent over native blur.
 const card=page.locator('.entry[data-id="36"]')
 await card.scrollIntoViewIfNeeded()
 await card.locator('[data-scene="37"][data-ready=true]').waitFor({state:'attached'})
 if(await card.locator('.heart[data-glass-ready]').count()){
  const samples=await card.evaluate(async node=>{
   const canvas=node.querySelector('.heart canvas'),g=canvas.getContext('2d')
   const toggle=node.querySelector('.lighting'),layer=node.querySelector('[data-scene="37"]')
   const samples=new Set()
   const style=getComputedStyle(node.querySelector('.heart'))
   if(!(style.backdropFilter||style.webkitBackdropFilter).includes('blur('))return false
   const start=performance.now()
   toggle.click()
   while(performance.now()-start<500){
    await new Promise(resolve=>requestAnimationFrame(resolve))
    const opacity=Number(getComputedStyle(layer).opacity)
    if(opacity>0&&opacity<1)samples.add(g.getImageData(canvas.width/2,canvas.height/2,1,1).data[3])
   }
   toggle.click()
   return samples.size===1&&[...samples][0]>=180&&[...samples][0]<=188
  })
  assert.ok(samples,'heart lens should retain a stable matte tint throughout the fade')
 }
 await page.tap('.entry[data-id="38"] .lighting')
 await page.waitForSelector('#result-38[data-lighting="39"] [data-scene="38"]',{state:'hidden'})
 await page.tap('#result-38')
 const ready=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]')
 await ready(39)
 for(const [trigger,panel] of [['#adjust','.controls'],['#format','.sizes']]){
  await page.tap(trigger)
  assert.ok(await page.locator(panel).evaluate(node=>{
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
 await page.goto(url+'#library')
 await page.locator('[data-id="42"]').scrollIntoViewIfNeeded()
 await page.waitForSelector('[data-id="42"] img[data-current][data-ready=true]')
 const layers=await page.locator('[data-id="42"] .cover-stack img').elementHandles()
 assert.equal(layers.length,4)
 await Promise.all(layers.map(img=>img.evaluate(n=>n.decode())))
 const color=name=>page.locator('main:visible, .catalog:visible [data-id="42"]').getByRole('radio',{name,exact:true}).tap()
 const checkSwatches=async selector=>{
  const swatches=await page.locator(selector+' .finishes input+span').evaluateAll(nodes=>nodes.map(node=>{
   const style=getComputedStyle(node)
   return {gloss:style.backgroundImage,scale:Number(style.scale)}
  }))
  assert.equal(swatches.length,4)
  assert.ok(swatches.every(s=>s.gloss.includes('radial-gradient')))
  assert.equal(swatches.filter(s=>s.scale>1).length,1)
 }
 await checkSwatches('[data-id="42"]')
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
 await page.waitForFunction(()=>{
  const opacity=Number(getComputedStyle(document.querySelector('.cover-stack [data-finish=Black]')).opacity)
  return opacity>0&&opacity<1
 })
 const swatch=page.locator('[data-id="42"] input:checked+span')
 await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-id="42"] input:checked+span')).scale)>1.1)
 assert.equal(await swatch.locator('svg').count(),0)
 assert.equal(await swatch.evaluate(n=>getComputedStyle(n).outlineStyle),'none')
 await color('Glacier')
 await color('Burgundy')
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.cover-stack [data-finish=Burgundy]')).opacity==='1')
 for(const layer of layers)assert.ok(await layer.evaluate(n=>n.isConnected))
 assert.equal(await page.locator('[data-id="42"] canvas.finish-fade').count(),0)
 await page.tap('#result-42')
 await page.waitForSelector('#hero[data-frame="42"][aria-busy=false]')
 await checkSwatches('main')
 await color('Silver')
 await fade('.stage')
 assert.equal(await page.locator('.catalog .finish-fade').count(),0)
 await color('Black')
 await page.waitForSelector('#hero[aria-busy=false]')
 await page.waitForSelector('.finish-fade',{state:'detached'})
 await page.getByRole('slider',{name:'Zoom'}).fill(zoomValue(4))
 await page.waitForSelector('.detail[data-finish=Black]:visible')
 await page.evaluate(()=>{
  const mutations=new MutationObserver(()=>window.interrupted=true)
  mutations.observe(document.querySelector('.detail'),{attributes:true,attributeFilter:['hidden']})
  mutations.observe(document.querySelector('#save'),{attributes:true,attributeFilter:['disabled']})
  window.interrupted=false
  window.watchFinish=mutations
 })
 await color('Glacier')
 await fade('.stage')
 assert.equal(await page.locator('.detail+.finish-fade').count(),1)
 await color('Burgundy')
 await color('Black')
 await page.waitForSelector('.detail[data-finish=Black]:visible')
 await page.waitForSelector('#hero[aria-busy=false]',{state:'attached'})
 await page.waitForSelector('.stage .finish-fade',{state:'detached'})
 assert.equal(await page.evaluate(()=>{window.watchFinish.disconnect();return window.interrupted}),false)
 await page.tap('.back')
 await page.setInputFiles('#file','assets/images.jpeg')
 await page.locator('[data-id="42"]').scrollIntoViewIfNeeded()
 await page.waitForSelector('[data-id="42"] canvas[data-finish=Black]')
 await color('Silver')
 await fade('[data-id="42"]')
 await page.emulateMedia({reducedMotion:'reduce'})
 await color('Burgundy')
 await page.waitForSelector('[data-id="42"] canvas[data-finish=Burgundy]')
 assert.equal(await page.locator('.finish-fade').count(),0)
 console.log('✓ finish transitions, rapid changes, uploads and reduced motion')
})

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:1280,height:800}})
 await page.goto(url+'#front')
 await page.waitForSelector('#hero[aria-busy=false][data-frame]')
 const move=page.locator('.move-device')
 const positions=()=>page.locator('.orbit-tools>:is(.finishes,.orbit-actions)').evaluateAll(nodes=>nodes.map(n=>n.offsetLeft))
 const start=await positions()
 for(const pressed of [true,false]){
  await move.click()
  await page.waitForFunction(()=>{
   const opacity=Number(getComputedStyle(document.querySelector('.gesture [aria-hidden=false]')).opacity)
   return opacity>0&&opacity<1
  })
  assert.equal(await move.getAttribute('aria-pressed'),String(pressed))
  assert.deepEqual(await positions(),start)
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.gesture [aria-hidden=false]')).opacity==='1')
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await move.click()
 assert.equal(await page.locator('.gesture [aria-hidden=false]').evaluate(n=>getComputedStyle(n).opacity),'1')
 console.log('✓ move and rotate hints fade without shifting controls')
})

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
 await page.goto(url+'#front')
 await page.waitForSelector('#hero[data-frame="42"][aria-busy=false]')
 const zoom=page.locator('.zoom-control')
 const input=zoom.locator('input[type=range]')
 await input.fill(zoomValue(2.25))
 for(const opening of [true,false]){
  const faded=await zoom.evaluate(async node=>{
   const intermediate=el=>{
    const opacity=el&&Number(getComputedStyle(el).opacity)
    return opacity>0&&opacity<1
   }
   let zoom=false,adjust=false
   document.querySelector('#adjust').click()
   const start=performance.now()
   do{
    await new Promise(requestAnimationFrame)
    zoom ||= intermediate(node)
    adjust ||= intermediate(document.querySelector('.controls .adjust-range'))
   }while(performance.now()-start<500)
   return {zoom,adjust}
  })
  assert.deepEqual(faded,{zoom:true,adjust:true})
  assert.equal(await zoom.isVisible(),!opening)
  assert.equal(await input.getAttribute('aria-valuetext'),'2.25×')
 }
 console.log('✓ mobile zoom and adjustment sliders fade both ways without resetting scale')
 await page.tap('#background')
 await page.tap('.background-options [data-swatch=graphite]')
 await page.waitForSelector('.sizes',{state:'detached'})
 for(const [trigger,popup] of [['#background','.sizes'],['#save','.export-options']]){
  await page.tap(trigger)
  await page.waitForFunction(selector=>{
   const node=document.querySelector(selector)
   return node&&Number(getComputedStyle(node).opacity)>0&&Number(getComputedStyle(node).opacity)<1
  },popup)
  await page.waitForFunction(selector=>getComputedStyle(document.querySelector(selector)).opacity==='1',popup)
  await page.tap(trigger)
  await page.waitForFunction(selector=>{
   const node=document.querySelector(selector)
   return node?.inert&&Number(getComputedStyle(node).opacity)>.1&&Number(getComputedStyle(node).opacity)<.95
  },popup)
  await page.evaluate(selector=>document.querySelector(selector).click(),trigger)
  await page.waitForFunction(selector=>{
   const node=document.querySelector(selector)
   return node&&!node.inert&&getComputedStyle(node).opacity==='1'
  },popup)
  await page.tap(trigger)
  await page.waitForSelector(popup,{state:'detached'})
 }
 assert.equal(await input.getAttribute('aria-valuetext'),'2.25×')
 console.log('✓ mobile frame, background and export menus reverse without resetting zoom')
})
