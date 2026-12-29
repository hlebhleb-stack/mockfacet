import {baseId} from './lighting.mjs'
import {finishes,previewFile} from './devices.mjs'
import {describe} from './catalog.mjs'
import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
const attachments=new Map()
const modelFiles=['assets/iphone.glb','model/studio.hdr','assets/iphone17.glb']
function url(f,type='png'){
 const data='data:image/'+type+';base64,'+fs.readFileSync(f).toString('base64')
 attachments.set(data,f)
 return data
}
const trace=(s,width=1672)=>s.replace(/[0-9.]+/g,n=>(Number(n)*850/width).toFixed(3))
// Finger path traced in the 4K source, relative to the phone inspection area.
const backlightHand='M180 579 C197 548 217 546 232 546 C256 546 275 559 292 574 C335 610 366 663 375 719 C381 753 383 788 386 819 Q389 849 385 882 L371 985 C473 1024 574 1109 647 1243 L662 1270 L150 1270 Z'
 .replace(/(\d+) (\d+)/g,(_,x,y)=>[(+x+700)*850/3840,(+y+245)*850/3840].map(v=>v.toFixed(4)).join(' '))
// The thumb and heel of the hand overlap the near edge in two places.
// Daylight removes the dark outer matte, so meet its inset thumb tip.
const gripPath=tip=>trace('M330 450 '+tip+' Q426 490 422 520 C419 549 416 573 417 585 '+
 'C419 592 421 605 429 609 C447 618 460 631 472 650 '+
 // Follow the palm through the display, bezel and speaker, matching its tangent below the rail.
 'C484 669 500 696 512 720 S524 747 530 757 L330 790 Z',1670)
const data=[
 [33,'Backlight',.805,backlightHand],
 [34,'Frosted glass',.864],
 [35,'Frosted glass dark',.864],
 [36,'Silver lines',.85],
 [37,'Silver lines dark',.85],
 [38,'Noir',.75,gripPath('Q350 428 365 425 C384 421 400 441 412 463')],
 [39,'Daylight',.918,gripPath('Q350 430 367 428 C386 426 401 444 412 463')],
 [41,'Left edge',.985],[42,'Front',.985],[43,'Right edge',.985],
 [44,'Lean left',.985],[45,'Lean right',.985],[46,'Low angle',.985]
]
for(const [id,name] of data.filter(([id])=>id>=40))data.push([id+10,id===42?'iPhone 17':'iPhone 17 '+name,.985])
const scenes=data.filter(([id])=>id>=40||!process.env.PREVIEW||fs.existsSync('assets/'+(baseId(id)===36?'photo':'device')+baseId(id)+'.png')).map(([id,name,white,cut])=>{
 if(id>=40){
  const covers={}
  const {device}=describe(id)
  if((id===42||id===52)&&!process.env.NO_THUMBS)for(const finish of Object.keys(finishes[device])){
   const file=previewFile(id,device,finish)
   if(fs.existsSync(file))covers[finish]=url(file,'webp')
  }
  return {id,name,...describe(id),photo:null,covers}
 }
 const source=baseId(id)
 const pose=JSON.parse(read('assets/pose'+source+'.json'))
 if(pose.outline?.length!==2||!pose.contour?.length)throw Error("Missing geometry for pose "+id+". Run model/render.py first.")
 const photo=id===33?url('assets/photo33.jpg','jpeg'):id<40?url('assets/photo'+source+'.png'):null
 const thumb='assets/preview'+id+'.webp'
 const preview=fs.existsSync(thumb)&&!process.env.NO_THUMBS?url(thumb,'webp'):null
 return {id,name,preview,...describe(id),white,cut,sat:1,light:1,grip:source===38,y:source===38?.411:.5,...pose,phone:pose.integrated?null:url('assets/device'+source+'.png'),photo}
})
import {build} from 'esbuild'
// One bundle for the render worker and the main-thread fallback, including offline HTML.
const handset=await build({entryPoints:['handset.js'],bundle:true,format:'iife',globalName:'handset',minify:true,write:false,target:'es2022'})
const worker=await build({entryPoints:['render-worker.js'],bundle:true,minify:true,write:false,target:'es2022'})
const plugin=process.argv.includes('--figma')
const bundle=await build({entryPoints:['editor.jsx'],loader:{'.jpeg':'dataurl','.svg':'dataurl'},bundle:true,minify:true,write:false,jsx:'automatic',target:'es2022',legalComments:'inline',define:{__FIGMA__:String(plugin),'process.env.NODE_ENV':'"production"'}})
const out=process.env.PREVIEW?'preview.html':'MockFacet.html'

const licenses=read('vendor/liquid-glass/LICENSE')+'\n'+'Mediabunny source: https://www.npmjs.com/package/mediabunny/v/'+JSON.parse(read('node_modules/mediabunny/package.json')).version+'\n'+['three','react','react-dom','scheduler','lucide-react','mediabunny'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).join('\n')
const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, MOCKFACET_AUTH_METHODS} = process.env
let accounts = null
if(MOCKFACET_AUTH_METHODS){
 const url = new URL(SUPABASE_URL)
 const isHosted = url.protocol === 'https:' && url.hostname.endsWith('.supabase.co')
 const isLocal = url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)
 if(!(isHosted || isLocal) || url.href !== url.origin + '/' ||
  !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY ?? '')){
  throw new Error('Use a Supabase project origin and a publishable key for browser authentication.')
 }
 const methods = MOCKFACET_AUTH_METHODS.split(',').map(value => value.trim())
 if(methods.some(method => !['email','github','x','google'].includes(method))){
  throw new Error('Unknown MockFacet authentication method.')
 }
 accounts = {url:url.origin, key:SUPABASE_PUBLISHABLE_KEY, methods}
}

function emit(out,records,local){
const sources=plugin?modelFiles.map(p=>'https://mockfacet.com/'+p):local?modelFiles:modelFiles.map(path=>'data:application/octet-stream;base64,'+fs.readFileSync(path).toString('base64'))
// Both lighting variants share the same photograph and rendered phone.
const compact=records.map(sc=>baseId(sc.id)!==sc.id?{source:baseId(sc.id),id:sc.id,name:sc.name,white:sc.white,cut:sc.cut,preview:sc.preview,tags:sc.tags}:sc)
const js='const accountConfig='+JSON.stringify(!plugin&&local?accounts:null)+';const handsetSources='+JSON.stringify(sources)+';const renderSource='+JSON.stringify(worker.outputFiles[0].text)+';const scenes='+JSON.stringify(compact)+'.map((s,_,all)=>s.source?{...all.find(a=>a.id===s.source),...s}:s);\n'+bundle.outputFiles[0].text
const favicon=local&&!plugin?'favicon.svg':'data:image/svg+xml;base64,'+fs.readFileSync('favicon.svg').toString('base64')
const template=read('layout.html').replace('/*HANDSET*/',()=>handset.outputFiles[0].text).replace('/*FAVICON*/',favicon)
 .replace('connect-src blob:', 'connect-src blob:'+(local&&accounts?' '+accounts.url:''))
let page=(local?template.replace('connect-src blob:',"connect-src blob: 'self'").replace('img-src data:',"img-src 'self' data:"):template).replace('/*THEME*/',()=>read('editor.css')+'\n'+read('mobile.css')+'\n'+read('corners.css')).replace('/*STUDIO*/',()=>js)
if(plugin)page=page.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,'').replace('</style>',()=>read('figma-plugin/panel.css')+'</style>')
fs.writeFileSync(out+'.tmp',page+'\n<!--\n'+licenses.replaceAll('--','—')+'\n-->')
fs.renameSync(out+'.tmp',out)

}
if(!plugin&&!process.argv.includes('--web'))emit(out,scenes,false)
if(!process.env.PREVIEW){
 const records=scenes.map(sc=>({...sc,preview:attachments.get(sc.preview)||null,phone:attachments.get(sc.phone)||null,photo:attachments.get(sc.photo)||null,
  covers:sc.covers&&Object.fromEntries(Object.entries(sc.covers).map(([name,data])=>[name,attachments.get(data)]))}))
 if(plugin){
  await import('./figma-plugin/build.mjs')
  const base='https://mockfacet.com/'
  const asset=p=>p&&base+p
  const files=records.map(s=>({...s,photo:asset(s.photo),phone:asset(s.phone),preview:asset(s.preview),
   covers:s.covers&&Object.fromEntries(Object.entries(s.covers).map(([k,p])=>[k,asset(p)]))}))
  emit('figma-plugin/plugin/ui.html',files,true)
 }else{
 fs.writeFileSync('web-assets.json',JSON.stringify([...attachments.values(),...modelFiles,'favicon.svg']))
 emit('web.html',records,true)
 }
}
