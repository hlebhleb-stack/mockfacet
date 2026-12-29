import {run} from './setup.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'
import {unzipSync,strFromU8} from 'fflate'
import {decodeFigmaData,parseClipboardHtml} from '@figit/fig-kiwi'

await run(async(browser,url)=>{
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1400,height:840},
   reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,acceptDownloads:true})
  await page.addInitScript(offline=>{
   if(offline)Object.defineProperty(window,'Worker',{value:undefined})
   Object.defineProperty(navigator,'clipboard',{value:{write:async([item])=>{
    window.payload=await (await item.getType('text/html')).text()
   }}})
  },mobile)
  await page.goto(url+(mobile?'#iphone-17':'#front'))
  const ready=()=>page.waitForSelector('#hero[data-frame][aria-busy=false]:not([data-moving=true])')
  await ready()
  if(!mobile){
 await page.click('#background');await page.click('.background-options [data-swatch=transparent]')
   await page.click('#background')
   await page.click('[data-ratio="16:9"]')
  }
  if(mobile){
   await page.tap('#background')
   await page.tap('[data-swatch=graphite]')
   await page.tap('#background')
   await page.tap('[data-ratio="9:16"]')
   await page.tap('#hero')
   for(const key of ['ArrowUp','ArrowLeft','ArrowLeft','ArrowLeft',']',']'])await page.keyboard.press(key)
   await ready()
  }
  await page.click('#layers')
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('.layer-options button:last-child')])
  const files=unzipSync(await readFile(await file.path()))
  assert.equal(!!files['Background.png'],mobile)
  const {width:w,height:h,data:screen}=PNG.sync.read(Buffer.from(files['Screen.png']))
  assert.deepEqual([w,h],mobile?[1620,2880]:[2880,1620])
  const body=PNG.sync.read(Buffer.from(files['Body.png']))
  const island=PNG.sync.read(Buffer.from(files['Dynamic Island.png']))
  for(const image of [body,island])assert.deepEqual([image.width,image.height],[w,h])
  const center=(Math.floor(h/2)*w+Math.floor(w/2))*4+3
  assert.equal(screen[center],255)
  assert.equal(body.data[center],0)
  assert.equal(island.data[center],0)
  let remnants=0,brightRim=0
  for(let i=3;i<screen.length;i+=4){
   if(screen[i]===255&&body.data[i])remnants++
   if(screen[i]>0&&screen[i]<255&&body.data[i]&&body.data[i-1]>100)brightRim++
  }
  assert.equal(remnants,0,'body must be transparent across the entire OLED')
  assert.equal(brightRim,0,'antialiased bezel must not contain the bright wallpaper')
  const pins=strFromU8(files['After Effects.txt'])
  const [tl,tr,bl]=Array.from(pins.matchAll(/: (-?[\d.]+), (-?[\d.]+)/g),m=>[Number(m[1]),Number(m[2])])
  assert.equal(tl[1]!==tr[1],mobile)
  if(!mobile){
   // The top glass dips down in front of the recessed earpiece.
   const row=Math.round(tl[1]-(bl[1]-tl[1])*1.22/144.68)
   const receiver=(row*w+Math.round((tl[0]+tr[0])/2))*4
   assert.equal(body.data[receiver+3],255)
   assert.ok(body.data[receiver]<65,'the earpiece must not reflect like the exposed silver rail')
  }
  const [x,y]=tl.map((v,k)=>Math.round(v+.5*(tr[k]-v)+.038*(bl[k]-v)))
  const camera=(y*w+x)*4
  assert.equal(screen[camera+3],255,'the display underneath the island must be continuous')
  assert.equal(body.data[camera+3],0)
  assert.equal(island.data[camera+3],255)
  assert.ok(screen[camera]>island.data[camera]+40,'the camera must not be baked into the artwork')
  let dark=0,light=0
  for(let i=3;i<island.data.length;i+=4)if(island.data[i]===255){
   if(island.data[i-3]<110)dark++
   else light++
  }
  assert.ok(dark>5000&&light<dark*.03,'the island should not include a rectangle of wallpaper')
  await page.click('#layers:enabled')
  await page.click('.layer-options button:first-child')
  await page.waitForFunction(()=>window.payload,null,{timeout:45000})
  const {message}=decodeFigmaData(parseClipboardHtml(await page.evaluate(()=>window.payload)).fig)
  const nodes=message.nodeChanges
  assert.deepEqual(nodes.slice(-5).map(n=>n.name),['Body','Screen','Screen mask','Artwork','Dynamic Island'])
  assert.equal(nodes.at(-3).mask,true)
  assert.equal(message.blobs.length,mobile?4:3)
  const [phone,chassis,display,mask,art,cameraNode]=nodes.slice(-6)
  if(mobile)assert.deepEqual(nodes[2].size,{x:w,y:h})
  assert.ok(phone.size.x<w&&phone.size.y<h)
  assert.deepEqual(phone.size,chassis.size)
  assert.deepEqual(display.size,mask.size)
  assert.deepEqual(display.size,art.size)
  assert.ok(cameraNode.size.x<display.size.x*.4&&cameraNode.size.y<display.size.y*.1)
  let chassisOrigin
  const sizes=[]
  const near=(a,b)=>assert.ok(Math.abs(a-b)<2.01,`${a} vs ${b}`)
  for(const [node,rgba] of [[chassis,body.data],[display,screen],[cameraNode,island.data]]){
   let x0=w,y0=h,x1=0,y1=0
   for(let i=3;i<rgba.length;i+=4)if(rgba[i]){
    const x=(i>>2)%w,y=Math.floor((i>>2)/w)
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=y
   }
   chassisOrigin??=[x0,y0]
   near(node.size.x,x1-x0+1);near(node.size.y,y1-y0+1)
   near(node.transform.m02,x0-chassisOrigin[0]);near(node.transform.m12,y0-chassisOrigin[1])
   const paint=(node===display?art:node).fillPaints[0]
   const bytes=Buffer.from(message.blobs[paint.image.dataBlob].bytes)
   const pw=bytes.readUInt32BE(16),ph=bytes.readUInt32BE(20)
   sizes.push([pw,ph])
   assert.ok(Math.max(pw,ph)>=4094&&Math.max(pw,ph)<=4096,'render at Figma resolution')
   assert.ok(Math.abs(pw/ph-node.size.x/node.size.y)<.001,'keep the native aspect ratio')
   if(node===cameraNode&&!mobile){
    const {data}=PNG.sync.read(bytes)
    const edge=y=>{
     let x=0
     while(x<pw&&data[(y*pw+x)*4+3]<128)x++
     return x
    }
    const mid=ph>>1
    // The old straight chord changed slope abruptly about 120px from center.
    for(let y=mid-300;y<=mid+300;y+=4)
     assert.ok(Math.abs(edge(y-24)+edge(y+24)-2*edge(y))<=3,'smooth island curvature')
   }
   if(node===display){
    const {data}=PNG.sync.read(bytes)
    for(let i=3;i<data.length;i+=4)if(data[i]===255&&data[i-3]<50)assert.fail('hole or seam in OLED')
    for(let y=Math.floor(ph*.1);y<ph*.9;y++)assert.equal(data[(y*pw+(pw>>1))*4+3],255,'no tile seam')
   }
  }
  console.log('Figma PNG dimensions',sizes)
  assert.deepEqual(nodes.at(-2).parentIndex.guid,nodes.at(-4).guid)
  console.log('✓',phone.name,await page.getAttribute('#hero','data-engine'),'clean rim, corner pin, tight Figma bounds and mask')
  await page.close()
 }
})
