import {Input,BlobSource,ALL_FORMATS,VideoSampleSink,AudioSampleSink,AudioSampleSource,Output,BufferTarget,CanvasSource,Mp4OutputFormat,WebMOutputFormat,canEncodeVideo,canEncodeAudio} from 'mediabunny'
import {samplePose} from './keyframes.mjs'
import {requestFrame} from './renderer'
import {loopSeconds,paintBackdrop} from './backdrop'

const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
export function release(video){
 video.pause()
 URL.revokeObjectURL(video.src)
 video.removeAttribute('src')
 video.load()
}
export async function openClip(file){
 const video=Object.assign(document.createElement('video'),{muted:true,loop:true,playsInline:true,preload:'auto'})
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Video timeout')),20000)
   video.onloadeddata=()=>{clearTimeout(timer);resolve()}
   video.onerror=()=>{clearTimeout(timer);reject(Error('Video decode failed'))}
   video.src=URL.createObjectURL(file)
  })
  if(!video.videoWidth||!video.videoHeight)throw Error('Missing frame')
  video.width=video.videoWidth;video.height=video.videoHeight
  const poster=canvas(video.width,video.height)
  poster.getContext('2d').drawImage(video,0,0)
  return Object.assign(poster,{clip:video,file})
 }catch(e){release(video);throw e}
}

// Preview follows playback time. Export decodes independently so a slow render
// never drops frames or changes the playback rate.
export async function encodeClip({input,sc,opts,width,aspect,motion},signal,progress,transparent){
 const media=input.clip?new Input({source:new BlobSource(input.file),formats:ALL_FORMATS}):null
 let output,nextAudio,audioFrames,still
 try{
  const renderOpts=sc.photo?opts:{...opts,cover:true}
  const track=await media?.getPrimaryVideoTrack()
  if(media&&(!track||!await track.canDecode()))throw Error('Unsupported codec')
  const start=track?await track.getFirstTimestamp():0
  const duration=track?(await track.computeDuration())-start:motion?.duration??loopSeconds
  if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid duration')
  const fps=30,count=Math.ceil(duration*fps)
  function* times(){for(let i=0;i<count;i++)yield start+i/fps}
  const source=track?canvas(input.width,input.height):null,ctx=source?.getContext('2d')
  const audio=await media?.getPrimaryAudioTrack()
  // A static screen only needs one render of the pose for the entire loop.
  if(!track&&!motion)still=await requestFrame('encode',sc,input,1440,renderOpts,aspect)
  const samples=track?new VideoSampleSink(track).samplesAtTimestamps(times()):times()
  let target,encoder,audioEncoder,ext,i=0
  for await(const sample of samples){
   try{
    signal.throwIfAborted()
    if(track){
     if(sample)sample.draw(ctx,0,0,source.width,source.height)
     else if(!i)ctx.drawImage(input,0,0)
    }
   }finally{if(track)sample?.close()}
   let options=renderOpts
   if(motion){
    const {rotation,orbit,angle,scale,x,y,finish,bright,glass,pos}=samplePose(motion.keys,i/Math.max(1,count-1))
    options={...renderOpts,rotation,orbit,lightAngle:angle,view:{aspect:opts.view.aspect,scale,x,y}}
    if(finish)options.finish=finish
    if(bright!==undefined)Object.assign(options,{bright,glass,pos})
   }
   const frame=still??await requestFrame('encode',sc,source??input,sc.photo?width:1440,options,aspect)
   try{
    if(!target){
     target=canvas(frame.width+frame.width%2,frame.height+frame.height%2)
     const size={width:target.width,height:target.height,frameRate:fps}
     const mp4=!transparent&&await canEncodeVideo('avc',size)
     ext=mp4?'mp4':'webm'
     const codec=mp4?'avc':await canEncodeVideo('vp9',size)?'vp9':'vp8'
     output=new Output({format:mp4?new Mp4OutputFormat():new WebMOutputFormat(),target:new BufferTarget()})
     encoder=new CanvasSource(target,{codec,alpha:transparent?'keep':'discard',bitrate:Math.max(3000000,6*target.width*target.height)})
     output.addVideoTrack(encoder,{frameRate:fps})
     const audioCodec=mp4?'aac':'opus'
     if(audio&&await audio.canDecode()&&await canEncodeAudio(audioCodec,{sampleRate:await audio.getSampleRate(),numberOfChannels:await audio.getNumberOfChannels()})){
      audioEncoder=new AudioSampleSource({codec:audioCodec,bitrate:128000})
      output.addAudioTrack(audioEncoder)
      audioFrames=new AudioSampleSink(audio).samples(start,start+duration)
     }
     await output.start()
    }
    const g=target.getContext('2d')
    if(transparent)g.clearRect(0,0,target.width,target.height)
    else if(!sc.photo)paintBackdrop(g,(!track?opts.time:0)+i/fps,opts.background,frame,null,options.orbit,options.lightAngle)
    g.drawImage(frame,0,0,target.width,target.height)
   }finally{if(!still)frame.close?.()}
   await encoder.add(i/fps,Math.min(1/fps,duration-i/fps))
   if(audioFrames){
    nextAudio??=await audioFrames.next()
    while(!nextAudio.done&&nextAudio.value.timestamp<start+(i+1)/fps){
     const a=nextAudio.value
     try{a.setTimestamp(Math.max(0,a.timestamp-start));await audioEncoder.add(a)}finally{a.close()}
     nextAudio=await audioFrames.next()
    }
   }
   progress(Math.floor(++i/count*100))
  }
  signal.throwIfAborted()
  await output.finalize()
  signal.throwIfAborted()
  return {blob:new Blob([output.target.buffer],{type:'video/'+ext}),ext,width:target.width,height:target.height,silent:audio&&!audioEncoder}
 }finally{
  nextAudio?.value?.close()
  await audioFrames?.return()
  if(output?.state==='started')await output.cancel()
  still?.close?.()
  media?.dispose()
 }
}
