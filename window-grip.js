// Both window exposures use the same 1672px plate. Describe each contact by
// its horizontal position along the scanline, with a continuous tangent.
const native=1672/850
function profile(points){
 return y=>{
  let i=0
  while(i<points.length-2&&points[i+1][0]<y)i++
  const [a,x]=points[i],[b,z]=points[i+1]
  const [prev,u]=points[i-1]??points[i], [next,v]=points[i+2]??points[i+1]
  const t=Math.max(0,Math.min(1,(y-a)/(b-a)))
  return x+(z-x)*t*t*(3-2*t)+t*(1-t)*(b-a)*((1-t)*(z-u)/(b-prev)-t*(v-x)/(next-a))
 }
}
// Thumb and thenar pad wrap over the side rail. Keep the button partially
// visible and round the contact back under the bottom of the phone.
const palm=profile([
 [315,1385],[321,1367],[325,1355],[332,1347],[342,1340],[360,1332],[384,1323],
 [404,1318],[422,1316],[437,1317],[449,1319],[462,1316],
 [490,1307],[513,1299],[536,1289],[553,1281],[569,1272],
 [590,1261],[615,1251],[657,1237],[690,1226],[711,1218],
 [727,1209],[741,1200],[754,1190],[775,1179]
])
// How far the curled pads project over the near lip, in plate pixels.
// The index stays behind the rail. The pinky releases before the corner.
const wrap=profile([
 [392,-6],[407,-3],[421,1.5],[440,3.8],[454,2.4],[466,-1],[489,-5],
 [502,.7],[514,4.4],[530,6],[541,5],[555,.2],[577,-4],[590,1.7],
 [605,4.3],[618,3.8],[632,-1.7],[643,-6]
])
const corner=profile([[620,942.7],[636,938.8],[645,938],[660,939.6],[675,946.2],[685,955],[695,970],[705,998]])
const leftRail=y=>y<620?1149.4-y/3:corner(y)
function smooth(x){
 const t=Math.min(1,Math.max(0,x))
 return t*t*(3-2*t)
}
const plates=new WeakMap()
export function windowPlate(photo,makeCanvas){
 if(plates.has(photo))return plates.get(photo)
 const plate=makeCanvas(photo.width,photo.height),g=plate.getContext('2d')
 g.drawImage(photo,0,0)
 const image=g.getImageData(0,0,photo.width,photo.height),d=image.data
 // Extend clean skin under the feathered mask, leaving texture away from
 // the seam in its original position. Sample toward the untouched side.
 function extend(row,edge,dir,shift,radius){
  for(let offset=-Math.ceil(radius);offset<radius;offset++){
   const column=Math.round(edge)+dir*offset
   const i=(row*photo.width+column)*4
   const delta=shift*smooth(1-Math.abs(column-edge)/radius)
   const j=i+4*dir*Math.floor(delta),fraction=delta%1
   for(let c=0;c<3;c++)d[i+c]=d[j+c]+fraction*(d[j+4*dir+c]-d[j+c])
  }
 }
 for(let y=266;y<706;y++){
  const v=y+.5
  const edge=leftRail(v)+Math.max(0,wrap(v))
  extend(y,edge,-1,6*smooth((v-266)/17)*smooth((706-v)/21),26)
 }
 for(let y=322;y<786;y++){
  const v=y+.5
  const bridge=smooth((v-425)/30)*smooth((617-v)/42)
  extend(y,palm(v),1,(4+bridge*11)*smooth((v-322)/14)*smooth((786-v)/45),40)
 }
 g.putImageData(image,0,0)
 plates.set(photo,plate)
 return plate
}

// Soften the occlusion and let the skin shade the adjacent metal. Work in
// photo coordinates, including the fractional offset of the rounded tile.
export function windowGrip(d,n,k,x0,y0,night){
 const scale=k/native,soft=Math.hypot(.85,.55/scale)
 for(let row=0;row<n;row++){
  const y=(row+.5+y0)/scale
  if(y<310||y>763)continue
  function contact(edge,dir,amount,slope,feather=soft){
   const normal=dir/Math.hypot(1,slope)
   const center=edge*scale-x0
   const reach=40*scale
   const lo=Math.max(0,Math.floor(center-reach))
   const hi=Math.min(n,Math.ceil(center+reach))
   for(let col=lo;col<hi;col++){
    const i=4*(row*n+col)
    if(!d[i+3])continue
    const dist=(col+.5-center)*normal/scale
    d[i+3]*=smooth(.5+.5*dist/feather)
    const shade=1-amount*smooth(1-dist/7)
    for(let c=i;c<i+3;c++)d[c]*=shade
   }
  }
  const heel=smooth((y-725)/25)
  contact(palm(y),-1,(night?.63:.45)+.25*heel,palm(y+.5)-palm(y-.5),soft+1.6*heel)
  if(y>390&&y<687){
   const pad=Math.max(-2.5,wrap(y))
   const amount=.65*smooth((y-390)/20)*smooth((687-y)/28)
   contact(leftRail(y)+pad,1,amount,wrap(y+.5)-wrap(y-.5)-1/3)
  }
 }
}
