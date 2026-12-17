import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const port=Number(process.env.PORT||4178)
const assetList=new URL('web-assets.json',import.meta.url)
const types={svg:'image/svg+xml',glb:'model/gltf-binary',hdr:'application/octet-stream',png:'image/png',jpg:'image/jpeg',webp:'image/webp'}
const server=createServer(async(req,res)=>{
 const fail=code=>{res.writeHead(code);res.end()}
 if(!['GET','HEAD'].includes(req.method))return fail(405)
 const boundPort=server.address().port
 if(!['127.0.0.1:'+boundPort,'localhost:'+boundPort].includes(req.headers.host))return fail(403)
 try{
  const path=req.url.slice(1)
  if(path){
   if(!['assets/iphone.glb','assets/iphone17.glb','model/studio.hdr','favicon.svg'].includes(path)&&!/^assets\/(?:(?:photo|device|preview)[0-9]+|preview42-(?:Black|Glacier|Burgundy)|preview52-(?:Sage|MistBlue|Black|White))\.(?:jpg|png|webp)$/.test(path))return fail(404)
   const allowed=JSON.parse(await readFile(assetList,'utf8'))
   if(!allowed.includes(path))return fail(404)
  }
  const data=await readFile(new URL(path||'web.html',import.meta.url))
  const headers={'Content-Type':path?types[path.split('.').pop()]:'text/html; charset=utf-8',
   'Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY','Cache-Control':path?'private, no-cache':'no-store'}
  if(path){
   headers.ETag='"'+createHash('sha256').update(data).digest('hex')+'"'
   if(req.headers['if-none-match']===headers.ETag){res.writeHead(304,headers);res.end();return}
  }
  res.writeHead(200,{...headers,'Content-Length':data.length})
  res.end(req.method==='HEAD'?undefined:data)
 }catch{fail(500)}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
