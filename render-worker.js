import {render,texture} from './studio'
const library=new Map()
let input,tex,lastPos
self.onmessage=async({data})=>{
 const {id,scene,source,settings,width,ratio,output}=data
 try{
  if(scene)library.set(id,scene)
  if(source){
   input?.close()
   input=source
   tex=null
  }
  let sc=library.get(id)
  let canvas
  if(!sc.photo){
   canvas=await handset.renderHandset(input,width,settings,false)
   if(!canvas){
    if(settings.layer)sc={...sc,mesh:await handset.softwareMesh(sc.device,settings.layer)}
    else sc.mesh??=await handset.softwareMesh(sc.device)
   }
  }
  const gpu=!!canvas
  if(!gpu&&(!tex||lastPos!==settings.pos)){
   tex=texture(input,settings.pos)
   lastPos=settings.pos
  }
  canvas??=await render(sc,width,tex,settings,ratio)
  if(output){
   const layout=settings.layer==='screen'?await handset.screenLayout(settings):undefined
   self.postMessage({result:{png:await canvas.convertToBlob({type:'image/png'}),width:canvas.width,height:canvas.height,layout}})
  }else{
   const result=canvas.transferToImageBitmap()
   self.postMessage({result,gpu},[result])
  }
 }catch(err){self.postMessage({error:err.message})}
}
