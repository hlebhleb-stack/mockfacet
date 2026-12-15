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
  if(!tex||lastPos!==settings.pos){
   tex=texture(input,settings.pos)
   lastPos=settings.pos
  }
  const canvas=await render(library.get(id),width,tex,settings,ratio)
  if(output){
   self.postMessage({result:{png:await canvas.convertToBlob({type:'image/png'}),width:canvas.width,height:canvas.height}})
  }else{
   const result=canvas.transferToImageBitmap()
   self.postMessage({result},[result])
  }
 }catch(err){self.postMessage({error:err.message})}
}
