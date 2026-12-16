// Derive the static library images from the same canvas used for uploaded screens.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:2,reducedMotion:'reduce'})
 await page.goto(pathToFileURL(resolve('MockFacet.html')).href)
 await page.setInputFiles('#file','assets/images.jpeg')
 for(const id of [33,34,35,36,37,38,39,42]){
  const selector='canvas[data-scene="'+id+'"]'
  const canvas=page.locator(selector)
  await canvas.scrollIntoViewIfNeeded()
  for(const color of id===42?['Silver','Black','Glacier','Burgundy']:[null]){
   if(color)await page.getByRole('radio',{name:color}).check()
   await page.waitForSelector(selector+'[data-ready=true]'+(color?'[data-finish="'+color+'"]':''))
   const encoded=await canvas.evaluate(c=>c.toDataURL('image/webp',.94))
   const suffix=color&&color!=='Silver'?'-'+color:''
   await writeFile('assets/preview'+id+suffix+'.webp',Buffer.from(encoded.split(',')[1],'base64'))
   console.log('Updated',id+suffix)
  }
 }
}finally{await browser.close()}
