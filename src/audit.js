import {tr} from './i18n.js'
import {locate,flatten} from './models.js'

export const isCode=k=>/\.(json|mcmeta)$/.test(k)
const builtin=/^assets\/minecraft\/models\/builtin\//
export function textOf(p,k){
 if(!p)return ''
 return p.data[k]??(p.json(k)==null?'':JSON.stringify(p.json(k),null,2))
}
export function references(k,obj){
 const refs=new Set()
 if(!obj||typeof obj!=='object')return refs
 function add(v,dir='models'){
  if(typeof v!=='string'||!v||v.startsWith('#'))return
  const path=locate(v,dir)
  if(!builtin.test(path))refs.add(path)
 }
 if(k.includes('/models/')){
  add(obj.parent)
  for(const t of Object.values(obj.textures||{}))add(t?.sprite??t,'textures')
  if(Array.isArray(obj.elements))for(const e of obj.elements)for(const f of Object.values(e?.faces||{}))add(f?.texture,'textures')
  if(Array.isArray(obj.overrides))for(const o of obj.overrides)add(o?.model)
 }else if(/\/(blockstates|items)\//.test(k)){
  function walk(node,depth){
   if(!node||typeof node!=='object'||depth>50)return
   add(node.model);add(node.base)
   for(const v of Object.values(node))walk(v,depth+1)
  }
  walk(obj,0)
 }
 return refs
}
export function reverseIndex(p,get,edits={}){
 const edges=new Map()
 const keys=new Set([...Object.keys(p.data),...Object.keys(edits),...Object.keys(get.game?.data||{})])
 for(const k of keys){
  if(!k.includes('/models/')&&!k.includes('/items/')&&!k.includes('/blockstates/'))continue
  const obj=get(p,k)?.json(k)
  for(const ref of references(k,obj)){
   if(!edges.has(ref))edges.set(ref,[])
   edges.get(ref).push(k)
  }
 }
 return start=>{
  const paths=new Set([start])
  for(const k of paths)for(const next of edges.get(k)||[])paths.add(next)
  paths.delete(start);return [...paths]
 }
}
export function validateShape(k,obj){
 if(!obj||Array.isArray(obj)||typeof obj!=='object')return tr("Ожидается объект JSON")
 if(k==='pack.mcmeta'&&(!obj.pack||typeof obj.pack!=='object'))return tr("Нет объекта pack в метаданных")
 if(k.includes('/models/')){
  if(obj.parent!=null&&typeof obj.parent!=='string')return tr("parent должен быть строкой")
  if(obj.textures!=null&&(typeof obj.textures!=='object'||Array.isArray(obj.textures)))return tr("textures должен быть объектом")
  const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
  if(obj.elements!==undefined){
   if(!Array.isArray(obj.elements))return tr("elements должен быть массивом")
   for(const e of obj.elements){
    if(!vector(e?.from,3)||!vector(e?.to,3))return tr("В from и to нужны три координаты")
    for(const f of Object.values(e.faces||{}))if(typeof f?.texture!=='string'||f.uv&&!vector(f.uv,4))return tr("Проверьте texture и uv у грани")
   }
  }
  for(const pose of Object.values(obj.display||{}))for(const field of ['rotation','translation','scale'])
   if(pose?.[field]!==undefined&&!vector(pose[field],3))return tr("В display.")+field+(' '+tr("нужны три числа"))
 }
 if(k.includes('/blockstates/')&&!obj.variants&&!Array.isArray(obj.multipart))return tr("Нужны variants или multipart")
 if(k.includes('/items/')&&!obj.model)return tr("Нет поля model")
 if(k.endsWith('.png.mcmeta')&&obj.animation!==undefined)return animationError(obj.animation)
 return ''
}
export function animationError(a,dims){
 const pos=v=>Number.isSafeInteger(v)&&v>0
 if(!a||typeof a!=='object'||Array.isArray(a))return tr("Поле animation должно быть объектом")
 if(['width','height','frametime'].some(f=>a[f]!==undefined&&!pos(a[f])))return tr("Размеры и время кадра должны быть целыми и больше нуля")
 let count=Infinity
 if(dims){
  const [w,h]=dims,x=a.width??(a.height?w:Math.min(w,h)),y=a.height??(a.width?h:x)
  if(w%x||h%y||x>w||y>h)return tr("Размеры PNG не делятся на размер кадра")
  count=w/x*(h/y)
 }
 if(a.frames!==undefined&&(!Array.isArray(a.frames)||a.frames.some(f=>!pos((f?.index??f)+1)||(f?.index??f)>=count||f?.time!==undefined&&!pos(f.time))))return tr("Недопустимый номер или время кадра")
 return ''
}

export async function inspect({packs,game,get,edits},dimensions){
 const p=packs[0],problems=[],anims={},seen=new Set(),pending=[]
 const issue=(k,message,target='',warning=false)=>problems.push({k,message,target,warning})
 const keys=new Set([...Object.keys(p.data),...Object.keys(edits)])
 const linked=new Set()
 for(const k of Object.keys(edits))if(k.endsWith('.png')){
  for(const model of get.game?.links.get(k)||[])if(!keys.has(model)){keys.add(model);linked.add(model)}
 }
 for(const k of p.keys)if(/\/(models|blockstates|items)\/.+\.json$|\.png\.mcmeta$/.test(k))keys.add(k)
 for(const k of keys){
  const owner=get(p,k,linked.has(k))
  if(edits[k]&&!owner){issue(k,tr("Источник замены недоступен"));continue}
  if(!owner||!isCode(k)||!/^assets\/[^/]+\/(models|blockstates|items)\/.+\.json$|\.png\.mcmeta$|^pack\.mcmeta$/.test(k))continue
  const obj=owner.json(k)
  if(!obj){issue(k,tr("Не удалось прочитать JSON"));continue}
  const bad=validateShape(k,obj)
  if(bad){issue(k,bad);continue}
  for(const ref of references(k,obj)){
   if(!get(p,ref))issue(k,game?tr("Не найден ресурс"):tr("Нет в паке · проверьте с клиентом"),ref,!game||!ref.startsWith('assets/minecraft/'))
  }
  if(k.includes('/models/')){
   let next=k,chain=new Set(),vars={}
   while(next&&!chain.has(next)&&chain.size<64){
    chain.add(next)
    const model=get(p,next)?.json(next)
    vars={...model?.textures,...vars}
    next=typeof model?.parent==='string'?locate(model.parent,'models'):''
   }
   if(next&&!seen.has(next)){issue(k,tr("Цикл или слишком длинная цепочка parent"),next);seen.add(next)}
   for(const slot of Object.keys(vars)){
    let v='#'+slot,aliases=new Set()
    while(typeof v==='string'&&v.startsWith('#')&&!aliases.has(v)){aliases.add(v);v=vars[v.slice(1)]}
    if(aliases.has(v)){issue(k,tr("Цикл текстур #")+slot);break}
   }
   if(Object.hasOwn(edits,k)||Object.values(vars).some(t=>typeof t==='string'&&Object.hasOwn(edits,locate(t,'textures')))){
    for(const t of Object.values(vars)){
     if(typeof t!=='string'||t.startsWith('#'))continue
     const f=locate(t,'textures'),source=get(p,f,false)
     if(!source||source===owner||!packs.includes(source)||!get(source,k,false))continue
     const a=flatten(source,k,get),b=flatten(p,k,get)
     if(a.owner&&JSON.stringify(a.elements)!==JSON.stringify(b.elements)){issue(k,tr("У источника текстуры другая геометрия"),f,true);break}
    }
   }
  }
  if(k.endsWith('.png.mcmeta')&&obj.animation){
   const f=k.slice(0,-7),src=get(p,f)
   if(!src)issue(k,tr("Нет PNG для анимации"),f,!game)
   else {anims[f]=src.id;pending.push([k,f,obj.animation])}
  }
 }
 if(pending.length){
  const sizes=await dimensions(anims)
  for(const [k,f,a] of pending){
   const msg=sizes[f]?animationError(a,sizes[f]):tr("Не удалось прочитать размеры PNG")
   if(msg)issue(k,msg,f)
  }
 }
 return problems.sort((a,b)=>Number(a.warning)-Number(b.warning))
}
export function stackChanges(packs){
 const changes={},owners=new Map()
 for(const p of packs){
  for(const k of p.keys){
   if(!k.startsWith('assets/'))continue
   if(!owners.has(k))owners.set(k,[])
   owners.get(k).push(p)
   if(p!==packs[0])changes[k]=p.id
   if(k.endsWith('.png')&&!p.index.has(k+'.mcmeta')&&owners.has(k+'.mcmeta'))changes[k+'.mcmeta']=null
  }
 }
 return {changes,owners}
}
export function rebasePlan(base,next,edits,packs=[base,next]){
 const sig=(p,k)=>p.index.has(k)?p.crc[p.index.get(k)]+'-'+p.sizes[p.index.get(k)]:null
 const sources=new Map(packs.map(p=>[p.id,p]))
 return Object.entries(edits).map(([k,id])=>{
  const before=sig(base,k),after=sig(next,k)
  const identical=id===null?after===null:after!==null&&sources.has(id)&&sig(sources.get(id),k)===after
  return {k,id,identical,conflict:!identical&&before!==after,removed:before!==null&&after===null}
 })
}
export function isolate(model,texture,replacement){
 const obj=structuredClone(model)
 let found=false
 for(const [slot,t] of Object.entries(obj.textures||{})){
  if(typeof t==='string'&&!t.startsWith('#')&&locate(t,'textures')===texture){obj.textures[slot]=replacement;found=true}
 }
 for(const e of obj.elements||[])for(const f of Object.values(e.faces||{})){
  if(typeof f.texture==='string'&&!f.texture.startsWith('#')&&locate(f.texture,'textures')===texture){f.texture=replacement;found=true}
 }
 return found?obj:null
}
