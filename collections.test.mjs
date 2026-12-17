import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describe} from './catalog.mjs'
import {indexCollections} from './collections.mjs'
import {indexCatalog} from './search.mjs'

const scenes=[33,34,35,36,37,38,39,41,42,43,44,45,46,51,52,53,54,55,56].map(id=>({id,name:'',photo:id<40,...describe(id)}))
const {cardId,cards}=indexCollections(scenes)
const search=indexCatalog(scenes)

test('Lighting variants share one photo card and all six poses share one device card',()=>{
 const all=cards(scenes)
 assert.deepEqual(all.map(s=>s.id),[33,34,36,38,42,52])
 assert.equal(cardId(35),34)
 assert.equal(cards(search('dark window').items)[0].selected.id,35)
 assert.equal(cardId(37),36)
 assert.deepEqual(cards(scenes,[37,36]).map(c=>c.selected.id),[37])
 assert.equal(cards(search('dark metal').items)[0].selected.id,37)
 assert.equal(cardId(39),38)
 assert.deepEqual(cards(scenes,[39,38]).map(c=>c.selected.id),[39])
 assert.equal(cards(search('daylight').items)[0].selected.id,39)
 for(const id of [42,52]){
  const item=all.find(s=>s.id===id)
  assert.equal(item.count,6)
  assert.equal(item.selected.id,id)
  assert.equal(cardId(id+4),id)
 }
})
test('An angle query selects that pose without hiding the other choices in the editor',()=>{
 const hits=cards(search('снизу').items)
 assert.equal(hits.length,2)
 assert.equal(hits[1].selected.id,56)
 assert.equal(hits[0].id,42)
 assert.equal(hits[0].count,6)
 assert.equal(hits[0].selected.id,46)
})
test('History and legacy saved poses only occupy one slot per device',()=>{
 const recent=cards(scenes,[34,45,33,42,46])
 assert.deepEqual(recent.map(s=>s.selected.id),[34,45,33])
 assert.deepEqual(cards(scenes,[41,42,43].map(cardId)).map(s=>s.id),[42])
 assert.deepEqual(cards(scenes,[]),[])
})
test('iPhone 17 finishes and poses do not match Pro devices',()=>{
 for(const term of ['lavender','sage','mist blue','white','black']){
  assert.deepEqual(cards(search('iphone 17 '+term).items).map(c=>c.id),[52])
 }
 assert.equal(cards(search('айфон 17 слева').items)[0].selected.id,51)
 assert.deepEqual(cards(search('iphone 17 pro').items),[])
 assert.deepEqual(cards(scenes,[52,45,51,42]).map(s=>s.selected.id),[52,45])
})
