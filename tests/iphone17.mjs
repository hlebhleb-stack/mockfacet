import {run} from './setup.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:1512,height:864},reducedMotion:'reduce'})
 const models=[]
 page.on('request',req=>{if(req.url().includes('.glb'))models.push(req.url())})
 const frame=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]:not([data-moving=true])')
 const color=(scope,name)=>page.locator(scope).getByRole('radio',{name,exact:true})
 const card='[data-id="52"]'
 const download=async()=>{
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
  const png=PNG.sync.read(await readFile(await file.path()))
  return {name:file.suggestedFilename(),...png}
 }
 await page.goto(url+'#library')
 await page.waitForSelector('#result-52 img[data-current]')
 const urls=await page.locator('#result-52 img').evaluateAll(imgs=>Promise.all(imgs.map(async img=>{
  await img.decode()
  return img.currentSrc
 })))
 assert.equal(new Set(urls).size,5)
 assert.deepEqual(models,[],'covers should not require a 3D download')
 await color(card,'Mist Blue').check()
 await page.click('#result-52')
 await frame(52)
 await page.click('#background');await page.click('.background-options [data-swatch=transparent]')
 assert.equal(new URL(page.url()).hash,'#iphone-17')
 assert.ok(await color('main','Mist Blue').isChecked())
 await page.click('#hero')
 for(let i=0;i<36;i++)await page.keyboard.press('ArrowLeft')
 await frame(52)
 let dimensions
 for(const name of ['Mist Blue','Sage','Black','White','Lavender']){
  await color('main',name).check()
  await frame(52)
  const {name:filename,width,height,data}=await download()
  assert.equal(filename,'iPhone-17-3D-'+name.replace(' ','-')+'-'+width+'x'+height+'.png')
  dimensions??=[width,height]
  assert.deepEqual([width,height],dimensions)
  assert.equal(data[3],0)
  const offset=4*(Math.floor(height*.68)*width+Math.floor(width*.55))
  const [r,g,b,a]=data.subarray(offset,offset+4)
  const valid={'Mist Blue':b>g&&g>r,Sage:g>r&&r>b,Black:Math.max(r,g,b)<90,White:Math.min(r,g,b)>185,Lavender:b>g&&r>g}
  assert.ok(a===255&&valid[name],name+' '+[r,g,b,a])
  console.log('✓',filename,[r,g,b])
 }
 await page.click('.move-device')
 const box=await page.locator('.stage').boundingBox()
 const x=box.x+box.width/2,y=box.y+box.height/2
 await page.mouse.move(x,y)
 await page.mouse.down()
 await page.mouse.move(x+box.width*.34,y)
 await page.mouse.up()
 await page.waitForSelector('.detail:visible')
 const {width,height,data}=await download()
 assert.ok(Math.abs(width-height*box.width/box.height)<5)
 const alpha=f=>data[4*(width*(height/2)+Math.floor(width*f))+3]
 assert.equal(alpha(.5),0)
 assert.equal(alpha(.84),255)
 await page.click('.back')
 await page.click('#result-42')
 await frame(42)
 assert.ok(await color('main','Silver').isChecked())
 await color('main','Black').check()
 await frame(42)
 await page.click('.back')
 await page.click('#result-52')
 await frame(52)
 assert.ok(await color('main','Lavender').isChecked())
 console.log('✓ wide frame export and independent model finishes')
})
