import test from 'node:test'
import assert from 'node:assert/strict'
import {samplePose,validTrack} from './keyframes.mjs'

const a={t:.1,rotation:[170,0,0],x:0,y:0,scale:1,angle:350,ease:'Linear',spin:0}
const b={...a,t:.9,rotation:[-170,30,0],x:.5,scale:2,angle:10}
test('interpolate framing, light and rotation across the seam',()=>{
 assert.deepEqual(samplePose([a,b],.5),{rotation:[180,15,0],angle:0,scale:1.5,x:.25,y:0})
 assert.equal(samplePose([a,b],0),a)
 assert.equal(samplePose([a,b],1),b)
})
test('outgoing easing, hold and extra turns',()=>{
 assert.equal(samplePose([{...a,spin:-1},b],.5).rotation[0],0)
 assert.equal(samplePose([{...a,ease:'Hold'},b],.8).scale,1)
 assert.equal(samplePose([{...a,ease:'Ease in'},b],.5).scale,1.25)
})
test('reject invalid saved tracks',()=>{
 const track={duration:5,keys:[a,b]}
 assert.ok(validTrack(track))
 for(const keys of [[a,a],[b,a],[{...a,scale:100}],[{...a,ease:'missing'}],[null]])
  assert.ok(!validTrack({...track,keys}))
})
test('screen adjustments tween and finishes switch at the key',()=>{
 const keys=[{...a,bright:100,glass:40,pos:30,finish:'Silver'},
  {...b,bright:80,glass:20,pos:60,finish:'Black'}]
 const middle=samplePose(keys,.5)
 assert.equal(middle.bright,90)
 assert.equal(middle.glass,30)
 assert.equal(middle.pos,45)
 assert.equal(middle.finish,'Silver')
 assert.equal(samplePose(keys,.9).finish,'Black')
})
