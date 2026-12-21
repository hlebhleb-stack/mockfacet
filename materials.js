// All coordinates below are in millimetres in the original handset frame.
// The three camera surrounds sit above the aluminium plateau. Approximate
// local occlusion in object space so the shadows turn with the device.
const metal = new Set(['vUgmkmb','NTEUvFZ','vmHtEpz','crYYDRb','hGSiEIN','mEyfsug','WElbLmM','IxiedJE'])
// Transform view-space vectors back into the moving studio frame. Sharing
// one uniform across finishes avoids recompiling shaders during a drag.
export const studioTurn={value:[1,0]}
export function lightFrame(shader){
 shader.uniforms.studioTurn=studioTurn
 shader.fragmentShader=`
  uniform vec2 studioTurn;
  vec2 inStudio(vec2 v){
   return mat2(studioTurn,vec2(-studioTurn.y,studioTurn.x))*v;
  }
 `+shader.fragmentShader
}
const surface = `
varying vec3 localMM;
float grain(vec3 p) {
 vec3 h = fract(p * vec3(.1031,.1030,.0973));
 h += dot(h,h.yxz+33.33);
 return fract((h.x+h.y)*h.z);
}
float contact(vec3 p){
 vec2 a = p.xy-vec2(21.54,51.);
 float d = min(length(vec2(a.x,abs(a.y)-9.615)),length(p.xy-vec2(3.43,51.)));
 float falloff = exp(-max(0.,d-8.2)*.8);
 return 1.-.65*falloff*smoothstep(-11.87,-11.54,p.z);
}
`

function satin(mat,body,pro=false){
 const backPanel=mat.name.startsWith('WElbLmM')
 mat.customProgramCacheKey=()=>body?'aluminium':backPanel?'back-panel':pro?'pro-satin':'satin'
 mat.onBeforeCompile=shader=>{
  lightFrame(shader)
  shader.vertexShader='varying vec3 localMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nlocalMM=position*1000.;')
  shader.fragmentShader=surface+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    // The finer of the two scales is the bead-blasted finish of the metal.
    float grainScale = ${body?'1.+4.*smoothstep(70.,73.,localMM.y)':'1.'};
    float fine = grain(floor(localMM * (23.*grainScale))) - .5;
    float broad = grain(floor(localMM * (9.*grainScale))) - .5;
    roughnessFactor = clamp(roughnessFactor + .034 * broad, .04, 1.);
   `)
   .replace('#include <opaque_fragment>',`
    // A broad white fill lifts dark finishes out of the tone mapper's toe.
    // The narrow strip is reflected by the curved edges and lens rims.
    vec3 ray = reflect(-normalize(vViewPosition), normal);
    vec3 world = vec3(0.,0.,.47)-vViewPosition;
    ray.xy = inStudio(ray.xy);
    world.xy = inStudio(world.xy);
    vec3 panel = normalize(ray + world*2.);
    float upper = smoothstep(-.018,.072,world.y);
    float key = pow(max(0., dot(ray,normalize(vec3(-.57,.66,-.50)))),40.);
    float rim = pow(max(0.,dot(ray,normalize(vec3(.14,.81,.56)))),22.);
    float top = pow(max(0.,dot(ray,normalize(vec3(.76,.64,-.15)))),92.);
    float strip = exp(-23.*pow(abs(panel.x+.08),2.))*smoothstep(.68,.95,panel.z);
    float falloff = (.46+.54*upper)*(1.-.4*smoothstep(-.022,.052,world.x));
    float lift = 1.-smoothstep(.025,.11,diffuseColor.r);
    float peak = max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
    vec3 tint = sqrt(diffuseColor.rgb / max(.001,peak));
    outgoingLight += vec3(.012)*lift + .003*tint;
    outgoingLight *= mix(1.,.37+1.12*falloff, smoothstep(.015,.039,world.y));
    // Negative fill beside the rail keeps the lower edge dark. A second
    // strip near the key separates the edge bevel from the camera plateau.
    float flag = smoothstep(.49,.94,-ray.x)*(1.-smoothstep(.049,.076,world.y));
    outgoingLight *= 1.-.59*flag;
    float bevel = exp(-24.*pow(abs(panel.x-.32),2.))*smoothstep(.62,.95,panel.z);
    float highlights = key*(.055+.54*upper) + .48*rim + .082*strip + .064*bevel + .17*top;
    outgoingLight += highlights * mix(vec3(1.),tint,.74) * falloff;
    ${pro?`
    // Let the key fall away across the back and below the camera plateau.
    float fill = smoothstep(-.044,.034,world.x-.53*world.y);
    float back = smoothstep(4.,8.,-localMM.z);
    outgoingLight *= 1.-.40*fill*back;
    // Broad bounced light keeps the anodized finish visible away from the key.
    // Use the material colour so the fill doesn't bleach blue or burgundy.
    float chroma = 1.-min(min(tint.r,tint.g),tint.b);
    vec3 bounce = diffuseColor.rgb*.30 + tint*tint*(.019+.061*chroma);
    outgoingLight += bounce*(.98+.24*upper-.32*fill+.15*clamp(world.y/.075,-1.,1.));
    ${backPanel?'outgoingLight += tint*(.012+.009*upper);':''}
    ${body?`
    outgoingLight *= contact(localMM);
    // Let the glass mesh define both ends of the receiver. The channel
    // continues under the glass, so never end the shadow in the opening.
    float cavity = (1.-smoothstep(20.,24.,abs(localMM.x)))
     * smoothstep(72.82,73.30,localMM.y)*(1.-smoothstep(74.14,74.20,localMM.y))
     * smoothstep(.135,.22,-localMM.z-.65*max(0.,localMM.y-73.94))
     * (1.-smoothstep(2.,2.2,-localMM.z));
    // Keep the side strip visible below the key and shade the lower rail.
    float rail = smoothstep(32.,35.,abs(localMM.x));
    outgoingLight += tint * rail * .031 * (1.-smoothstep(-.018,.032,world.x));
    outgoingLight *= 1.-.32*smoothstep(73.9,75.,abs(localMM.y));
    // The frontal strip peaks just above the opening and rolls off
    // towards the top edge. Fade it out when the key or phone turns.
    float crown = smoothstep(73.68,73.83,localMM.y)*(1.-smoothstep(23.,31.,abs(localMM.x)));
    // Fit the narrow highlight from Apple's Dynamic Island close-up.
    // The light fades faster on the inside of the rounded frame.
    float distanceMM = localMM.y-73.985;
    float glint = exp(-pow(abs(distanceMM)*(distanceMM<0.?11.:5.35),2.));
    float frontal = smoothstep(.050,.069,world.y)*(1.-smoothstep(.004,.023,abs(world.z-.003)));
    vec3 fillLight = .01+1.33*diffuseColor.rgb/(1.+2.5*peak);
    vec3 stripLight = .59*mix(tint*tint,vec3(1.),.235)*glint;
    vec3 litEdge = (fillLight+stripLight)*smoothstep(73.79,73.94,localMM.y);
    outgoingLight = mix(outgoingLight,litEdge,crown*frontal);
    outgoingLight = mix(outgoingLight,vec3(.0012),cavity);
    `:''}
    `:''}
    #include <opaque_fragment>
   `)
   .replace('#include <dithering_fragment>',`
    #include <dithering_fragment>
    float lum = dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
    gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(lum),${pro?'.07':'.23'});
    float sigma = mix(2.,5.4,smoothstep(.065,.24,lum)) * (1.-smoothstep(.85,1.,lum)*.65);
    gl_FragColor.rgb += (fine*2.85+broad*1.78)*sigma/255.;
   `)
 }
}

// Illuminate the recessed diffuser through its original two transparent covers.
// The unlit torch should show the Fresnel rings even when facing a dark flag.
export function studioMaterial(mat){
 const key=mat.name.slice(0,7)
 if(metal.has(key))satin(mat,key==='vUgmkmb',true)
 if(key==='yPeTOPa'){
  // The polished emblem reflects the fill through the tinted rear glass.
  mat.onBeforeCompile=shader=>{
   lightFrame(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 ray = inStudio(reflect(-normalize(vViewPosition),normal).xy);
    outgoingLight += (.135+.24*diffuseColor.rgb)*(.63+.37*smoothstep(-1.,1.,-ray.x+ray.y));
    #include <opaque_fragment>
   `)
  }
 }
 if(key==='LcWrUUj'||key==='fYsaJyI'){
  mat.onBeforeCompile=shader=>{
   lightFrame(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 uv = inStudio(vMapUv-.5);
    float rim = smoothstep(.34,.50,length(uv));
    vec2 axis = normalize(vec2(.84,.5)+.28*inStudio(reflect(-normalize(vViewPosition),normal).xy));
    float edgeLight = smoothstep(.04,.31,abs(dot(uv,axis)));
    outgoingLight = diffuseColor.rgb * (.58+.60*edgeLight-.32*rim) + .06*reflectedLight.directSpecular;
    #include <opaque_fragment>
   `)
  }
  mat.toneMapped=false
 }
 if(key==='obqsXOw'||key==='XccLaGn'){
  const dual=key==='XccLaGn'
  mat.customProgramCacheKey=()=>dual?'dual-lens':'pro-lens'
  // Subtle moving reflection of the softbox across the camera cover.
  mat.depthWrite=false
  mat.forceSinglePass=true
  mat.onBeforeCompile=shader=>{
   lightFrame(shader)
   shader.vertexShader='varying vec3 lensMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nlensMM=position*1000.;')
   shader.fragmentShader='varying vec3 lensMM;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    ${dual?`vec2 delta = lensMM.xy - vec2(22.07,52.39);
    vec2 uv = (delta-vec2(0.,sign(delta.y)*8.87))/6.52;`:`vec2 delta = lensMM.xy - vec2(21.54,51.);
    vec2 uv = (delta.x < -9. ? delta+vec2(18.11,0.) : delta-vec2(0.,sign(delta.y)*9.615))/6.43;`}
    vec3 ray = reflect(-normalize(vViewPosition),normal);
    uv = inStudio(uv);
    vec2 shift = inStudio(ray.xy)*.21;
    float glow = smoothstep(.0,.68,-uv.y+shift.y)*(1.-smoothstep(.56,.82,length(uv)));
    vec2 flare = uv - shift + (delta.y>5. ? vec2(-.04,.10) : vec2(-.045,.30));
    float glint = exp(-122.*pow(length(flare*vec2(.91,1.42)),2.));
    float iris = smoothstep(.16,.23,length(uv-shift))*(1.-smoothstep(.23,.26,length(uv-shift)));
    outgoingLight = .18*outgoingLight + vec3(.32,.33,.41)*glow + vec3(1.,.96,.89)*glint + .34*iris*glow;
    diffuseColor.a += (delta.y>5. ? .19 : .48)*glint;
    #include <opaque_fragment>
   `)
  }
 }
 if(key==='VHayjpc'||key==='EHAmTpu'){
  mat.depthWrite=false
  mat.forceSinglePass=true
  mat.opacity=.09
 }
 if(key==='CdskNDi'){
  // Keep the LiDAR window black except for grazing reflections.
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float facing = abs(dot(normal,normalize(vViewPosition)));
    outgoingLight *= .018+.22*pow(1.-facing,3.);
    #include <opaque_fragment>
   `)
  }
 }
}

// The black insert at -10.672 mm masks the diffuser at -10.658 mm and
// the lens interiors. Resolve the overlap only within the optical wells.
export function opticalWells(mesh){
 const mat=mesh.material=mesh.material.clone()
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 insertMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ninsertMM=position*1000.;')
  shader.fragmentShader='varying vec3 insertMM;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(insertMM.z < -10.6){
    vec2 a = insertMM.xy-vec2(21.54,51.);
    float r = min(length(vec2(a.x,abs(a.y)-9.615)),length(insertMM.xy-vec2(3.43,51.)));
    if(r < 5.3 || distance(insertMM.xy, vec2(-22.08,61.17)) < 3.01)discard;
   }
  `)
 }
}

// Apple's iPhone 17 eSIM USDZ only supplies Lavender. Preserve its geometry,
// normal maps and glass. Match the other finishes to Apple's back-view photos.
export const backs={Lavender:0xeee3f3,Sage:0xc7d1ac,'Mist Blue':0xbbcbe2,White:0xf7f7f5,Black:0x353839}
const frame17=new Set(['SSCOTRO','GSJgRpZ','sWPfdEw','ttTjyns','lBQHEyA','qctyujh','QHnEMQT','ThlRTlI','BZMPiKc'])
const glass17=new Set(['KChxKES','NWVRqxS','botRksr','oKEipcl','EbFQbFE','TeFnKcO','kqZbamR'])
export function standardMaterials(model,swatches){
 const changed=new Map(),variants=new Map(),names=Object.keys(swatches)
 model.scene.traverse(mesh=>{
  if(!mesh.isMesh)return
  const source=mesh.material,key=source.name.slice(0,7)
  const metal=frame17.has(key)
  if(!metal&&!glass17.has(key)){
   studioMaterial(source)
   return
  }
  if(!variants.has(source)){
   const options={}
   for(const name of names){
    const material=source.clone()
    if(name!=='Lavender'){
     const tint=material.color.clone().set(metal?swatches[name]:backs[name])
     if(source.map){
      // Keep local shading in the texture without carrying over the purple hue.
      material.color.copy(tint)
      material.onBeforeCompile=shader=>{
       shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec4 sampleColor=texture2D(map,vMapUv);
        diffuseColor *= vec4(vec3(dot(sampleColor.rgb,vec3(.2126,.7152,.0722))/.86),sampleColor.a);
       `)
      }
     }else{
      const gain=source.color.g/(metal?.61:.79)
      material.color.copy(tint).multiplyScalar(gain)
     }
    }
    if(metal)satin(material,false)
    options[name]=material
   }
   variants.set(source,options)
  }
  changed.set(mesh,variants.get(source))
 })
 return {...model,names,changed}
}
