import {run} from './setup.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'

const shot=new PNG({width:402,height:878})
shot.data.fill(255)
await run(async(browser,url)=>{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:800},
   reducedMotion:'reduce',isMobile:touch,hasTouch:touch})
  await page.goto(url+'#daylight')
  await page.setInputFiles('#file',{name:'long.png',mimeType:'image/png',buffer:PNG.sync.write(shot)})
  const crop=page.getByRole('slider',{name:'Vertical crop'})
  await crop.waitFor()
  assert.equal(await crop.inputValue(),'0')
  const box=await page.locator('.stage').boundingBox()
  const x=box.x+box.width*.5,y=box.y+box.height*.5
  if(touch){
   const session=await page.context().newCDPSession(page)
   for(const [type,dy] of [['touchStart',0],['touchMove',-30],['touchMove',-80],['touchEnd',0]])
    await session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy}]})
  }else{
   await page.mouse.move(x,y);await page.mouse.down()
   await page.mouse.move(x,y-85,{steps:5});await page.mouse.up()
  }
  assert.equal(await crop.inputValue(),'100')
  await page.click('[aria-label="Close adjustments"]')
  await page.waitForSelector('#hero[aria-busy=false]')
  if(!touch){
   const tall=new PNG({width:402,height:1748})
   for(let i=0;i<tall.data.length;i+=4){
    tall.data[i<tall.data.length/2?i:i+2]=255
    tall.data[i+3]=255
   }
   await page.setInputFiles('#file',{name:'bands.png',mimeType:'image/png',buffer:PNG.sync.write(tall)})
   await crop.waitFor()
   await page.click('[aria-label="Close adjustments"]')
   await page.mouse.move(x,y);await page.mouse.down()
   await page.mouse.move(x,y-box.height*.8,{steps:6});await page.mouse.up()
   await page.click('#adjust')
   assert.equal(await crop.inputValue(),'100')
   await page.click('[aria-label="Close adjustments"]')
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
   const image=PNG.sync.read(await readFile(await file.path()))
   let blue=0
   for(let i=0;i<image.data.length;i+=4)if(image.data[i+2]>image.data[i]+90)blue++
   assert.ok(blue>image.width*image.height*.03)
  }
  await page.close()
  console.log('✓ vertical screen drag',touch?'touch':'mouse + PNG export')
 }
})
