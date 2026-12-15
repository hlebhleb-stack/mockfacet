import {PNG} from 'pngjs'

// MockFacet's two hexagons in the 64-unit logo viewBox, both wound clockwise.
const outside=[[10,19],[39,7],[54,17],[54,45],[25,57],[10,47]]
const inside=[[19,25],[38,17],[45,22],[45,39],[26,47],[19,42]]

// Signed distance from the closest facet. Round each junction slightly so the
// normal and reflected highlight turn continuously around the corner.
function contour(points){
 const planes=points.map(([x,y],i)=>{
  const [u,v]=points[(i+1)%points.length]
  const length=Math.hypot(u-x,v-y)
  return [x,y,(y-v)/length,(u-x)/length]
 })
 return (x,y)=>{
  let d=Infinity
  for(const [u,v,nx,ny] of planes){
   const edge=(x-u)*nx+(y-v)*ny
   d=Math.min(d,edge)-Math.max(0,3-Math.abs(d-edge))**2/12
  }
  return d
 }
}
const outer=contour(outside),hole=contour(inside)
const distance=(x,y)=>Math.min(outer(x,y),-hole(x,y))
const clamp=x=>Math.max(0,Math.min(1,x))
const band=(x,width)=>Math.exp(-((x/width)**2))

// Quartic bezel and glass index adapted from Glisse (Kelvin Zhang, MIT).
// Encode inward displacement in the R/G channels, once at build time.
function bend(t){
 const s=1-Math.max(.004,clamp(t))
 const height=(1-s**4)**.25
 const angle=Math.atan((s/height)**3)
 return Math.tan(angle-Math.asin(Math.sin(angle)/1.5))*(.6+height)
}
export function glassMark(){
 const size=192
 const raster=()=>new PNG({width:size,height:size})
 const map=raster(),rim=raster(),mask=raster()
 const max=bend(0)
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
  const i=4*(row*size+col)
  const x=(col+.5)*64/size,y=(row+.5)*64/size
  const d=distance(x,y)
  const dx=distance(x+.1,y)-distance(x-.1,y)
  const dy=distance(x,y+.1)-distance(x,y-.1)
  const len=Math.hypot(dx,dy)||1
  const nx=dx/len,ny=dy/len
  const pull=d<-.5?0:bend(d/6)/max
  map.data.set([Math.round(128+127*nx*pull),Math.round(128+127*ny*pull),0,255],i)
  if(d<-.17)continue
  mask.data[i+3]=Math.round(255*clamp(d*3+.5))
  // Alternating bright and dark caustics keep the clear rim visible on
  // both white and black cards without a tile behind the symbol.
  const key=Math.abs(.55*nx+.835*ny)
  const glint=band(x-41,7)*band(y-10,11)+band(x-20,7)*band(y-52,9)
  const light=clamp((.41+.58*key)*band(d-1.16,.60)+.16*band(d-2.85,.56)+.6*glint+.045)
  const shade=clamp(.94*band(d,.69)+.5*band(d-2.03,.59)+.12)
  const alpha=light+shade*(1-light)
  const tone=Math.round(245*light/alpha)
  rim.data.set([tone,Math.min(255,tone+3),Math.min(255,tone+9),Math.round(255*alpha)],i)
 }
 const url=image=>'data:image/png;base64,'+PNG.sync.write(image).toString('base64')
 return {map:url(map),rim:url(rim),mask:url(mask)}
}
