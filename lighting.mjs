// Clockwise from the top of the frame. The original studio key is upper left.
export const studioAngle=315
export const lightTurn=(angle=studioAngle)=>(angle-studioAngle)*Math.PI/180

const pairs=[
 {cover:34,dark:35,light:34,key:'mockups/window-lighting'},
 {cover:36,dark:37,light:36,key:'mockups/lines-lighting'},
 {cover:38,dark:38,light:39,key:'mockups/lighting'}
]
export const lightingFor=id=>pairs.find(p=>p.dark===id||p.light===id)
export const baseId=id=>lightingFor(id)?.cover??id
export function initialLighting(start){
 const choices={}
 for(const {cover,key,dark,light} of pairs){
  let id=cover
  try{id=Number(localStorage.getItem(key))}catch{}
  choices[cover]=baseId(start?.id)===cover?start.id:id===dark||id===light?id:cover
 }
 return choices
}
