import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

export async function run(test){
 const server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 let browser
 try{
  const [data]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
  const url=String(data).trim()
  browser=await (process.env.BROWSER==='webkit'?webkit:chromium).launch()
  const errors=[]
  const newPage=async options=>{
   const p=await browser.newPage(options)
   p.setDefaultTimeout(20000)
   p.on('pageerror',err=>errors.push(err.message))
   p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
   p.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(url))errors.push(req.url())})
   return p
  }
  await test({newPage},url)
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  server.kill()
 }
}

// Drive the logarithmic range using the visible zoom factor.
export const zoomValue=scale=>String(Math.round(Math.log2(scale)*200))
