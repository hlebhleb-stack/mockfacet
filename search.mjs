// Concept aliases and typo-tolerant matching, entirely local. Treat model numbers as exact.
const aliases={
 iphone:'айфон айфона айфоном айфоне айфоны ифон айфн aifon ayfon aiphone iphon',
 pro:'про', max:'макс', phone:'smartphone mobile handset смартфон смартфона смартфонов телефон телефона телефоном телефоны телефоне мобилка мобильный',
 scene:'scenes environment photo photos lifestyle real realistic фоном окружении окружение фото фотографии реалистичный реалистичное сцена сцены сцене сцену лайфстайл окружением',
 hand:'hands held holding handheld human people person руке рука руках руки руками рукой ладонях держат человек люди держит держу ладони',
 nohands:'handless',
 isolated:'transparent transparency png alpha cutout studio isolated clean device devices render frame hardware floating прозрачный прозрачном прозрачная прозрачным прозрачное прозрачности вырезанный чистый отдельно изолированный студийный рендер рамка парит девайс устройство девайсы',
 onehand:'одной одна одну single',twohands:'двумя две двух two обеих обоими обоих обе',
 shoulder:'плечо плеча плечом спины спиной',backlight:'backlit контровой контровым контровом контрового контровик контровое подсветка контражур',
 daylight:'день днем дневной дневная дневном дневное',gradient:'градиент градиентом градиентный',
 noir:'нуар night ночь ночной ночью',blackbg:'blackbg',
 silhouette:'силуэт силуэтом',dark:'black темный темная темном темное темным темноте темнота темно черный черном черным черная',
 soft:'softly мягкий мягком мягким мягкое рассеянный рассеянным рассеянном рассеянное',contrast:'контрастный контраст',
 blur:'blurry blurred bokeh размытый размытым размытие размытом боке',indoor:'interior indoors inside indoor помещении помещения комнате комната доме дома интерьер интерьере',
 silver:'серебристый серебряный серебро серебристого серебристом серебряном серебряное серебристое серебряная серебристая серебром серебряным серебра алюминий aluminum aluminium серебре',
 metal:'metallic steel металл металлический металле металла металлическом сталь стальной',
 lines:'blinds slats stripes striped ribbed bars жалюзи полосы полоски полосами полосатый ребристый ребрах ребристом линии линиями решетка решетке рейки рейках',
 flat:'lay lying tabletop table surface desk bench лежит лежачий лежащий стол столе поверхности поверхность скамейке сверху',
 abstract:'abstracted абстрактный абстрактном абстрактным абстрактное абстракция абстрактная абстракции',
 bright:'light белый белом белым светлый светлом светлая яркий ярким', minimal:'minimalist минимализм минималистичный нейтральный',
 window:'windows окно окна окне окном',glass:'стекло стекла стеклом стеклянный стеклянная стеклянного',
 frosted:'матовое матового матовым рифленое рифленого ребристое матовый матовом frosty',
 cool:'cold холодный холодное холодным холодном',winter:'зима зимой зимнее зимний зимнего',
 sun:'sunny sunlight sunshine солнечный солнечным солнечном солнечное солнце солнца солнцем лучи',
 warm:'теплый теплым теплом теплое золотой golden',shadow:'shadows тень тени тенями',
 touch:'typing interaction thumb finger tap tapping touching нажимает тыкает пальцем палец касается нажатие касание печатает',sitting:'сидя сидит коленях',
 front:'frontal фронтальный спереди анфас фронт фронтально прямо прямой передний',
 straight:'center centered upright ровно ровный ровная прямо прямой прямым центр центру вертикально',
 edge:'грань гранью торец торца ребро боковая боковой',side:'бок боку боком сбоку профиль',
 left:'leftward слева левый левую левая левой левее влево левом налево лево левого',
 right:'rightward справа правый правую правая правой правее вправо правом направо право правого',
 lean:'tilt tilted leaning наклон наклоном наклонный наклона наклонен наклоненный наклоненный',
 diagonal:'диагональ диагонали диагональный наискосок',angle:'angles angled углом угол угла',
 low:'снизу низко нижний низкий нижнего нижним',bottom:'below underneath низ нижняя разъем порт зарядка',
 perspective:'перспектива перспективе перспективой',
 detail:'macro crop cropped closeup zoom крупный крупно крупным крупного деталь детали макро верх верхняя обрезанный зум',
 full:'whole entire целиком полностью полный полная целый полностью'
}
const skip=new Set(('a an the by at in of from to on for with shot show find me i want please mockup mockups mock up design apple screen display background bg view looking like deviceframe lighted lighting shots image pictures picture photoshoot give could can where someone please of a some set '+
 'вариант варианты что нибудь вот это этот тот просто надо только я хочу мне покажи покажите подбери подберите сделай пожалуйста найти найди нужен нужна нужны нужно можно дай где как какой какойто для у от под по из с со на над за около и или в во к без фон фона фоне экран экране экрана экраном дисплей вид ракурс ракурса ракурсе мокап мокапы мокапа мокапов мокапом картинки мок мокапом освещение освещением освещении свет света светом свете план планом плана часть кадре кадр кадра типа сторону стороны стиле стиле').split(' '))
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/([a-zа-я])(\d)/g,'$1 $2').replace(/(\d)([a-zа-я])/g,'$1 $2').replace(/[^a-zа-я0-9]+/g,' ').trim()
const wordMap=new Map()
for(const [tag,words] of Object.entries(aliases))for(const word of [tag,...words.split(' ')])wordMap.set(word,tag)
const keys='qwertyuiop[]asdfghjkl;\'zxcvbnm,.',ru='йцукенгшщзхъфывапролджэячсмитьбю'
function swap(s){
 return [...s.toLowerCase()].map(c=>keys.includes(c)?ru[keys.indexOf(c)]:ru.includes(c)?keys[ru.indexOf(c)]:c).join('')
}
function parse(raw){
 const q=normalize(raw)
  .replace(/(?:черный фон|черным фоном|черном фоне|black background|black bg)/g,' blackbg scene ')
  .replace(/(?:темный фон|темным фоном|темном фоне|dark background)/g,' dark scene ')
  .replace(/(?:без (?:руки|рук|людей|человека)|(?:no|without) (?:a )?hands?)/g,' nohands ')
  .replace(/(?:без (?:заднего )?(?:фона|окружения)|на прозрачном фоне|прозрачным фоном|no (?:background|bg)|without (?:a )?(?:background|bg)|transparent background|cut out)/g,' isolated ')
  .replace(/(?:на (?:серебре|(?:серебристом |серебряном )?металле)|on (?:silver |brushed )?metal)/g,' flat metal ')
  .replace(/(?:снизу вверх|с нижнего ракурса|from below)/g,' low ')
  .replace(/(?:с наклоном влево|наклон влево)/g,' lean left ')
  .replace(/(?:с наклоном вправо|наклон вправо)/g,' lean right ')
  .replace(/(?:в полный рост|в полную величину|full (?:device|phone)|без обрезки)/g,' full ')
  .replace(/(?:в (?:двух|обеих) руках|двумя руками|two hands|both hands)/g,' twohands ')
  .replace(/(?:в одной руке|одной рукой|one hand)/g,' onehand ')
  .replace(/(?:из за плеча|over the shoulder)/g,' shoulder ')
  .replace(/(?:крупн[а-я]* план[а-я]*|верхн[а-я]* част[а-я]*|top detail|close up|zoomed in)/g,' detail ')
  .replace(/(?:без наклона|straight on|head on)/g,' straight ')
  .replace(/(?:только (?:телефон|айфон)|на белом фоне nohands)/g,' isolated ')
  .replace(/(?:back light|задняя подсветка)/g,' backlight ')
  .replace(/(?:ай фон|i phone|айфончик)/g,' iphone ')
 return [...new Set(q.trim().split(/\s+/).filter(w=>w&&!skip.has(w)))]
}
// One insertion/deletion/substitution or transposition. Digits never receive fuzzy matching.
function near(a,b){
 if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return false
 if(a.length>b.length)return near(b,a)
 let i=0
 while(a[i]===b[i]&&i<a.length)i++
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1)
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))
}
function intents(raw,words){
 const tokens=parse(raw)
 return tokens.map(t=>{
  const choices=new Map()
  if(wordMap.has(t))choices.set(wordMap.get(t),9)
  if(words.has(t))choices.set(words.get(t),10)
  if(!choices.size&&!/^\d+$/.test(t)){
   for(const [w,concept] of words){
    if(w.startsWith(t)&&t.length>=2)choices.set(concept,Math.max(6,choices.get(concept)||0))
    else if(near(t,w)&&!choices.has(concept))choices.set(concept,4)
   }
  }
  return choices
 })
}
export function indexCatalog(scenes){
 const words=new Map(wordMap)
 const records=scenes.map(sc=>{
  const text=normalize(sc.name+' '+sc.device).split(' ')
  const tags=new Set([...sc.tags,...text,sc.photo?'scene':'isolated'])
  if(!sc.photo){tags.add('detail');tags.add('full')}
  if(tags.has('iphone'))tags.add('phone')
  for(const w of tags)if(!words.has(w))words.set(w,w)
  return {sc,tags}
 })
 return raw=>{
  if(!raw.trim()||/^(?:мокап(?:ы|ов|а)?|mock[ -]?ups?)$/i.test(raw.trim()))return {items:scenes,detail:null}
  for(const candidate of [raw,swap(raw)]){
   const parts=intents(candidate,words)
   if(!parts.length)continue
   const detail=parts.some(t=>t.has('detail'))?true:parts.some(t=>t.has('full'))?false:null
   const items=[]
   for(const {sc,tags} of records){
    let score=0
    for(const choices of parts){
     let best=0
     for(const [tag,value] of choices)if(tags.has(tag))best=Math.max(best,value)
     if(!best){score=0;break}
     score+=best
    }
    if(score)items.push({sc,score})
   }
   if(items.length)return {items:items.sort((a,b)=>b.score-a.score).map(r=>r.sc),detail}
  }
  return {items:[],detail:null}
 }
}
