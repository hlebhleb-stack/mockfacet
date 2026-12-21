import {encodeFigmaData,composeClipboardHtml} from '@figit/fig-kiwi'
import {zipSync,strToU8} from 'fflate'
import {paintBackdrop} from './backdrop'
import {requestFrame} from './renderer'

const png=canvas=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed'))))
const bytes=async blob=>new Uint8Array(await blob.arrayBuffer())

// Include every antialiased pixel and keep its location in the original view.
function bounds({data,width,height}){
 let x=width,y=height,right=-1,bottom=-1
 for(let row=0,i=3;row<height;row++){
  for(let col=0;col<width;col++,i+=4)if(data[i]){
   x=Math.min(x,col);right=Math.max(right,col)
   y=Math.min(y,row);bottom=row
  }
 }
 if(right>=0)return {x,y,width:right-x+1,height:bottom-y+1}
}

// Three independent render passes, sharing one frozen input and camera.
async function renderLayers({sc,source,options,background,time},trim=false){
 const render=layer=>requestFrame('export',sc,source,0,{...options,layer})
 const screen=await render('screen')
 const {width,height,layout:{corners}}=screen
 const [a,b,c]=corners
 if((b[0]-a[0])*(c[1]-a[1])<=(b[1]-a[1])*(c[0]-a[0]))throw Error('hidden')
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const full={x:0,y:0,width,height}
 const layers=[]
 async function add(name,blob){
  let box=full
  if(trim||name==='Screen'){
   const image=await createImageBitmap(blob)
   canvas.width=width;canvas.height=height
   ctx.drawImage(image,0,0)
   image.close()
   const pixels=ctx.getImageData(0,0,width,height)
   const area=bounds(pixels)
   if(!area&&name==='Screen')throw Error('hidden')
   if(trim){
    if(!area)return
    box=area
    canvas.width=box.width;canvas.height=box.height
    ctx.putImageData(pixels,-box.x,-box.y)
    blob=await png(canvas)
   }
  }
  layers.push({name,bytes:await bytes(blob),...box})
 }
 try{
  await add('Screen',screen.png)
  await add('Body',(await render('body')).png)
  layers.reverse()
  await add('Dynamic Island',(await render('island')).png)
  if(background!=='transparent'){
   canvas.width=width;canvas.height=height
   paintBackdrop(ctx,time,background)
   layers.unshift({name:'Background',bytes:await bytes(await png(canvas)),...full})
  }
  return {name:sc.device+' '+options.finish,width,height,corners,layers}
 }finally{
  canvas.width=canvas.height=0
 }
}

function downloadZip({name,width,height,corners,layers}){
 const files={}
 for(const {name,bytes} of layers)files[name+'.png']=bytes
 const labels=['Upper Left','Upper Right','Lower Left','Lower Right']
 const pins=corners.map(([x,y],i)=>labels[i]+': '+x.toFixed(2)+', '+y.toFixed(2))
 files['After Effects.txt']=strToU8([
  name+' / '+width+' x '+height+' px','',
  'Keep every PNG centered at 100%. Bottom to top:',
  ...layers.map(layer=>layer.name+'.png'),'',
  'To animate the display, use Screen.png as the alpha track matte for your precomp.',
  'Apply Corner Pin to the full-frame precomp before masking. Coordinates in pixels:',
  ...pins,'','This is a still frame. The original video is not included.'
 ].join('\n'))
 const blob=new Blob([zipSync(files,{level:0})],{type:'application/zip'})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob)
 link.download=name.replaceAll(' ','-')+'-Layers.zip'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

async function figmaHtml({name,width,height,layers}){
 const transform={m00:1,m01:0,m02:0,m10:0,m11:1,m12:0}
 const position=(x,y)=>({...transform,m02:x,m12:y})
 const phone=layers.filter(layer=>layer.name!=='Background')
 const left=Math.min(...phone.map(l=>l.x)),top=Math.min(...phone.map(l=>l.y))
 const size={x:Math.max(...phone.map(l=>l.x+l.width))-left,y:Math.max(...phone.map(l=>l.y+l.height))-top}
 const nodes=[],blobs=[]
 function node(type,name,parent,props={}){
  const guid={sessionID:0,localID:nodes.length}
  const parentIndex=parent&&{guid:parent,position:String.fromCharCode(33+guid.localID)}
  nodes.push({guid,...(parent?{parentIndex}:{}),type,name,phase:'CREATED',visible:true,opacity:1,
   blendMode:'PASS_THROUGH',transform,...props})
  return guid
 }
 const root=node('DOCUMENT','MockFacet')
 const page=node('CANVAS','MockFacet',root)
 const scene=layers.length===phone.length?null:node('FRAME','MockFacet',page,{size:{x:width,y:height},frameMaskDisabled:false})
 let frame
 for(const layer of layers){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-1',layer.bytes))
  const image={hash,dataBlob:blobs.length}
  blobs.push({bytes:layer.bytes})
  const fillPaints=[{type:'IMAGE',image,imageScaleMode:'FIT',transform,visible:true,opacity:1,blendMode:'NORMAL'}]
  if(layer.name==='Background'){
   node('ROUNDED_RECTANGLE',layer.name,scene,{size:{x:width,y:height},fillPaints})
   continue
  }
  frame??=node('FRAME',name,scene??page,{size,frameMaskDisabled:false,transform:scene?position(left,top):transform})
  const box={size:{x:layer.width,y:layer.height},transform:position(layer.x-left,layer.y-top)}
  if(layer.name==='Screen'){
   const screen=node('FRAME','Screen',frame,{...box,frameMaskDisabled:false})
   const {size}=box
   node('ROUNDED_RECTANGLE','Screen mask',screen,{size,fillPaints,mask:true,maskType:'ALPHA'})
   node('ROUNDED_RECTANGLE','Artwork',screen,{size,fillPaints})
  }else node('ROUNDED_RECTANGLE',layer.name,frame,{...box,fillPaints})
 }
 const pasteID=crypto.getRandomValues(new Uint32Array(1))[0]>>>1
 const fileKey='MockFacet'
 const {base64}=encodeFigmaData({type:'NODE_CHANGES',sessionID:0,ackID:0,nodeChanges:nodes,blobs,
  pasteFileKey:fileKey,pasteID,pasteEditorType:'DESIGN',isCut:false})
 return new Blob([composeClipboardHtml(base64,{fileKey,pasteID,dataType:'scene'})],{type:'text/html'})
}

export async function exportLayers(target,params){
 if(target==='zip'){
  downloadZip(await renderLayers(params))
  return 'Layers downloaded'
 }
 if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('clipboard')
 // WebKit requires write() inside the original click, before the first await.
 const html=renderLayers(params,true).then(figmaHtml)
 const item=new ClipboardItem({'text/html':html})
 const write=navigator.clipboard.write([item])
 const [rendered,written]=await Promise.allSettled([html,write])
 if(rendered.status==='rejected')throw rendered.reason
 if(written.status==='rejected')throw Error('clipboard')
 return 'Copied · Paste in Figma'
}
