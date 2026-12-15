// Scene IDs remain stable for links and exports. A device has one catalog ID
// (its front view) and any number of individual, searchable render angles.
import {baseId} from './lighting.mjs'
export function indexCollections(scenes){
 const groups=new Map(),byId=new Map()
 for(const scene of scenes){
  const key=scene.photo?baseId(scene.id):scene.device
  if(!groups.has(key))groups.set(key,{cover:scene,angles:[]})
  const group=groups.get(key)
  if(scene.tags.includes('front'))group.cover=scene
  group.angles.push(scene)
  byId.set(scene.id,group)
 }
 const cardId=id=>byId.get(id)?.cover.id
 function cards(matches,order=null){
  const matched=new Map()
  for(const scene of matches){
   const id=cardId(scene.id)
   if(!matched.has(id))matched.set(id,[])
   matched.get(id).push(scene)
  }
  const result=[]
  // Order can include several saved angles from before grouping was introduced.
  for(const original of order??matched.keys()){
   const id=cardId(original),hits=matched.get(id)
   if(!hits)continue
   matched.delete(id)
   const {cover,angles}=byId.get(id)
   const selected=hits.find(s=>s.id===original)??hits.find(s=>s===cover)??hits[0]
   result.push({id,selected,count:angles.length,photo:selected.photo})
  }
  return result
 }
 return {cardId,cards}
}
