import {chromium} from 'playwright'
import fs from 'node:fs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:840},recordVideo:{dir:'/tmp/mf-review',size:{width:1280,height:840}}})
page.on('pageerror',console.error)
page.setDefaultTimeout(16000)
await page.setContent(`<style>body{margin:0;background:#222;color:white;font:16px system-ui}header{height:60px;display:flex;align-items:center;padding:0 24px;gap:40px}iframe{display:block;width:100%;height:780px;border:0}b{color:#ccc}</style><header><b>MockFacet · Plugin UI test</b><span>Open Plugins & widgets → MockFacet. No sign-in required.</span></header><iframe></iframe>`)
await page.evaluate(html=>{
 const iframe=document.querySelector('iframe')
 window.onmessage=async e=>{
 const m=e.data.pluginMessage
 const post=pluginMessage=>iframe.contentWindow.postMessage({pluginMessage},'*')
 if(!m)return
 if(m.type==='ready')post({type:'selection',name:'Travel / 402 × 874'})
 if(m.type==='use'){
 const c=document.createElement('canvas');c.width=804;c.height=1748
 const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,350,1748)
 bg.addColorStop(0,'#141a51');bg.addColorStop(.55,'#847fff');bg.addColorStop(1,'#ffb689')
 g.fillStyle=bg;g.fillRect(0,0,804,1748)
 g.fillStyle='white';g.font='36px Arial';g.fillText('TOKYO     /     08:15',65,250)
 g.font='bold 126px Arial';g.fillText('Shibuya',60,395)
 g.font='220px Arial';g.fillText('23°',55,645)
 g.font='46px Arial';g.fillText('Clear skies',68,730)
 for(let i=0;i<5;i++){g.fillRect(66,1060+i*123,660,2);g.fillText(['Mon','Tue','Wed','Thu','Fri'][i],66,1140+i*123);g.fillText((23+i)+'°',630,1140+i*123)}
 post({type:'image',bytes:new Uint8Array(await (await new Promise(r=>c.toBlob(r))).arrayBuffer())})
 }
 if(m.type==='insert'){
 document.querySelector('span').textContent='Output sent to Figma API test harness  /  '+m.layers.map(l=>l.name).join('  ·  ')
 window.out=m.layers.length
 post({type:'inserted'})
 }
 }
 iframe.srcdoc=html
},fs.readFileSync('figma-plugin/plugin/ui.html','utf8'))
const f=page.frameLocator('iframe')
const step=async text=>{await page.locator('header span').evaluate((el,t)=>el.textContent=t,text);await page.waitForTimeout(1450)}
await f.getByText('Use selection').waitFor()
await page.waitForTimeout(1800)
await step('1   Select a portrait frame in Figma. Click Use selection to import it locally.')
await f.getByText('Use selection').click()
await f.locator('.entry[data-id="42"] canvas[data-ready=true]').first().waitFor({timeout:10000}).catch(()=>{})
await step('2   Choose a 3D phone or photo scene. Try the first phone.')
await f.locator('#result-42').click()
await f.locator('#hero[aria-busy=false]').waitFor()
await step('3   Choose a finish and drag the phone to rotate it.')
await f.locator('main [type=radio]').last().check({force:true}).catch(()=>{})
let b=await f.locator('#hero').boundingBox()
await page.mouse.move(b.x+b.width/2,b.y+b.height/2)
await page.mouse.down()
await page.mouse.move(b.x+b.width/2-49,b.y+b.height/2+13,{steps:20})
await page.mouse.up()
await page.waitForTimeout(900)
await f.locator('#adjust').click()
await step('4   Adjust the lighting and reflections, then close Adjust.')
await f.locator('#adjust').click()
await step('5   Click Insert layers. In Figma, expand the new frame to edit the screen or hide the camera.')
await f.getByText('Insert layers',{exact:true}).first().click()
await page.waitForFunction(()=>window.out>=3,null,{timeout:60000})
await page.waitForTimeout(2400)
const video=page.video()
await page.close()
await video.saveAs('/tmp/mockfacet-review.webm')
console.log('success')
}finally{await browser.close()}
