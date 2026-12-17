// Device identities are separate from pose IDs and photo lighting pairs.
export const pro='iPhone 18 Pro',standard='iPhone 17'
export const finishes={
 [pro]:{Silver:'#d4d4d2',Black:'#262629',Glacier:'#a8b8ce',Burgundy:'#542a32'},
 // Apple product viewer, --finish-iphone-17-* swatches.
 [standard]:{Lavender:'#dfceea',Sage:'#a9b689','Mist Blue':'#96aed1',White:'#f5f5f5',Black:'#353839'}
}
export const initialFinishes=Object.fromEntries(Object.entries(finishes).map(([name,colors])=>[name,Object.keys(colors)[0]]))
export function previewFile(id,device,finish){
 const suffix=finish===initialFinishes[device]?'':'-'+finish.replaceAll(' ','')
 return 'assets/preview'+id+suffix+'.webp'
}
