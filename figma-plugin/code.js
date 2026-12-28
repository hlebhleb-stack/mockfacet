figma.showUI(__html__,{width:1020,height:740})
const send=m=>figma.ui.postMessage(m)
let busy=false
function source(){
 const s=figma.currentPage.selection
 return s.length===1 && s[0].visible && s[0].width>0 && s[0].height>0 ? s[0] : null
}
function refresh(){
 const n=source()
 send({type:'selection',name:n?n.name:null})
}
figma.on('selectionchange',refresh)
function insert({name,layers}){
 if(!Array.isArray(layers)||!layers.length||layers.length>4)throw Error('Missing output')
 for(const l of layers){
  if(![l.x,l.y,l.width,l.height].every(Number.isFinite)||l.width<=0||l.height<=0||l.width>8192||l.height>8192)throw Error('Invalid dimensions')
 }
 const bg=layers.find(l=>l.name==='Background')
 const stack=layers.filter(l=>l!==bg)
 const x=Math.min(...stack.map(l=>l.x)),y=Math.min(...stack.map(l=>l.y))
 const w=Math.max(...stack.map(l=>l.x+l.width))-x,h=Math.max(...stack.map(l=>l.y+l.height))-y
 const src=source(),box=src&&src.absoluteBoundingBox
 const scale=1/3
 const frame=figma.createFrame()
 function setup(node,title,width,height,left,top){
  node.name=title;node.resize(width*scale,height*scale)
  node.x=left*scale;node.y=top*scale
  node.fills=[]
 }
 function add(parent,l,title,left,top){
  const image=figma.createImage(l.bytes)
  const r=figma.createRectangle()
  parent.appendChild(r)
  setup(r,title,l.width,l.height,left,top)
  r.fills=[{type:'IMAGE',imageHash:image.hash,scaleMode:'FILL'}]
  return r
 }
 try{
  setup(frame,name,bg?bg.width:w,bg?bg.height:h,0,0)
  frame.x=box?box.x+box.width+64:figma.viewport.center.x-frame.width/2
  frame.y=box?box.y:figma.viewport.center.y-frame.height/2
  let phone=frame
  if(bg){
   add(frame,bg,bg.name,0,0)
   phone=figma.createFrame();frame.appendChild(phone)
   setup(phone,'Device',w,h,x,y)
  }
  for(const l of stack){
   if(l.name==='Screen'){
    const screen=figma.createFrame()
    phone.appendChild(screen)
    setup(screen,l.name,l.width,l.height,l.x-x,l.y-y)
    const mask=add(screen,l,'Screen mask',0,0)
    mask.isMask=true;mask.maskType='ALPHA'
    add(screen,l,'Artwork',0,0)
   }else add(phone,l,l.name,l.x-x,l.y-y)
  }
  figma.currentPage.selection=[frame]
  figma.viewport.scrollAndZoomIntoView([frame])
 }catch(e){frame.remove();throw e}
}
figma.ui.onmessage=async m=>{
 if(m.type==='ready')return refresh()
 if(m.type==='resize')return figma.ui.resize(Math.max(460,Math.min(1800,m.width)),Math.max(500,Math.min(1200,m.height)))
 if(busy)return
 busy=true
 try{
  if(m.type==='use'){
   const n=source()
   if(!n)throw Error('Select one frame or image')
   const bytes=await n.exportAsync({format:'PNG',constraint:{type:n.height>=n.width?'HEIGHT':'WIDTH',value:4096},useAbsoluteBounds:true})
   if(n!==source()&&source()?.id!==n.id)throw Error('Selection changed. Try again.')
   send({type:'image',bytes})
  }else if(m.type==='insert'){
   insert(m);send({type:'inserted'})
  }
 }catch(e){send({type:'error',message:String(e.message||e)})}
 finally{busy=false}
}
