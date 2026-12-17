// Derive the static library images from the same canvas used for uploaded screens.
import {finishes,previewFile} from '../devices.mjs'
import {describe} from '../catalog.mjs'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:2,reducedMotion:'reduce'})
 await page.goto(pathToFileURL(resolve('MockFacet.html')).href)
 await page.setInputFiles('#file','assets/images.jpeg')
 for(const id of [33,34,35,36,37,38,39,42,52]){
  const selector='canvas[data-scene="'+id+'"]'
  const canvas=page.locator(selector)
  await canvas.scrollIntoViewIfNeeded()
  const {device}=describe(id)
  for(const color of id>=40?Object.keys(finishes[device]):[null]){
   if(color)await page.locator('[data-id="'+id+'"]').getByRole('radio',{name:color,exact:true}).check()
   await page.waitForSelector(selector+'[data-ready=true]'+(color?'[data-finish="'+color+'"]':''))
   const encoded=await canvas.evaluate(c=>c.toDataURL('image/webp',.94))
   const file=color?previewFile(id,device,color):'assets/preview'+id+'.webp'
   await writeFile(file,Buffer.from(encoded.split(',')[1],'base64'))
   console.log('Updated',file)
  }
 }
}finally{await browser.close()}
