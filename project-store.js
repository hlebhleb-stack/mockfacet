import {validOrbit,validTrack} from './keyframes.mjs'
import {client} from './accounts'
import {finishes} from './devices.mjs'
import {savedBackgrounds} from './BackdropLayer'
import {openClip,release} from './video'

const table='mockfacet_projects'
const bucket='mockfacet-projects'
const fields='id,title,updated_at,thumbnail,media_id,settings'
const allowed=/^(image\/(png|jpeg|webp)|video\/(mp4|webm|quicktime|x-m4v|ogg|3gpp))$/
const conflict='This project changed on another device. Reopen it or save a copy.'
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i

export class ProjectError extends Error{}
const problem=message=>{throw new ProjectError(message)}
function validate(settings){
 const {scene,rotation,colors,adjust,angle,format,background,view,videoTime,phase}=settings
 const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b
 if(!validOrbit(settings.orbit)||settings.version!==1||(settings.motion!==undefined&&!validTrack(settings.motion,finishes[scenes.find(s=>s.id===scene)?.device]))||!scenes.some(s=>s.id===scene)||
   !Array.isArray(rotation)||rotation.length!==3||!rotation.every(Number.isFinite)||
   !Object.entries(finishes).every(([device,options])=>Object.hasOwn(options,colors?.[device]))||
   !between(adjust?.bright,55,125)||!between(adjust?.glass,0,100)||!between(adjust?.pos,0,100)||
   !between(angle,0,360)||!Number.isInteger(format)||!between(format,0,4)||
   (settings.fixedFrame!==undefined&&typeof settings.fixedFrame!=='boolean')||
   (settings.sourceAspect!==undefined&&!between(settings.sourceAspect,.01,100))||
   !Object.hasOwn(savedBackgrounds,background)||!between(videoTime,0,1e9)||!between(phase,0,1e9)||
   (view&&(!between(view.scale,.25,16)||!between(view.x,-100,100)||!between(view.y,-100,100)||
   !between(view.aspect,.01,100))))problem('This project needs a newer editor.')
}

export async function decodeFile(file,time=0){
 if(file.type.startsWith('video/')){
  const poster=await openClip(file)
  const video=poster.clip
  if(time>0){
   try{
    await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Seek timed out')),15000)
     video.addEventListener('seeked',()=>{clearTimeout(timer);resolve()},{once:true})
     video.currentTime=Math.min(time,Number.isFinite(video.duration)?video.duration:time)
    })
    poster.getContext('2d').drawImage(video,0,0)
   }catch(error){release(video);throw error}
  }
  return poster
 }
 const image=new Image()
 image.src=URL.createObjectURL(file)
 try{
  await image.decode()
  if(!image.naturalWidth)throw Error('Image decode failed')
  return Object.assign(image,{file})
 }finally{URL.revokeObjectURL(image.src)}
}

// A new immutable path for each replacement prevents stale caches and keeps
// the previous file available until the conditional database update commits.
const storage=()=>client.storage.from(bucket)
function path(user,id){
 if(!uuid.test(id))problem('Invalid project file.')
 return user.id+'/'+id
}
function current(user,project){
 return client.from(table).select(fields).eq('owner_id',user.id).eq('id',project.id).maybeSingle()
}
function version(query,user,project){
 return query.eq('owner_id',user.id).eq('id',project.id).eq('updated_at',project.updated_at)
}
export async function listProjects(user,offset=0){
 const {data,error}=await client.from(table).select(fields).eq('owner_id',user.id)
  .order('updated_at',{ascending:false}).range(offset,offset+19)
 if(error)throw error
 return data
}
export async function loadProject(user,item){
 const {data:project,error}=await current(user,item)
 if(error)throw error
 if(!project)problem('This project is no longer available.')
 validate(project.settings)
 if(!project.media_id)return {project,input:null}
 const {data,error:downloadError}=await storage().download(path(user,project.media_id))
 if(downloadError)problem('Could not download the original file. Try again.')
 const type=project.settings.mediaType
 if(!allowed.test(type))problem('Unsupported media format.')
 const file=new File([data],'media',{type})
 try{return {project,input:await decodeFile(file,project.settings.videoTime)}}
 catch{problem('This browser could not open the original media. Try another browser.')}
}
async function removeFile(user,id){
 if(!id)return
 const {error}=await storage().remove([path(user,id)])
 if(error)problem('The project changed, but its old file could not be removed.')
}
export async function saveProject(user,previous,title,{settings,thumbnail,file}){
 validate(settings)
 if(file&&!allowed.test(file.type))problem('Use PNG, JPEG, WebP or a supported video such as MP4 or WebM.')
 if(file?.size>50*1024*1024)problem('Choose a file up to 50 MB to save this project.')
 const reuse=file&&previous?.file===file
 const media_id=file?(reuse?previous.media_id:crypto.randomUUID()):null
 // Keep long tracks within the project's 8 KiB JSON budget. Preserve
 // exact key times so the cursor still selects its key after reopening.
 if(settings.motion){
  const round=n=>Number(n.toFixed(5))
  const keys=settings.motion.keys.map(k=>({
   ...k,rotation:k.rotation.map(round),scale:round(k.scale),x:round(k.x),y:round(k.y),
   angle:round(k.angle),...(k.bright===undefined?{}:{bright:round(k.bright),glass:round(k.glass),pos:round(k.pos)})
  }))
  settings={...settings,motion:{...settings.motion,keys}}
 }
 const row={title,settings,thumbnail,media_id}
 const id=previous?.id??crypto.randomUUID()
 if(file&&!reuse){
  const {error}=await storage().upload(path(user,media_id),file,{contentType:file.type,cacheControl:'0'})
  if(error)problem('Upload failed. Check your connection and storage space.')
 }
 const query=previous?version(client.from(table).update(row),user,previous)
  :client.from(table).insert({...row,id,owner_id:user.id})
 const {data,error,status}=await query.select('id,title,updated_at,media_id').maybeSingle()
 if(error||!data){
  // A dropped response can hide a committed write. Never delete its media.
  if(file&&!reuse&&status>0&&status<500)await removeFile(user,media_id)
  if(!error)problem(conflict)
  throw error
 }
 let warning
 if(previous?.media_id&&previous.media_id!==media_id){
  try{await removeFile(user,previous.media_id)}catch{warning='Project saved. Could not remove the previous file.'}
 }
 // The write only returns identifying fields. Keep the exact snapshot with
 // the active project, just as when it is loaded from the project list.
 return {...data,settings,file,warning}
}
export async function deleteProject(user,project){
 const {data,error}=await version(client.from(table).delete(),user,project).select('id').maybeSingle()
 if(error)throw error
 if(!data)problem('This project changed. Refresh the list before deleting.')
 await removeFile(user,project.media_id)
}
