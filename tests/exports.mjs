import {run} from './setup.mjs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {readFile} from 'node:fs/promises'

// Validate downloaded pixels, including transparent padding and the intended open bottom on detail crops.
await run(async (browser,url)=>{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const formats=[[3840,2160],[1920,1080],[1080,1350],[1080,1080]]
 for(const device of [false,true]){
  await page.goto(url+(device?'#front':'#backlight'))
  await page.waitForSelector('main:visible')
  const rotations=[[0,0],[32,-41],[-28,55],[-20,-65],[180,0],[69,18],[0,0,90]]
  const sizes=new Set()
  let backSize
  for(const target of device?rotations:[33,34,36,37,38,39]){
   if(device){
    await page.click('[aria-label="Reset rotation"]')
    const [yaw,pitch,roll]=target
    const box=await page.locator('.stage').boundingBox()
    const scale=Math.max(240,Math.min(box.width,box.height))/210
    const x=box.x+box.width/2-yaw*scale/2,y=box.y+box.height/2-pitch*scale/2
    if(roll){
     const r=scale*75
     await page.mouse.move(x,y-r);await page.mouse.down()
     await page.mouse.move(x+r*.16,y-r*.98)
     await page.mouse.move(x+r,y);await page.mouse.up()
    }else{
     await page.mouse.move(x,y);await page.mouse.down()
     await page.mouse.move(x+yaw*scale,y+pitch*scale,{steps:3});await page.mouse.up()
    }
   }else if(target===39||target===37)await page.click('header .lighting')
   else await page.click('#thumb'+target)
   await page.waitForSelector('#hero[data-frame="'+(device?42:target)+'"][aria-busy=false]')
   const cases=device?[[0,'Silver'],[1,'Silver']]:[[0],[1],[2],[3]]
   if(device&&target[0]===180)cases.push([0,'Black'],[0,'Glacier'],[0,'Burgundy'])
   for(const [i,finish] of cases){
    if(device)await page.getByRole('radio',{name:finish}).check()
    await page.click('#format')
    await page.locator('.sizes button').nth(i).click()
    await page.waitForSelector('#save:enabled')
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
    const name=download.suggestedFilename()
    const {width:w,height:h,data}=PNG.sync.read(await readFile(await download.path()))
    assert.ok(name.endsWith(w+'x'+h+'.png'),name)
    let clear=0,solid=0,side=0,bottom=0
    for(let j=3;j<data.length;j+=4){
     const alpha=data[j]
     if(!alpha)clear++
     if(alpha===255)solid++
     const pixel=(j-3)/4
     if(alpha&&device){
      if(pixel<w||pixel%w===0||pixel%w===w-1)side++
      if(pixel>=w*(h-1))bottom++
     }
    }
    assert.ok(solid>w*h*.1,name)
    if(device){
     assert.ok(name.startsWith('iPhone-3D-'+finish+'-'),name)
     if(target[0]===180&&!i){
      backSize??=[w,h]
      assert.deepEqual([w,h],backSize,'a finish change must preserve the back view')
      // Check the back panel, unlit flash and LiDAR on the downloaded PNG.
      const sample=(x,y)=>{
       const rgb=[0,0,0]
       for(let row=y-7;row<=y+7;row++)for(let col=x-7;col<=x+7;col++){
        const k=4*(row*w+col)
        assert.equal(data[k+3],255)
        for(let ch=0;ch<3;ch++)rgb[ch]+=data[k+ch]/225
       }
       return rgb
      }
      const [r,g,b]=sample(403,1251)
      const valid={Silver:r>140&&Math.abs(r-b)<16,Black:Math.max(r,g,b)<65,
       Glacier:b>r+18&&b>g&&g>r,Burgundy:r>g+11&&r>b+8}
      assert.ok(valid[finish],name+' '+[r,g,b])
      assert.ok(Math.min(...sample(1030,286))>125,'diffuser hidden')
      assert.ok(Math.max(...sample(1030,622))<40,'LiDAR too light')
     }
     if(target[2])assert.ok(w>h*1.8,'quarter turn must export landscape')
     else if(target[0]===0&&target[1]===0){
      // Front export: sample the black mask and the camera surround, excluding the lens.
      const level=x=>{
       const at=4*(186*w+Math.round(w/2+x))
       assert.equal(data[at+3],255)
       return Math.max(...data.subarray(at,at+3))
      }
      assert.ok(level(0)<24&&Math.abs(level(0)-level(62))<12,'front glass must stay dark and continuous')
     }
     // Front and back can legitimately have the same silhouette.
     if(!i&&target[0]!==180)sizes.add(w+'x'+h)
     assert.ok(clear>w*h*.02,name)
     assert.equal(side,0,name)
     assert.equal(bottom>0,i===1,name)
     assert.equal(name.includes('-Detail-'),i===1,name)
    }else{
     assert.deepEqual([w,h],formats[i],name)
     assert.equal(solid,w*h,name)
    }
    console.log('✓',name)
    await download.delete()
   }
  }
  if(device)assert.equal(sizes.size,rotations.filter(([yaw])=>yaw!==180).length)
 }
})
