import {run} from './setup.mjs'
import assert from 'node:assert/strict'

// Check both sides of layout breakpoints, short web views and rotated phones.
const sizes=[[320,480],[320,568],[360,640],[374,740],[375,667],[390,844],[393,852],[412,915],[430,932],[480,800],[540,720],[650,860],[651,880],[768,1024],[820,1180],[1024,1366],[568,320],[640,360],[667,375],[740,360],[844,390],[932,430],[960,540],[900,600],[999,590],[1024,768],
 [393,759,59,34,0],[430,840,59,34,0],[812,320,0,21,44],[852,360,0,21,59],[932,390,0,21,59],
 [1024,768],[390,844],[844,390],[375,667],[360,480],[375,540],[600,540],[720,540],[720,560]]
await run(async(browser,url)=>{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
 const issues=[]
 let checked=0
 await page.goto(url+'#library')
 // Simulate notches and the home indicator in engines without a device shell.
 await page.evaluate(()=>{
  const style=document.querySelector('#studio-theme')
  style.textContent=style.textContent.replaceAll('env(safe-area-inset-','var(--safe-area-inset-')
 })
 const frame=id=>page.waitForSelector('#hero[data-frame="'+id+'"][aria-busy=false]:not([data-moving=true])')
 const resize=(width=390,height=844)=>page.setViewportSize({width,height})
 async function inspect(name){
  for(const [w,h,top=0,bottom=0,side=0] of sizes){
   checked++
   await resize(w,h)
   await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h],{timeout:3000})
   const errors=await page.evaluate(async({top,bottom,side})=>{
    for(const [key,n] of Object.entries({top,bottom,left:side,right:side}))
     document.documentElement.style.setProperty('--safe-area-inset-'+key,n+'px')
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const errors=[]
    const catalog=!document.querySelector('.catalog').hidden
    const portrait=innerWidth<=innerHeight||innerHeight>550&&innerWidth<=999
    const targets=catalog?'.catalog-brand,.categories>.action,.filter-menu:not([inert]),.searchbox,.upload button,.empty-actions button':
     'main .zoom-control,main .action,main .thumb,main .finishes label,main .popup:not([inert])'+(portrait&&!document.querySelector('main.expanded')?',#hero':'')
    const visible=[...document.querySelectorAll(targets)].filter(n=>n.offsetWidth)
    const title=n=>n.id||n.getAttribute('aria-label')||n.className||n.tagName
    if(!catalog&&innerWidth<=650&&document.querySelector('main:not(.expanded) .rail>.action')?.offsetWidth)errors.push('compact strip shows arrows')
    if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errors.push('page scroll')
    if(innerWidth>window.visualViewport.width+1)errors.push('viewport enlarged')
    for(const [i,n] of visible.entries()){
     const a=n.getBoundingClientRect()
     if(a.left<side-.6||a.top<top-.6||a.right>innerWidth-side+.6||a.bottom>innerHeight-bottom+.6)errors.push(title(n)+' clipped')
     const minWidth=n.matches('.finishes label')?32:44
     if(n.matches('button,label,.searchbox')&&(a.height<43.5||a.width<minWidth-.5))errors.push(title(n)+' too small')
     if(n.matches('button,label')&&!n.disabled&&!n.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)))errors.push(title(n)+' blocked')
     for(const m of visible.slice(i+1)){
      const b=m.getBoundingClientRect()
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.8&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.8)
       errors.push(title(n)+' overlaps '+title(m))
     }
    }
    return errors
   },{top,bottom,side})
   if(errors.length)issues.push([name,w,h,errors])
  }
  console.log(name,issues.filter(a=>a[0]===name))
  await resize()
 }
 await page.fill('#search','no-such-mockup')
 await inspect('empty search')
 await page.tap('[aria-label="Clear search"]')
 await page.tap('.categories>button')
 await inspect('filters')
 await page.getByRole('menuitemradio',{name:'Scenes'}).tap()
 await page.fill('#search','noir')
 await page.tap('[aria-label="Clear search"]')
 await page.tap('.catalog-brand')
 await page.tap('#result-36');await frame(36)
 assert.equal(await page.locator('#format').innerText(),'4:5')
 await inspect('photo')
 await page.tap('#format')
 await inspect('sizes')
 await page.locator('.sizes button').nth(2).tap()
 await frame(36)
 await inspect('4:5')
 await page.setInputFiles('#file','assets/preview33.webp')
 await page.waitForSelector('.controls')
 await frame(36)
 await inspect('crop')
 await page.tap('.close')
 await page.tap('#expand')
 await inspect('full screen')
 await page.tap('#expand')
 await page.tap('.back');await page.waitForSelector('.catalog:visible')
 await inspect('catalog with media')
 await page.tap('#result-42');await frame(42)
 await inspect('3D')
 await page.tap('#layers')
 await inspect('3D layer menu')
 await page.tap('#layers')
 assert.equal(await page.locator('#format').count(),0)
 await page.tap('#background')
 await inspect('3D backgrounds')
 assert.equal(await page.locator('.background-options svg').count(),0)
 const activeTiles=await page.locator('.device .sizes [aria-pressed=true]').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor))
 assert.deepEqual(activeTiles,['rgb(255, 255, 255)','rgb(255, 255, 255)'])
 await page.tap('.background-options [data-swatch=horizon]')
 await page.tap('#background')
 await page.waitForSelector('.background-options [aria-pressed=true] [data-swatch=horizon]')
 await page.tap('#background')
 await page.tap('#save')
 await inspect('3D export menu')
 await page.tap('#save')
 await page.tap('#expand')
 await inspect('3D full screen')
 await page.tap('#expand')
 await frame(42)
 await page.tap('#adjust')
 await inspect('3D crop')
 await page.tap('.close')
 await page.tap('main [aria-label="Remove screenshot"]')
 await page.tap('.back')
 await page.waitForSelector('.catalog:visible')
 await page.tap('#result-52');await frame(52)
 await inspect('iPhone 17')
 assert.deepEqual(issues,[])
 console.log('✓',checked,'mobile layouts')
})
