// The uncropped camera is a square fitted inside the stage. Project directly
// into the selected window so even 16× never allocates a 46080px canvas.
export function viewport(size,view){
 if(!view)return {width:size,height:size,full:size,left:0,top:0}
 const {scale,x,y,aspect}=view
 const even=n=>Math.max(2,Math.round(n/2)*2)
 const width=even(size*Math.min(1,aspect)),height=even(size/Math.max(1,aspect))
 const side=Math.min(width,height),full=scale*side
 return {width,height,full,left:(full-width)/2-x*side,top:(full-height)/2-y*side}
}
