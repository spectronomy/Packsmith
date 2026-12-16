import {filesFor,geometryFixes,lookup,locate} from './models.js'

// A plan is pure. Even auto-adjusted geometry is held in memory until the user applies it.
export function planTransfer({packs,game,edits,get,p,keys,full,exact,key,variant}){
 const main=packs[0],changes={},fixes=[],uses=new Map(),skipped=[]
 for(const k of keys){
  const group=exact?new Set(p.index.has(k)?[k]:[]):filesFor(p,k,get,full,k===key?variant:0)
  if(!group.size){skipped.push(k);continue}
  for(const f of group){
   uses.set(f,(uses.get(f)||0)+1)
   changes[f]=p.id
   if(!exact&&f.endsWith('.png')&&!p.index.has(f+'.mcmeta')&&get(main,f+'.mcmeta',false))changes[f+'.mcmeta']=main.index.has(f+'.mcmeta')?null:''
  }
 }
 if(!exact)for(const f of [...uses.keys()]){
  if(!f.endsWith('.png'))continue
  for(const fix of geometryFixes(p,main,f,get)){
   if(Object.hasOwn(changes,fix.model))continue
   if(fix.owner===fix.model&&get(p,fix.model,false)===p){changes[fix.model]=p.id;continue}
   fixes.push(fix);changes[fix.model]='pending'
   for(const t of Object.values(fix.json.textures||{}))if(typeof t==='string'&&!t.startsWith('#')){
    const tk=locate(t,'textures')
    if(get(p,tk,false)===p&&!get(main,tk)&&!Object.hasOwn(changes,tk))changes[tk]=p.id
   }
  }
 }
 const next={...edits}
 for(const [k,id] of Object.entries(changes)){
  if((Object.hasOwn(edits,k)?edits[k]:'')===id){delete changes[k];continue}
  if(id==='')delete next[k];else next[k]=id
 }
 const read=lookup(packs,game,next)
 const virtual=new Map(fixes.map(({model,json})=>[model,{id:'pending',json:k=>k===model?json:null}]))
 const after=(pack,k,base)=>pack===main&&virtual.has(k)?virtual.get(k):read(pack,k,base)
 after.game=game
 const shared=[...uses].filter(([k,n])=>n>1&&Object.hasOwn(changes,k))
 return {changes,after,fixes,skipped,shared,affected:affectedModels(main,game,edits,get,changes)}
}

// Follow references through inherited models, including ones already changed in the project.
function affectedModels(main,game,edits,get,changes){
 const reverse=new Map()
 const add=(file,k)=>{
  if(!reverse.has(file))reverse.set(file,new Set())
  reverse.get(file).add(k)
 }
 for(const k of new Set([...Object.keys(main.data),...Object.keys(game?.data||{}),...Object.keys(edits)])){
  if(!k.includes('/models/')||!k.endsWith('.json'))continue
  const j=get(main,k)?.json(k)
  if(typeof j?.parent==='string')add(locate(j.parent,'models'),k)
  for(const t of Object.values(j?.textures||{}))if(typeof t==='string'&&!t.startsWith('#'))add(locate(t,'textures'),k)
 }
 const queue=new Set(Object.keys(changes)),affected=[]
 for(const f of queue)for(const k of reverse.get(f)||[])if(!queue.has(k)){
  queue.add(k);affected.push(k)
 }
 return affected
}
