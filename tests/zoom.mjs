import {run,zoomValue} from './setup.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'

await run(async(browser,url)=>{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'})
  await page.goto(url+'#front')
 await page.click('#background');await page.click('.background-options [data-swatch=transparent]')
  await page.waitForSelector('#hero[data-frame="42"][aria-busy=false]')
  assert.equal(await page.locator('.inspect').count(),0)
  const slider=page.getByRole('slider',{name:'Zoom'})
  const stage=await page.locator('.stage').boundingBox()
  const x=stage.x+stage.width/2,y=stage.y+stage.height/2
  assert.ok(await page.locator('.zoom-control.frost').evaluate(n=>{
   const style=getComputedStyle(n)
   return (style.backdropFilter||style.webkitBackdropFilter).includes('blur(')
  }))
  if(viewport.width>1000){
   assert.ok(stage.width>=viewport.width-60,'desktop stage fills the available width')
   const back=await page.locator('.back').boundingBox(),zoom=await page.locator('.zoom-control').boundingBox()
   assert.ok(Math.abs(zoom.x-back.x-back.width-5)<.1)
  }
  await slider.click()
  assert.ok(await slider.evaluate(input=>[input,input.parentElement].every(n=>getComputedStyle(n).outlineStyle==='none')))
  for(const value of [.25,.5,1,1.15,4.02]){
   await slider.fill(zoomValue(value))
   await page.click('.move-device')
   await page.mouse.move(x,y)
   await page.mouse.down()
   await page.mouse.move(x+42,y-55)
   await page.mouse.up()
   const translation=()=>page.locator('#hero').evaluate(c=>{
    const [x,y=0]=c.style.translate.split(' ').map(parseFloat)
    return [x,y]
   })
   assert.deepEqual(await translation(),[42,-55])
   await page.mouse.move(x,y)
   await page.mouse.down()
   await page.mouse.move(x-84,y+110)
   await page.mouse.up()
   assert.deepEqual(await translation(),[-42,55])
   await page.mouse.move(x,y)
   await page.mouse.down()
   await page.mouse.move(x+39,y-30)
   assert.deepEqual(await translation(),[0,25])
   await page.waitForSelector('.stage[data-panning] .guides[data-center-x=true][data-center-y=false]')
   await page.mouse.move(x+44,y-54,{steps:10})
   await page.waitForSelector('.guides[data-center-x=true][data-center-y=true]')
   await page.mouse.move(x+55,y-54,{steps:11})
   assert.deepEqual(await translation(),[13,0],'small steps should leave a snapped axis')
   await page.mouse.up()
   assert.equal(await page.locator('.stage[data-panning]').count(),0)
   await page.click('[aria-label="Reset rotation"]')
   assert.equal(await slider.getAttribute('aria-valuetext'),'1×')
   assert.equal(await page.locator('.move-device').getAttribute('aria-pressed'),'false')
  }
  await slider.press('Home')
  assert.equal(await slider.getAttribute('aria-valuetext'),'0.25×')
  assert.equal(await page.locator('#hero').evaluate(c=>c.style.scale),'0.25')
  const [small]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const mini=PNG.sync.read(await readFile(await small.path()))
  assert.ok(Math.abs(mini.width-mini.height*stage.width/stage.height)<5)
  let occupied=0
  for(let row=0;row<mini.height;row++){
   if(mini.data[4*(row*mini.width+mini.width/2)+3])occupied++
  }
  const fraction=occupied/Math.min(mini.width,mini.height)
  assert.ok(fraction>.20&&fraction<.23,'0.25× export keeps the visible margin')
  await slider.press('End')
  await page.waitForFunction(()=>document.querySelector('#hero').style.scale==='16')
  // Pan the left edge of the phone into the middle of the visible frame.
  const side=Math.min(stage.width,stage.height)
  await page.keyboard.down('Shift')
  for(let i=0;i<8;i++){
   await page.mouse.move(x-side*.20,y)
   await page.mouse.down()
   await page.mouse.move(x+side*.20,y)
   await page.mouse.up()
  }
  await page.keyboard.up('Shift')
  await page.waitForSelector('.detail:visible')
  await page.click('.move-device')
  await page.waitForSelector('.guides[data-move=true]')
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const {width,height,data}=PNG.sync.read(await readFile(await file.path()))
  assert.equal(Math.max(width,height),2880)
  assert.ok(Math.abs(width-height*stage.width/stage.height)<5)
  const alpha=t=>data[4*(width*(height/2)+Math.floor(width*t))+3]
  assert.equal(alpha(.15),0)
  assert.equal(alpha(.85),255)
  await page.click('.move-device')
  const [clean]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const withoutGuides=PNG.sync.read(await readFile(await clean.path()))
  assert.ok(data.equals(withoutGuides.data),'exported pixels should be identical with and without guides')
  await page.click('[aria-label="Reset rotation"]')
  await page.waitForSelector('main[data-zoomed=false]')
  const [full]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const png=PNG.sync.read(await readFile(await full.path()))
  assert.equal(png.data[3],0)
  assert.ok(png.height>png.width*1.8)
  // A chosen frame is explicit even on a centered transparent device.
  await page.click('#background')
  await page.click('[data-ratio="9:16"]')
  const [story]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const image=PNG.sync.read(await readFile(await story.path()))
  assert.deepEqual([image.width,image.height],[1620,2880])
  assert.equal(image.data[3],0)
  console.log('✓ 16×, pan, PNG and fit',width,height)
  await page.close()
 }
})
