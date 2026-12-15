import {test} from 'node:test'
import assert from 'node:assert/strict'
import {describe} from './catalog.mjs'
import {indexCatalog} from './search.mjs'

const ids=[33,34,36,38,39,41,42,43,44,45,46]
const find=indexCatalog(ids.map(id=>({id,name:'',photo:id<40,...describe(id)})))
for(const [query,expected] of [
 ['айфон 18 про в руке у окна',[34]],['нажимает на экран',[]],['touching screen',[]],
 ['на серебристом металле',[36]],['сцена без рук',[36]],['на металле',[36]],['тени от жалюзи',[36]],
 ['в руке на тёмном фоне',[33,38]],['after dark',[]],['winter sun',[]],['in hand',[33,34,38,39]],['дневной свет',[39]],
 ['айфон в руке на чёрном фоне',[38]],['noir',[38]],['black background',[38]],
 ['айфон без фона',[41,42,43,44,45,46]],['ipohne 18 pro',ids],['фйащт 18 зкщ',ids],
 ['iphone 17 pro',[]],['iphone 18 pro max',[]],['iphone18pro',ids]
])test(query,()=>assert.deepEqual(find(query).items.map(s=>s.id),expected))
test('legacy crop searches still find the full device',()=>{
 assert.deepEqual(find('крупный план спереди').items.map(s=>s.id),[42])
 assert.deepEqual(find('full device').items.map(s=>s.id),ids.slice(5))
})
for(const [query,expected] of [
 ['мокапы',ids],['Mockups',ids],['айфон с прозрачным фоном',ids.slice(5)],
 ['левый бок',[41]],['правый бок',[43]],['в правой руке',[34]],['iphone 1',[]]
])test(query,()=>assert.deepEqual(find(query).items.map(s=>s.id),expected))
