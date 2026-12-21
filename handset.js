import {standard,finishes} from './devices.mjs'
import {viewport} from './viewport.mjs'
import {project} from './orbit'
import {RectAreaLightUniformsLib} from "three/examples/jsm/lights/RectAreaLightUniformsLib.js"
import {Scene,RectAreaLight,DataTexture,RGBAFormat,PerspectiveCamera,WebGLRenderer,SRGBColorSpace,CanvasTexture,NeutralToneMapping,
 Float32BufferAttribute,EquirectangularReflectionMapping,Vector3,Group,HalfFloatType,DataUtils,Mesh,MeshBasicMaterial,PlaneGeometry,Euler,Quaternion,CatmullRomCurve3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js'
import {texture} from './studio'
import {backs,standardMaterials,studioMaterial,opticalWells,lightFrame,studioTurn,receiverMaterial} from './materials'
import {lightTurn} from './lighting.mjs'

// These coplanar faces need the same drawing order in both renderers.
const glassLayers={KSynYqG:1,xTzzeAL:2,vHOOXzH:3,iqSsZrz:1,ZjKSojS:2,EIyjztd:3}
const threaded=typeof document==='undefined'
const makeCanvas=(width,height)=>threaded?new OffscreenCanvas(width,height):Object.assign(document.createElement('canvas'),{width,height})
async function bytes(url){
 if(url.startsWith('data:'))return Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0)).buffer
 const response=await fetch(url)
 if(!response.ok)throw Error('Missing 3D asset')
 return response.arrayBuffer()
}
const models=new Map()
// GLTFLoader does not apply KHR_materials_variants automatically. Resolve
// each material once, with the same UV/normal handling as the default.
async function loadFinishes(model){
 const {parser,scene}=model,ext='KHR_materials_variants'
 const names=parser.json.extensions[ext].variants.map(v=>v.name)
 const changed=new Map(),pending=[]
 scene.traverse(o=>{
  if(!o.isMesh)return
  const {meshes,primitives}=parser.associations.get(o)
  const mappings=parser.json.meshes[meshes].primitives[primitives].extensions?.[ext]?.mappings
  const original=o.material
  studioMaterial(original)
  if(!mappings)return
  const options=Object.fromEntries(names.map(name=>[name,original]))
  changed.set(o,options)
  for(const {material,variants} of mappings){
   pending.push(parser.getDependency('material',material).then(mat=>{
    o.material=mat
    parser.assignFinalMaterial(o)
    studioMaterial(o.material)
    for(const id of variants)options[names[id]]=o.material
    o.material=original
   }))
  }
 })
 await Promise.all(pending)
 return {...model,changed,names}
}
function modelData(device){
 const base=device===standard
 if(!models.has(device)){
  const loading=bytes(handsetSources[base?2:0])
   .then(data=>new GLTFLoader().parseAsync(data,''))
   .then(model=>{
    const rim=model.scene.getObjectByName(base?'NfvLuAJJotPTdeu':'oXwhgMrETYHoWMi')
    if(rim)roundIsland(rim.geometry)
    return model
   })
   .then(model=>base?standardMaterials(model,finishes[standard]):loadFinishes(model))
   .then(model=>{
    if(!base){
     // Recess the grille behind both the glass and the frame. Bake its
     // position into the vertices for the software renderer and body layer.
     const grille=new PlaneGeometry(.0283,.00047,96).translate(0,.073605,-.00038)
     // Tuck both ends under the curved lip, including at a grazing angle.
     const p=grille.attributes.position
     for(let i=0;i<p.count;i++){
      const end=Math.max(0,(Math.abs(p.getX(i))-.01325)/.0009)
      if(p.getY(i)>.0736)p.setY(i,p.getY(i)-.00019*end*end)
     }
     model.scene.add(new Mesh(grille,receiverMaterial()))
    }
    return model
   })
   .catch(error=>{models.delete(device);throw error})
  models.set(device,loading)
 }
 return models.get(device)
}
// Shared triangle edges cancel. Outer loops run counterclockwise, holes clockwise.
function* boundaries({attributes:{position:p},index}){
 const indices=index.array,edges=new Set()
 for(let i=0;i<indices.length;i++){
  const a=indices[i],b=indices[i%3===2?i-2:i+1]
  if(!edges.delete(b*p.count+a))edges.add(a*p.count+b)
 }
 const next=new Map(Array.from(edges,key=>[Math.floor(key/p.count),key%p.count]))
 while(next.size){
  const first=next.keys().next().value,loop=[]
  let i=first,area=0
  do{
   const j=next.get(i)
   if(j===undefined)throw Error('Open mesh boundary')
   area+=p.getX(i)*p.getY(j)-p.getX(j)*p.getY(i)
   loop.push(i)
   next.delete(i)
   i=j
  }while(i!==first)
  yield {loop,area}
 }
}
// The GLBs approximate each rounded end with about 20 straight edges.
// Subdivide the perimeter triangles in model space before either renderer
// projects them. Keep the inner cutouts, lens and original shading intact.
function roundIsland(geometry){
 const {position}=geometry.attributes
 const {loop}=Array.from(boundaries(geometry)).find(({area})=>area>0)
 const curve=new CatmullRomCurve3(loop.map(i=>new Vector3().fromBufferAttribute(position,i)),true)
 const outer=new Map(loop.map((v,i)=>[v,i]))
 const src=geometry.index.array,indices=[],samples=[],steps=16
 for(let i=0;i<src.length;i+=3){
  let k=0
  for(;k<3;k++){
   const a=src[i+k],b=src[i+(k+1)%3],c=src[i+(k+2)%3],s=outer.get(a)
   if(s===undefined||loop[(s+1)%loop.length]!==b)continue
   // Preserve the straight top and bottom rails between the rounded ends.
   if(Math.abs(position.getY(a)-position.getY(b))<1e-7)continue
   let prev=a
   for(let j=1;j<steps;j++){
    const t=j/steps,next=position.count+samples.length
    samples.push({a,b,t,point:curve.getPoint((s+t)/loop.length)})
    indices.push(prev,next,c)
    prev=next
   }
   indices.push(prev,b,c)
   break
  }
  if(k===3)indices.push(src[i],src[i+1],src[i+2])
 }
 for(const [name,attr] of Object.entries(geometry.attributes)){
  const values=[],n=attr.itemSize
  for(let i=0;i<attr.count;i++)for(let j=0;j<n;j++)values.push(attr.getComponent(i,j))
  for(const {a,b,t,point} of samples){
   if(name==='position')values.push(point.x,point.y,point.z)
   else for(let j=0;j<n;j++)values.push(attr.getComponent(a,j)*(1-t)+attr.getComponent(b,j)*t)
  }
  geometry.setAttribute(name,new Float32BufferAttribute(values,n))
 }
 geometry.setIndex(indices)
 geometry.computeBoundingBox()
 geometry.computeBoundingSphere()
}
function displayShape(model){
 if(model.shape)return model.shape
 const geometry=model.scene.getObjectByName('Display').geometry
 const p=geometry.attributes.position,indices=Array.from(geometry.index.array)
 for(const {loop,area} of boundaries(geometry)){
  if(area>=0)continue
  const first=loop[0]
  // Both the OLED and the depth-only opening need a continuous surface.
  for(let k=2;k<loop.length;k++)indices.push(first,loop[k],loop[k-1])
  return model.shape={indices,z:-p.getZ(first)*1000}
 }
 throw Error('Display has no camera cutout')
}
const displaySize=base=>base?[66.48,144.91]:[66.5,144.68]
export async function screenLayout(settings){
 const {z}=displayShape(await modelData(settings.device))
 const base=settings.device===standard
 const [w,h]=displaySize(base).map(n=>n/2)
 const points=[[-w,h],[w,h],[-w,-h],[w,-h]]
 const vertices=points.flatMap(([x,y])=>[x,-y,z,0,0,-1,1])
 const p=project(vertices,settings.rotation,base?3.975:4.375)
 const {full,left,top}=viewport(2880,settings.view)
 const xy=points.map((_,i)=>[full*(.5+p[i*7]/176)-left,full*(.5+p[i*7+1]/176)-top])
 return {corners:xy}
}
// Both GLBs use metres in the same local space. The front camera assembly
// shares materials with the bezel, so identify its meshes by location.
function phonePart(o){
 if(o.name==='Display')return 'screen'
 if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
 const {min,max}=o.geometry.boundingBox
 return min.x>-.011&&max.x<.011&&min.y>.063&&max.y<.071&&max.z>-.002?'island':'body'
}
// Fit the camera to the visible geometry *before* rasterizing. Keep the
// original stage coordinates separately so Figma can place each image fill
// at its own pixel density, even when the phone is tiny on a wide stage.
export async function layerRegion(settings){
 const {device,view,layer,rotation}=settings
 const model=await modelData(device)
 const [yaw,pitch,roll]=rotation.map(v=>v*Math.PI/180)
 const turn=new Quaternion().setFromEuler(new Euler(pitch,yaw,-roll,'ZXY'))
 const pivot=device===standard?.003975:.004375
 const frame=viewport(2880,view),v=new Vector3()
 let x=frame.width,y=frame.height,right=0,bottom=0
 model.scene.traverse(o=>{
  if(!o.isMesh||phonePart(o)!==layer)return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i)
   v.z+=pivot
   v.applyQuaternion(turn)
   const k=frame.full/.176*.47/(.47-v.z)
   const u=frame.full/2-frame.left+v.x*k,t=frame.full/2-frame.top-v.y*k
   x=Math.min(x,u);right=Math.max(right,u)
   y=Math.min(y,t);bottom=Math.max(bottom,t)
  }
 })
 x=Math.max(0,x);y=Math.max(0,y)
 const w=Math.min(frame.width,right)-x,h=Math.min(frame.height,bottom)-y
 if(w<=0||h<=0)return null
 const density=4096/Math.max(w,h)
 return {x,y,density,width:Math.min(4096,Math.ceil(w*density)),height:Math.min(4096,Math.ceil(h*density)),
  full:frame.full*density,left:(frame.left+x)*density,top:(frame.top+y)*density}
}
// Use the exact same GLB on machines without WebGL2. Only the shading is simpler.
export async function softwareMesh(device,layer){
 const model=await modelData(device)
 if(!layer&&model.packed)return model.packed
 const basePhone=device===standard
 const meshes=[]
 let count=0,total=0
 model.scene.traverse(o=>{
  if(!o.isMesh)return
  if(layer&&phonePart(o)!==layer&&!(layer==='body'&&o.name==='Display'))return
  meshes.push(o)
  count+=o.geometry.attributes.position.count
  total+=layer&&o.name==='Display'?displayShape(model).indices.length:o.geometry.index.count
 })
 const vertices=new Float32Array(count*7),indices=new Uint32Array(total)
 const body=meshes.find(o=>o.name.startsWith(basePhone?'qgFOQlZ':'tOqBb'))
 const colors=body?Object.fromEntries(model.names.map(name=>{
  if(basePhone)return [name,[16,8,0].map(shift=>((backs[name]>>shift)&255)/255)]
  const rgb=model.changed.get(body)[name].color.toArray()
  return [name,rgb.map(v=>Math.pow(v,.56))]
 })):{}
 let flash
 if(body){
  const diffuser=meshes.find(o=>o.material.name.startsWith(basePhone?'fYsaJyI':'LcWrUUj')).material.map.image
  const ctx=makeCanvas(diffuser.width,diffuser.height).getContext('2d')
  ctx.drawImage(diffuser,0,0)
  flash=ctx.getImageData(0,0,diffuser.width,diffuser.height)
 }
 let base=0,t=0
 for(const o of meshes){
  const {attributes:{position:p,normal:n},index}=o.geometry
  const key=o.material.name.slice(0,7)
  const finish=basePhone?({
   iqSsZrz:1,EIyjztd:11,ZjKSojS:10,SSCOTRO:2,GSJgRpZ:2,sWPfdEw:3,
   ttTjyns:3,lBQHEyA:3,qctyujh:3,KChxKES:4,NWVRqxS:6,botRksr:4,
   oKEipcl:4,EbFQbFE:7,TeFnKcO:7,XccLaGn:8,jRmiBEo:12,HktMNKN:9,fYsaJyI:9
  })[key]??0:key==='xTzzeAL'?10:key==='vHOOXzH'?11:o.name==='Display'?1:o.name.startsWith('nWyRniY')?7:({
   Grille:14,bjwbzXN:13,vUgmkmb:2,NTEUvFZ:2,vmHtEpz:3,crYYDRb:3,ZKYcumT:4,Dodbyqh:4,
   IxiedJE:6,WElbLmM:6,obqsXOw:8,nUqwlgV:5,EHAmTpu:12,fREYAZa:9,VHayjpc:9,
   LcWrUUj:9,JledLPX:5,rWTUuVc:5,hGSiEIN:3,mEyfsug:3
  })[key]??0
  for(let i=0;i<p.count;i++){
   const j=7*(base+i)
   vertices[j]=p.getX(i)*1000;vertices[j+1]=-p.getY(i)*1000;vertices[j+2]=-p.getZ(i)*1000
   vertices[j+3]=n.getX(i);vertices[j+4]=-n.getY(i);vertices[j+5]=-n.getZ(i);vertices[j+6]=finish
  }
  const triangles=layer&&o.name==='Display'?displayShape(model).indices:index.array
  for(let i=0;i<triangles.length;i++)indices[t++]=base+triangles[i]
  base+=p.count
 }
 const packed={vertices,indices,colors,flash,basePhone}
 if(!layer)model.packed=packed
 return packed
}
// The same front glass spans the OLED, the black border and the camera island.
// In view space the softbox stays put as the user turns the phone.
function coverGlass(material,reflection,proMask){
 material.toneMapped=false
 material.customProgramCacheKey=()=>proMask?'pro-mask':'front-glass'
 material.onBeforeCompile=shader=>{
  lightFrame(shader)
  shader.uniforms.reflection=reflection
  if(proMask)shader.vertexShader='varying vec3 maskMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nmaskMM=position*1000.;')
  if(proMask)shader.fragmentShader='varying vec3 maskMM;\n'+shader.fragmentShader
  shader.fragmentShader='uniform float reflection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye = normalize(vViewPosition);
   vec3 ray = reflect(-eye, normal);
   float viewCos = clamp(dot(eye, normal), 0., 1.);
   float fresnel = pow(1.0 - viewCos, 4.);
   vec3 panel = normalize(ray + (vec3(0.,0.,.47)-vViewPosition)*4.5);
   panel.xy = inStudio(panel.xy);
   ray.xy = inStudio(ray.xy);
   float band = dot(panel,normalize(vec3(-.70, .70, -.09)));
   float key = smoothstep(-.05, .24, band) * (1.-smoothstep(.26,.65,band));
   float edge = smoothstep(.5,.8, -ray.x) * (1.-smoothstep(.84,.99,-ray.x));
   float weight = reflection * (.089+.36*fresnel);
   // Compress bright HDR reflections in isolation to keep whites legible.
   vec3 reflected = max(outgoingLight-totalEmissiveRadiance,vec3(0.));
   reflected = reflected/(1.+8.*reflected) * min(1.,reflection*3.3333);
   vec3 glass = reflected+vec3(.94,.97,1.)*weight*(.90*key+.52*edge);
   // Anti-reflective coating on the full cover, including the clear camera window.
   // Preserve the grazing reflection while keeping the blacks near normal incidence.
   glass *= .052 + .948 * smoothstep(.035,.72,1.-viewCos);
   glass += vec3(.96,.98,1.) * reflection * .095 * key * viewCos;
   // Above the studio default let the softbox show through the coating.
   float boost = smoothstep(.30,1.,reflection);
   glass += vec3(.94,.97,1.) * boost * (1.-.7*fresnel) * (.009+.105*key+.046*edge);
   float transmission = 1.-.32*(1.-viewCos)-.44*fresnel;
   ${proMask?`
   glass *= .018 + .982 * max(boost, smoothstep(.08,.72,1.-viewCos));
   // Apple product viewer, dynamic_island_startframe, ~21 px/mm.
   // The glass peaks at 66 sRGB and halves about 0.15 mm below the lip.
   float lip = 73.38+.40*smoothstep(12.1,14.4,abs(maskMM.x));
   float bevel = exp(-10.*abs(maskMM.y-lip+.05));
   glass += vec3(.06)*bevel*(1.-smoothstep(19.,26.,abs(maskMM.x)));
   `:''}
   outgoingLight = totalEmissiveRadiance*transmission + glass;
   #include <opaque_fragment>
  `)
 }
}
async function create(){
 const canvas=makeCanvas(1,1)
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!context)return null
 const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true})
 const scene=new Scene(),camera=new PerspectiveCamera(2*Math.atan(88/470)*180/Math.PI,1,.25,.7)
 const studio=new HDRLoader().parse(await bytes(handsetSources[1]))
 // White-balance the HDR lights without touching the imported display image.
 const hdr=studio.data
 for(let i=0;i<hdr.length;i+=4){
  const y=.2126*DataUtils.fromHalfFloat(hdr[i])+.7152*DataUtils.fromHalfFloat(hdr[i+1])+.0722*DataUtils.fromHalfFloat(hdr[i+2])
  // Retain the narrow sources and dark flags, dial back ambient fill.
  const value=y<1?y**1.65:1+Math.log1p(y-1)*3.2
  hdr[i]=DataUtils.toHalfFloat(value*.992)
  hdr[i+1]=DataUtils.toHalfFloat(value)
  hdr[i+2]=DataUtils.toHalfFloat(value*1.024)
 }
 const environment=new DataTexture(hdr,studio.width,studio.height,RGBAFormat,HalfFloatType)
 environment.mapping=EquirectangularReflectionMapping
 environment.flipY=true;environment.needsUpdate=true
 scene.environment=environment
 renderer.toneMapping=NeutralToneMapping
 scene.environmentIntensity=.32
 // Short strip lights make the highlights fall off across a flat rail as
 // well as around a curved corner. Dimensions are in metres.
 RectAreaLightUniformsLib.init()
 const rig=new Group()
 scene.add(rig)
 function strip(x,y,z,w,h,power,color,roll){
  const light=new RectAreaLight(color,power,w,h)
  light.position.set(x,y,z)
  light.lookAt(0,0,0)
  light.rotateZ(roll)
  rig.add(light)
  return light
 }
 strip(-.135,.085,.025,.042,.205,3.1,0xfffcf8,-.25)
 strip(.125,-.068,.036,.027,.154,4.2,0xeaf3ff,.5)
 strip(-.04,.135,-.065,.16,.045,2.7,0xf6faff,.3)
 strip(-.068,.066,.19,.19,.24,1.05,0xffffff,-.24)
 // iPhone18Pro_ROW_L_avif, front and Plum+PT_backLeft. The product
 // viewer lights an environment with emissive cards. Use the same card
 // centers and spans, scaled to metres and exposed for our area lights.
 const original=rig.children.slice()
 const front=[
  strip(-.0254,.02,.0544,.042,.1719,1,0xffffff,0),
  strip(.0254,.02,.0544,.0437,.1568,1,0xffffff,0),
  strip(0,.082,.0086,.1531,.0419,1,0xffffff,0),
  strip(0,-.082,.0086,.2539,.05,1,0xffffff,0)
 ]
 const rear=[
  strip(-.0511,.0286,.0557,.2117,.285,1,0xffffff,0),
  strip(-.0308,.0766,-.0357,.0783,.0679,1,0xffe7e7,0),
  strip(.0839,0,.1244,.1094,.0985,1,0xffffff,0),
  strip(-.0114,-.0685,-.0398,.0723,.1454,1,0xffcbcb,0),
  strip(.0544,0,.0254,.05,.30,1,0xffffff,0),
  strip(.0042,.0654,.0458,.0875,.0299,1,0xffffff,0),
  strip(.0274,-.0664,.0353,.1102,.0193,1,0xffe0e0,0),
  strip(-.1879,.0177,-.0661,.60,.20,1,0xffffff,0)
 ]
 // Reuse the four matching panels through the turn. Keep a constant light
 // count so dragging the phone never triggers a shader recompile.
 rig.remove(...front)
 const pairs=[0,2,5,6].map((id,i)=>({light:rear[id],from:front[i],to:rear[id].clone()}))
 function setStudio(basePhone,finish,facing){
  for(const light of original)light.visible=basePhone
  for(const light of rear)light.visible=!basePhone
  scene.environmentIntensity=basePhone?.32:.145
  if(basePhone)return
  const b=Math.min(1,Math.max(0,.5-.78*facing)),back=b*b*(3-2*b)
  const plum=finish==='Burgundy'
  const facePower=plum?[15,20,60,15]:[10,15,5,1]
  const backPower=plum?[7,76,5,3,1.5,250,20,3]:[2,12,5,1,1,100,10,1]
  const overhead=1-.97*Math.max(0,(-facing-.75)*4)
  for(let i=0;i<rear.length;i++)rear[i].intensity=backPower[i]*back*(i===5?.011*overhead:.031)
  for(let i=0;i<pairs.length;i++){
   const {light,from,to}=pairs[i]
   light.position.lerpVectors(from.position,to.position,back)
   light.quaternion.slerpQuaternions(from.quaternion,to.quaternion,back)
   light.color.lerpColors(from.color,to.color,back)
   light.width=from.width+(to.width-from.width)*back
   light.height=from.height+(to.height-from.height)*back
   light.intensity+=facePower[i]*(1-back)*.033
  }
 }
 scene.environmentRotation.set(.21,1.08,-.14)
 camera.position.z=.47
 const pivot=new Group()
 scene.add(pivot)
 // Bind both models lazily to one renderer, HDR and studio rig.
 const views=new Map()
 let active
 function prepare(model,device){
  const basePhone=device===standard
  model.scene.position.z=basePhone?.003975:.004375
  const [screenW,screenH]=displaySize(basePhone).map(n=>n/1000)
  const display=model.scene.getObjectByName('Display')
  const position=display.geometry.attributes.position
  const uv=new Float32Array(position.count*2)
  for(let i=0;i<position.count;i++){
   uv[i*2]=.5+position.getX(i)/screenW
   uv[i*2+1]=.5+position.getY(i)/screenH
  }
  display.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const map=new CanvasTexture(makeCanvas(1206,2622))
  map.colorSpace=SRGBColorSpace
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  // Keep Apple's glass and clearcoat. Replace only the emissive wallpaper.
  display.material.emissiveMap=map
  const reflection={value:0}
  const points=[],parts={body:[],island:[],screen:[]}
  model.scene.traverse(o=>{
   if(!o.isMesh)return
   parts[phonePart(o)].push(o)
   const p=o.geometry.attributes.position
   for(let i=0;i<p.count;i++)points.push(new Vector3().fromBufferAttribute(p,i))
   // The screen, bezel and island share a plane in USD. Bias depth only.
   const key=o.material.name.slice(0,7)
   const layer=glassLayers[key]
   if(o.name.startsWith('kDyuTBD'))opticalWells(o)
   if(layer){
    o.material.polygonOffset=true
    o.material.polygonOffsetUnits=-4*layer
   }
   if(layer||key==='bjwbzXN'){
    coverGlass(o.material,reflection,!basePhone&&o!==display)
   }
  })
  let last,screen,opening
  return (input,width,settings)=>{
   if(context.isContextLost())throw Error('3D context lost')
   const {rotation,pos,bright,glass}=settings
   const turn=lightTurn(settings.lightAngle)
   rig.rotation.z=-turn
   scene.environmentRotation.z=-.14-turn
   studioTurn.value[0]=Math.cos(turn)
   studioTurn.value[1]=Math.sin(turn)
   for(const [mesh,options] of model.changed)mesh.material=options[settings.finish]??options[model.names[0]]
   if(!settings.region&&((!threaded&&(input instanceof HTMLVideoElement||input instanceof HTMLCanvasElement))||!last||last.input!==input||last.pos!==pos||last.bright!==bright||last.glass!==glass)){
    const g=map.image.getContext('2d')
    g.drawImage(texture(input,pos),0,0)
    display.material.emissiveIntensity=(bright*.00955)**2.2
    reflection.value=glass/100
    map.needsUpdate=true;last={input,pos,bright,glass}
   }
   const [yaw,pitch,roll]=rotation.map(v=>v*Math.PI/180)
   setStudio(basePhone,settings.finish,Math.cos(yaw)*Math.cos(pitch))
   pivot.rotation.set(pitch,yaw,-roll,'ZXY')
   const n=width||2880
   const frame=settings.region??viewport(n,settings.view)
   // Bound the multisampled depth and color buffers on mobile GPUs.
   const tileW=settings.region?Math.min(frame.width,2048):frame.width
   const tileH=settings.region?Math.min(frame.height,2048):frame.height
   if(canvas.width!==tileW||canvas.height!==tileH)renderer.setSize(tileW,tileH,false)
   if(settings.view)camera.setViewOffset(frame.full,frame.full,frame.left,frame.top,tileW,tileH)
   else if(camera.view?.enabled)camera.clearViewOffset()
   if(settings.layer){
    if(!screen){
     const geometry=display.geometry.clone()
     geometry.setIndex(displayShape(model).indices)
     screen=new Mesh(geometry,display.material)
     // Reserve the display in the depth buffer before drawing the chassis.
     // MSAA then resolves the inner rim against transparent samples.
     opening=new Mesh(geometry,new MeshBasicMaterial({colorWrite:false,polygonOffset:true,polygonOffsetUnits:-4}))
     opening.renderOrder=-1
     screen.position.z=opening.position.z=model.scene.position.z
    }
    const surface=settings.layer==='body'?opening:settings.layer==='screen'?screen:null
    const hidden=[display]
    if(settings.layer!=='body')hidden.push(...parts.body)
    if(settings.layer!=='island')hidden.push(...parts.island)
    for(const mesh of hidden)mesh.visible=false
    if(surface)pivot.add(surface)
    let highRes
    try{
     if(!settings.region)renderer.render(scene,camera)
     else{
      if(surface===screen){
       highRes=new CanvasTexture(texture(input,pos,true))
       highRes.colorSpace=map.colorSpace
       highRes.anisotropy=map.anisotropy
       display.material.emissiveMap=highRes
       display.material.emissiveIntensity=(bright*.00955)**2.2
      }
      reflection.value=glass/100
      const result=makeCanvas(frame.width,frame.height),ctx=result.getContext('2d')
      for(let y=0;y<frame.height;y+=tileH)for(let x=0;x<frame.width;x+=tileW){
       camera.setViewOffset(frame.full,frame.full,frame.left+x,frame.top+y,tileW,tileH)
       renderer.render(scene,camera)
       ctx.drawImage(canvas,x,y)
      }
      return result
     }
    }
    finally{
     if(highRes){
      display.material.emissiveMap=map
      highRes.dispose()
      highRes.image.width=highRes.image.height=0
     }
     if(settings.region)last=null
     for(const mesh of hidden)mesh.visible=true
     if(surface)pivot.remove(surface)
    }
   }else renderer.render(scene,camera)
   let x=0,y=0,w=frame.width,h=frame.height
   if(!settings.view&&(!width||settings.cover)){
    const v=new Vector3()
    let right=0,bottom=0
    x=y=n
    for(const point of points){
     v.copy(point).applyMatrix4(model.scene.matrixWorld).project(camera)
     const px=(1+v.x)*n/2,py=(1-v.y)*n/2
     x=Math.min(x,px);right=Math.max(right,px);y=Math.min(y,py);bottom=Math.max(bottom,py)
    }
    const pad=Math.ceil(n*.023)
    x=Math.floor(x)-pad;y=Math.floor(y)-pad
    w=Math.ceil(right)+pad-x
    h=Math.ceil(bottom)+pad-y
   }
   const result=makeCanvas(w,h)
   result.getContext('2d').drawImage(canvas,-x,-y)
   return result
  }
 }
 return async (input,width,settings)=>{
  const device=settings.device
  if(!views.has(device)){
   const model=await modelData(device)
   views.set(device,{root:model.scene,draw:prepare(model,device)})
  }
  const view=views.get(device)
  if(active!==view){
   if(active)pivot.remove(active.root)
   pivot.add(view.root)
   active=view
  }
  return view.draw(input,width,settings)
 }
}

let ready
export async function renderHandset(input,width,settings,output){
 ready??=create().catch(error=>{console.warn('Using software 3D',error);return null})
 const draw=await ready
 if(!draw)return null
 let result
 try{result=await draw(input,width,settings)}catch(error){
  console.warn("Using software 3D",error)
  return null
 }
 if(!output)return result
 return {width:result.width,height:result.height,png:await new Promise(resolve=>result.toBlob(resolve))}
}
