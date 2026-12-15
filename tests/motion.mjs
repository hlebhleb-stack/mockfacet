import {run} from './setup.mjs'
import assert from 'node:assert/strict'

await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'})
 await page.goto(url)
 await page.tap('.categories>button')
 await page.getByRole('menuitemradio',{name:'Scenes'}).tap()
 await page.waitForSelector('.filter-menu',{state:'hidden'})
 await page.tap('.entry[data-id="38"] .lighting')
 await page.waitForSelector('#result-38[data-lighting="39"] [data-scene="38"]',{state:'hidden'})
 await page.tap('#result-38')
 const ready=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]')
 await ready(39)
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
