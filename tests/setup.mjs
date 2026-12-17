import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer,request} from 'node:http'

export async function run(test,storage){
 const server=spawn(process.execPath,['serve.mjs'],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 let browser,proxy
 try{
  const [data]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
  let url=String(data).trim()
  if(storage){
   // Intercepting multipart POSTs in Playwright can omit the file bytes.
   const origin=url
   proxy=createServer((req,res)=>{
    if(req.url.startsWith('/storage/v1/'))return storage(req,res)
    req.pipe(request(origin+req.url.slice(1),reply=>{
     res.writeHead(reply.statusCode,reply.headers)
     reply.pipe(res)
    }))
   }).listen(0,'127.0.0.1')
   await once(proxy,'listening')
   url='http://127.0.0.1:'+proxy.address().port+'/'
  }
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
  proxy?.close()
  server.kill()
 }
}

// Drive the logarithmic range using the visible zoom factor.
export const zoomValue=scale=>String(Math.round(Math.log2(scale)*200))
