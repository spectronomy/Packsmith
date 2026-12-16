import {tr,onLanguage} from './i18n.js'
export function prep(p){
 p.index=new Map(p.keys.map((k,i)=>[k,i]));
 p.parsed=new Map();
 p.links=new Map();
 p.image=k=>p.index.has(k)?'/png/'+p.id+'/'+p.index.get(k):'';
 p.json=k=>{
  if(!p.parsed.has(k)){
   try{p.parsed.set(k,JSON.parse(p.data[k]))}catch{p.parsed.set(k,null)}
  }
  return p.parsed.get(k)
 }
 for(let m of Object.keys(p.data))if(m.includes('/models/')&&m.endsWith('.json')){
  let obj=p.json(m)
  for(let t of Object.values(obj?.textures||{})){
   if(typeof t!=='string'||t.startsWith('#'))continue
   let k=locate(t,'textures'),links=p.links.get(k)||[]
   if(!links.includes(m))links.push(m)
   p.links.set(k,links)
  }
 }
 return p
}
// A texture drawn in Packsmith: edits[k]='paint:<id>', the PNG is served from /paint/<id>.png
const painted=new Map()
// generated models (edits[k]='paint:<id>' on a .json key): text kept here, loaded from /paint/<id>.json when a project opens
export const generated=new Map()
export function paintPack(id,k){
 const key=id+'|'+k,model=k.endsWith('.json')||k.endsWith('.mcmeta')
 if(!painted.has(key))painted.set(key,{id,get name(){return model?'Packsmith JSON':tr("Рисунок Packsmith")},path:'',vanilla:false,keys:[k],index:new Map([[k,0]]),sizes:[0],crc:[id],data:{},links:new Map(),json:x=>x===k&&model?generated.get(id.slice(6))??null:null,image:x=>x===k&&!model?'/paint/'+id.slice(6)+'.png':''})
 return painted.get(key)
}
// a model with its inherited elements and textures inlined, as pack p resolves it
export function flatten(p,m,get){
 let k=m,textures={},owner=null,ownerJson=null,seen=0
 while(k&&seen++<20){
  const j=get(p,k)?.json(k);if(!j)break
  textures={...j.textures,...textures}
  if(!owner&&Array.isArray(j.elements)){owner=k;ownerJson=j}
  k=typeof j.parent==='string'?locate(j.parent,'models'):''
 }
 return owner?{owner,elements:ownerJson.elements,json:{...ownerJson,textures}}:{owner:null}
}
// models that draw texture f, where pack S's geometry differs from what the main pack would use:
// S's texture is laid out for S's UVs, so the texture alone would land on the wrong faces
export function geometryFixes(S,main,f,get){
 const out=[],cands=new Set([...(S.links.get(f)||[]),...(get.game?.links.get(f)||[]),...(main.links.get(f)||[])])
 for(const m of cands){
  const j=get(S,m)?.json(m)
  if(!Object.values(j?.textures||{}).some(t=>typeof t==='string'&&!t.startsWith('#')&&locate(t,'textures')===f))continue
  const a=flatten(S,m,get),b=flatten(main,m,get)
  if(a.owner&&JSON.stringify(a.elements)!==JSON.stringify(b.elements))out.push({model:m,...a})
 }
 return out
}
export function lookup(packs,game,edits){
 const byId=new Map(packs.map(p=>[p.id,p]));
 const read=(p,k,base=true)=>{
  if(p===packs[0]&&Object.hasOwn(edits,k))return String(edits[k]).startsWith('paint:')?paintPack(edits[k],k):byId.get(edits[k])||(base&&game?.index.has(k)?game:null)
  if(p?.index.has(k))return p
  return base&&game?.index.has(k)?game:null
 }
 read.game=game;return read
}
export function locate(ref,dir){
 if(typeof ref!=='string')return '';
 let [ns,...rest]=ref.split(':');let path=rest.length?rest.join(':'):ns;
 return 'assets/'+(rest.length?ns:'minecraft')+'/'+dir+'/'+path+(dir==='textures'?'.png':'.json')
}
export const short=k=>String(k??"").split('/').pop().replace(/\.(json|png)$/,'')||''
export const textureKey=k=>k.replace(/\/models\/(block|item)\//,'/textures/$1/').replace('/blockstates/','/textures/block/').replace('/items/','/textures/item/').replace(/\.json$/,'.png')
export function describe(k){
 const [,ns,folder,...parts]=k.split('/');
 const first=parts[0],file=parts.join('/').replace(/\.[^.]+$/,'');
 let type='other',ref='',direct=false
 if(folder==='textures')type=['block','item','entity','gui','environment'].includes(first)?first:'other'
 if(folder==='blockstates')type='state'
 if(folder==='models'){type='model';direct=true}
 if(folder==='items')type='def'
 if(/\/(optifine|mcpatcher|citresewn|etf|emf|continuity)\//.test(k))type='mod'
 let item=type==='item'||type==='def'||(direct&&first==='item')||k.includes('/cit/')
 let block=type==='block'||type==='state'||(direct&&first==='block')
 let id=file.replace(/^(item|block)\//,'')
 ref=ns+':'+id
 return {type,item,block,ref,id,ns,direct}
}
const arr=x=>Array.isArray(x)?x:x?[x]:[]
function modern(node,out,depth=0){
 if(!node||typeof node!=='object'||depth>25)return
 if(typeof node.model==='string')out.push({model:node.model})
 if(typeof node.base==='string')out.push({model:node.base})
 for(const a of ['model','fallback','on_false','on_true','models','cases','entries'])for(const x of arr(node[a]))modern(x,out,depth+1)
}
export function resolve(p,k,get,variant=0,all=false){
 const d=describe(k),deps=new Set(),textures=new Set(),pieces=[],variants=[],issues=[];
 const png=k.endsWith('.png'), available=key=>get(p,key);
 function read(key){
  let src=available(key);if(!src)return null
  deps.add(key);return src.json(key)
 }
 function addTex(key){
  if(!key)return;
  textures.add(key)
  for(const a of [key,key+'.mcmeta',...['_n','_s','_e'].map(x=>key.replace(/\.png$/,x+'.png'))])if(available(a))deps.add(a)
 }
 if(png)addTex(k);else if(available(k))deps.add(k)
 let targets=[];
 if(d.direct)targets=[{key:k}]
 else if(d.block){
  let stateKey=locate(d.ref,'blockstates'),s=read(stateKey);
  if(s?.variants){
   let entries=Object.entries(s.variants).sort(([a],[b])=>score(b)-score(a))
   function score(x){return (x.match(/(=straight|=bottom|=north|=false|=lower|=single|=0\b)/g)||[]).length}
   for(const [name,val] of entries)for(const obj of arr(val))if(typeof obj?.model==="string")variants.push({name:name||tr("Обычный"),targets:[obj]})
  }
  if(Array.isArray(s?.multipart)){
   let combined=s.multipart.filter(m=>m&&(!m.when||/north|south|up/.test(JSON.stringify(m.when)))).map(m=>arr(m.apply)[0]).filter(Boolean)
   if(combined.length)variants.push({name:tr("Сборка"),targets:combined})
   for(const m of s.multipart)for(const a of arr(m?.apply))if(typeof a?.model==="string")variants.push({name:short(a.model),targets:[a]})
  }
  targets=all?variants.flatMap(v=>v.targets):variants[variant]?.targets||variants[0]?.targets||[]
  if(!targets.length)targets=[{key:locate(d.ns+':block/'+d.id,'models')}]
 }else if(d.item){
  const def=read(locate(d.ref,'items'))
  let opts=[]; modern(def?.model,opts)
  if(opts.length){
   opts=[...new Map(opts.map(a=>[a.model,a])).values()]
   opts.forEach(a=>variants.push({name:short(a.model),targets:[a]}))
   targets=all?opts:String(def?.model?.type).endsWith('composite')?opts:[opts[variant]||opts[0]]
  }else targets=[{key:locate(d.ns+':item/'+d.id,'models')}]
 }
 if(png&&d.block&&targets.length===1&&targets[0].key&&!available(targets[0].key)){
  let candidates=[...new Set([...(p?.links.get(k)||[]),...(get.game?.links.get(k)||[])])]
   .filter(m=>m.includes('/models/block/')&&available(m))
  const score=m=>{
   let a=short(k),b=short(m),i=0
   while(i<Math.min(a.length,b.length)&&a[i]===b[i])i++
   return i*4-b.length+(b.includes('top')===a.includes('top')?4:0)
  }
  candidates.sort((a,b)=>score(b)-score(a))
  if(candidates.length){
   targets=[{key:candidates[0]}]
   for(const a of candidates)variants.push({name:short(a),targets:[{key:a}]})
   if(!all&&variants[variant])targets=variants[variant].targets
  }
 }
 if(d.item&&targets.length===1){
  let base=targets[0],modelKey=base.key||locate(base.model,'models')
  let over=available(modelKey)?.json(modelKey)?.overrides
  if(Array.isArray(over)&&over.length){
   variants.length=0;variants.push({name:tr("Обычный"),targets:[base]})
   for(const a of over)if(a?.model)variants.push({name:short(a.model),targets:[a]})
   if(!all)targets=variants[variant]?.targets||[base]
  }
 }
 const seen=new Set()
 function model(key,chain=new Set()){
  if(chain.size>24||chain.has(key))return {}
  let m=read(key)
  if(!m)return {}
  chain.add(key)
  let parent=m.parent?model(locate(m.parent,'models'),chain):{}
  if(all)for(let ov of arr(m.overrides))if(ov?.model&&targets.length<4096)targets.push(ov)
  return {...parent,...m,textures:{...parent.textures,...m.textures},display:{...parent.display,...m.display}}
 }
 for(const target of targets){
  const key=target.key||locate(target.model,'models')
  if(!key||seen.has(key+'|'+target.x+'|'+target.y))continue
  seen.add(key+'|'+target.x+'|'+target.y)
  const m=model(key)
  const tex=ref=>{
   for(let i=0;i<32&&typeof ref==='string'&&ref.startsWith('#');i++)ref=m.textures?.[ref.slice(1)]
   if(ref?.sprite)ref=ref.sprite
   if(typeof ref!=='string'||ref.startsWith('#'))return ''
   return locate(ref,'textures')
  }
  for(const t of Object.keys(m.textures||{}))addTex(tex('#'+t))
  if(Array.isArray(m.elements)&&m.elements.length){
   for(const el of m.elements)for(const f of Object.values(el?.faces||{}))addTex(tex(f?.texture))
   pieces.push({m,tex,target,key})
  }else if(m.textures?.layer0){
   const layers=Object.keys(m.textures).filter(t=>/^layer\d+$/.test(t)).sort().map(t=>tex('#'+t))
   pieces.push({layers,m,target,key})
  }
 }
 if(!pieces.length&&png&&(d.block||d.item)){
  const side=k.replace(/_(side|top|bottom|front|end)\.png$/,'.png')
  let stem=available(side)?side:k;
  if(d.item)pieces.push({layers:[k],m:{}})
  else{
   let top=stem.replace('.png','_top.png'),bottom=stem.replace('.png','_bottom.png')
   let map={side:stem,up:available(top)?top:stem,down:available(bottom)?bottom:available(top)?top:stem}
   Object.values(map).forEach(addTex)
   pieces.push({m:{elements:[{from:[0,0,0],to:[16,16,16],faces:Object.fromEntries(['north','east','south','west','up','down'].map(f=>[f,{texture:map[f]||stem}]))}]},tex:x=>x,target:{}})
   issues.push(tr("Упрощённая форма"))
  }
 }
 let primary=png?k:[...textures].find(key=>available(key))||textureKey(k)
 if(png&&pieces.length&&pieces[0].key&&!pieces.some(part=>part.layers?.includes(k)||part.m.elements?.some(el=>Object.values(el?.faces||{}).some(f=>part.tex(f?.texture)===k))))issues.push(tr("Текстура вне выбранного варианта"))
 return {d,pieces,deps,textures,primary,variants,issues}
}
export function filesFor(p,key,get,full,variant=0){
 let result=new Set()
 if(full){
  let r=resolve(p,key,get,0,true)
  for(const k of r.deps)if(get(p,k,false))result.add(k)
  if(get(p,key,false))result.add(key)
  if(key.includes('/optifine/')||key.includes('/mcpatcher/')){
   let dir=key.slice(0,key.lastIndexOf('/')+1)
   for(let k of p.keys)if(k.startsWith(dir)&&!k.slice(dir.length).includes('/'))result.add(k)
  }
 }else{
  let k=key.endsWith('.png')?key:resolve(p,key,get,variant).primary
  if(get(p,k,false)){result.add(k);if(get(p,k+'.mcmeta',false))result.add(k+'.mcmeta')}
 }
 return result
}


// vanilla subcategories, matched by resource name; first matching rule wins, the rest is «Прочее»
const W='oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak|crimson|warped|bamboo|poplar'
export let subcategories
onLanguage(()=>{subcategories={
 item:[
  ['weapon',tr("Оружие"),/^(bow|crossbow|trident|mace|shield)(_|$)|sword|arrow|spear|wind_charge/],
  ['tool',tr("Инструменты"),/pickaxe|(^|_)axe$|shovel|(^|_)hoe$|shears|fishing_rod|flint_and_steel|^brush|spyglass|compass|recovery_compass|clock|^lead$|on_a_stick|bucket|bundle|goat_horn|totem/],
  ['armor',tr("Броня"),/helmet|chestplate|leggings|boots|horse_armor|wolf_armor|nautilus_armor|elytra|harness/],
  ['food',tr("Еда"),new RegExp('^(apple|golden_apple|enchanted_golden_apple|bread|cookie|cake|pumpkin_pie|melon_slice|sweet_berries|glow_berries|chorus_fruit|popped_chorus_fruit|dried_kelp|honey_bottle|rotten_flesh|spider_eye|carrot|golden_carrot|potato|baked_potato|poisonous_potato|beetroot|beetroot_soup|mushroom_stew|rabbit_stew|suspicious_stew|beef|porkchop|chicken|mutton|rabbit|cod|salmon|tropical_fish|pufferfish)$|^cooked_')],
  ['potion',tr("Зелья"),/potion|bottle|dragon_breath|glistering_melon|fermented_spider_eye|brewing/],
  ['egg',tr("Яйца призыва"),/spawn_egg/],
  ['disc',tr("Пластинки"),/music_disc|disc_fragment/],
  ['dye',tr("Красители"),/_dye$/],
  ['ride',tr("Транспорт"),/boat|minecart|saddle|_raft/],
  ['decor',tr("Блоки и декор"),/door|sign|candle|cushion|lantern|chain|banner_pattern|painting|item_frame|flower_pot|armor_stand|campfire|bell|cauldron|hopper|comparator|repeater/],
  ['paper',tr("Карты и книги"),/(^|_)map$|book|name_tag|firework/],
  ['material',tr("Материалы"),/ingot|nugget|_scrap|^(diamond|emerald|coal|charcoal|lapis_lazuli|quartz|redstone|stick|string|feather|leather|flint|paper|book|brick|nether_brick|sugar|wheat|egg|blue_egg|brown_egg|gunpowder|slime_ball|magma_cream|nether_star|ender_pearl|ender_eye|ghast_tear|clay_ball|honeycomb|shulker_shell|echo_shard|phantom_membrane|rabbit_hide|rabbit_foot|nautilus_shell|heart_of_the_sea|ink_sac|glow_ink_sac|glowstone_dust|breeze_rod|heavy_core|resin_clump|resin_brick|blaze_rod|blaze_powder|bone|bone_meal|amethyst_shard|prismarine_shard|prismarine_crystals|armadillo_scute|turtle_scute|trial_key|ominous_trial_key)$|^raw_|_seeds$|smithing_template|_sherd/],
 ],
 block:[
  ['wood',tr("Дерево"),new RegExp('^(stripped_)?('+W+')_(planks|log|wood|stem|hyphae|door|trapdoor|fence|sign|hanging|shelf|mosaic|block)|_planks')],
  ['ore',tr("Руды и минералы"),/_ore|ancient_debris|^raw_.+_block|^(diamond|emerald|gold|iron|copper|coal|lapis|redstone|netherite|amethyst)_block|amethyst|_bud$/],
  ['redstone',tr("Редстоун"),/redstone|repeater|comparator|piston|observer|dispenser|dropper|hopper|lever|button|pressure_plate|tripwire|daylight|^target|rail|tnt|note_block|jukebox|crafter|lightning_rod|copper_bulb|slime|honey_block/],
  ['light',tr("Свет"),/torch|lantern|lamp|glowstone|shroomlight|froglight|campfire|end_rod|beacon|^fire|soul_fire|^light$/],
  ['wool',tr("Шерсть и ковры"),/wool|carpet/],
  ['glass',tr("Стекло"),/glass/],
  ['color',tr("Цветные блоки"),/concrete|terracotta|candle|_bed|banner|shulker/],
  ['stone',tr("Камень и кирпич"),/stone|cobble|granite|diorite|andesite|deepslate|tuff|calcite|basalt|blackstone|brick|prismarine|purpur|quartz|obsidian|netherrack|bedrock|end_|polished_|smooth_|chiseled_|cut_|copper|resin/],
  ['nature',tr("Природа и растения"),/grass|dirt|sand|gravel|clay|mud|moss|snow|ice|podzol|mycelium|farmland|leaves|sapling|flower|tulip|rose|dandelion|poppy|orchid|allium|azure|oxeye|cornflower|lily|daisy|petals|fern|bush|vine|kelp|seagrass|coral|cactus|sugar_cane|pumpkin|melon|mushroom|fungus|roots|nylium|wart|wheat|carrots|potatoes|beetroots|berry|cocoa|dripleaf|spore|azalea|lichen|sculk|frogspawn|egg|hay|bamboo|torchflower|pitcher|eyeblossom|leaf_litter|firefly|grass|dried|creaking|sponge|bee|water|lava|magma|soul_soil|chorus|sprout|propagule|lilac|peony|pickle|shrub|icicle|sulfur/],
  ['use',tr("Функциональные"),/chest|barrel|furnace|smoker|crafting|table|anvil|grindstone|loom|stonecutter|cauldron|brewing|enchanting|lectern|composter|bell|bookshelf|beehive|pot|scaffolding|ladder|chain|bars|cobweb|spawner|vault|conduit|respawn|lodestone|bed|door|trapdoor|fence|sign|shelf/],
 ]
}})
// which subcategory list applies to a resource and where it falls in it
export function subcategory(d){
 const kind=d.item?'item':d.block?'block':''
 if(!kind||d.ns!=='minecraft')return null
 const id=d.id.split('/').pop().replace(/(_\d+|_overlay|_top|_bottom|_side|_front|_back|_inner|_outer|_end|_on|_off|_lit|_open|_stage\d*|_particle)+$/,'')
 return {kind,sub:subcategories[kind].find(r=>r[2].test(id))?.[0]||'other'}
}
// files that differ only by a trailing number (bow_pulling_0…2) share a group; heads list them in order
export function numberedGroups(keys){
 const by=new Map()
 for(const k of keys){const m=k.match(/^(.+)_(\d+)(\.[a-z]+)$/);if(m){const b=m[1]+m[3];if(!by.has(b))by.set(b,[]);by.get(b).push([+m[2],k])}}
 const groups=new Map()
 for(const list of by.values())if(list.length>1){list.sort((a,b)=>a[0]-b[0]);groups.set(list[0][1],list.map(x=>x[1]))}
 return groups
}
