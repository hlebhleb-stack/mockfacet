// Searchable properties stay separate from the renderer. Never infer a device from a photo.
import {pro,standard,finishes} from './devices.mjs'
const descriptors={
 33:'backlight silhouette shoulder dark left onehand minimal soft contrast blur indoor',
 34:'frosted glass window right onehand soft cool shoulder bright blur indoor',
 35:'frosted glass window right onehand soft cool shoulder dark blur indoor',
 36:'silver metal lines shadow sun diagonal flat cool minimal contrast',
 37:'silver metal lines graphite dark shadow diagonal flat cool minimal contrast',
 38:'noir blackbg dark warm shadow soft contrast onehand left shoulder indoor minimal blur',
 39:'daylight bright gradient soft shadow onehand left shoulder indoor minimal blur',
 41:'left edge side angle',42:'front straight',43:'right edge side angle',
 44:'left lean diagonal angle',45:'right lean diagonal angle',46:'low bottom angle perspective'
}
export function describe(id){
 const device=id>=51&&id<=56?standard:pro
 const pose=device===standard?id-10:id
 if(!descriptors[pose])throw Error('Missing library metadata for '+id)
 const tags=descriptors[pose].split(' ')
 if(pose>=40)tags.push('metal','nohands',...Object.keys(finishes[device]).join(' ').toLowerCase().split(' '))
 else tags.push(id===36||id===37?'nohands':'hand')
 return {device,tags}
}
