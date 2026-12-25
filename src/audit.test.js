import test from 'node:test'
import assert from 'node:assert/strict'
import {prep,lookup,generated} from './models.js'
import {inspect,animationError,stackChanges,reverseIndex,rebasePlan,isolate,validateShape,textOf} from './audit.js'
import {setLanguage} from './i18n.js'
setLanguage('ru') // the checks below read Russian messages

const a='assets/minecraft/',m=a+'models/block/board.json',p=a+'models/block/parent.json',f=a+'textures/block/wood.png',s=a+'blockstates/board.json'
function pack(id,data={}){
 const keys=Object.keys(data),values=keys.map(k=>JSON.stringify(data[k]))
 return prep({id,keys,data:Object.fromEntries(keys.map((k,i)=>[k,values[i]])),sizes:values.map(x=>x.length),crc:values})
}
function audit(base,game=null,edits={},others=[]){
 const packs=[base,...others]
 return inspect({packs,game,get:lookup(packs,game,edits),edits},async()=>({[f]:[16,32]}))
}
test('references traverse inherited models and states including vanilla fallback',()=>{
 const base=pack('a',{[f]:1}),game=pack('g',{[p]:{textures:{a:'block/wood'}},[m]:{parent:'block/parent'},[s]:{variants:{'':{model:'block/board'}}}})
 assert.deepEqual(reverseIndex(base,lookup([base],game,{}))(f),[p,m,s])
})
test('cycles in both parent and variable chains are reported without recursion',async()=>{
 const base=pack('a',{[m]:{parent:'block/parent',textures:{one:'#two',two:'#one'}},[p]:{parent:'block/board'}})
 const rows=await audit(base)
 assert.ok(rows.some(x=>x.message.includes('parent')))
 assert.ok(rows.some(x=>x.message.includes('текстур')))
})
test('missing references distinguish an absent client and an absent resource',async()=>{
 const base=pack('a',{[m]:{parent:'block/parent'}})
 assert.equal((await audit(base))[0].warning,true)
 assert.equal((await audit(base,pack('g')))[0].warning,false)
 assert.deepEqual(await audit(base,pack('g',{[p]:{}})),[])
})
test('applying a generated JSON changes both the graph and diagnostics',async()=>{
 const base=pack('a',{[m]:{textures:{all:'block/missing'}},[f]:1}),edits={[m]:'paint:test'}
 generated.set('test',{textures:{all:'block/wood'}})
 const get=lookup([base],null,edits)
 assert.deepEqual(reverseIndex(base,get,edits)(f),[m])
 assert.equal(JSON.parse(textOf(get(base,m),m)).textures.all,'block/wood')
 assert.deepEqual(await audit(base,null,edits),[])
})
test('JSON shape errors and malformed vectors do not replace the live model',()=>{
 assert.ok(validateShape(m,{elements:[{from:[0],to:[16,16,16]}]}))
 assert.ok(validateShape(m,{display:{gui:{rotation:true}}}))
 assert.equal(validateShape(m,{parent:'block/cube_all'}),'')
})
test('animation timing, indices and dimensions are checked against PNG tiles',async()=>{
 assert.ok(animationError({frametime:0}))
 assert.ok(animationError({frames:[0,{index:2}]},[16,32]))
 assert.ok(animationError({frames:[{index:0,time:-1}]}))
 assert.ok(animationError({width:24,height:16},[16,16]))
 assert.equal(animationError({frames:[1,0]},[16,32]),'')
 const base=pack('b',{[f]:1,[f+'.mcmeta']:{animation:{frames:[0,1,2]}}})
 assert.equal((await audit(base))[0].target,f)
})
test('stack picks the top PNG and drops stale animation, excluding metadata',()=>{
 const base=pack('a',{[f]:1,[f+'.mcmeta']:{}}),upper=pack('b',{[f]:2,'pack.mcmeta':{}}),top=pack('c',{[f]:3})
 const {changes,owners}=stackChanges([base,upper,top])
 assert.deepEqual(changes,{[f]:'c',[f+'.mcmeta']:null})
 assert.deepEqual(owners.get(f),[base,upper,top])
})
test('rebase auto-matches identical transfers, unchanged and removed files',()=>{
 const base=pack('a',{[f]:1,[m]:1,[p]:1,[s]:1}),next=pack('b',{[f]:2,[m]:2,[p]:1}),other=pack('c',{[f]:2})
 const plan=rebasePlan(base,next,{[f]:'c',[m]:'paint:x',[p]:'paint:y',[s]:null},[base,next,other])
 assert.deepEqual(plan.filter(x=>x.conflict).map(x=>x.k),[m])
 assert.deepEqual(plan.filter(x=>x.identical).map(x=>x.k),[f,s])
})
test('isolation changes only matching texture slots in a new model',()=>{
 const model={textures:{top:'block/wood',side:'#top',other:'mod:block/wood'}}
 const copy=isolate(model,f,'block/custom')
 assert.equal(copy.textures.top,'block/custom')
 assert.equal(copy.textures.side,'#top')
 assert.equal(copy.textures.other,'mod:block/wood')
 assert.equal(model.textures.top,'block/wood')
 assert.equal(isolate(model,'unknown','block/custom'),null)
})
