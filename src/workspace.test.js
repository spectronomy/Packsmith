import test from 'node:test'
import assert from 'node:assert/strict'
import {folderIndex,visibleGroup,sessionSave} from './workspace.js'
import {lookup,prep,numberedGroups,resolve} from './models.js'
import {planTransfer} from './transfer.js'

const f='assets/demo/textures/block/board.png',animation=f+'.mcmeta'
const model='assets/demo/models/block/board.json',child='assets/demo/models/block/child.json'
const block={textures:{top:'demo:block/board'}}
function pack(id,data){
 return prep({id,path:id,keys:Object.keys(data),data:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]))})
}
function plan(base,source,keys,opts={}){
 const packs=[base,source],edits=opts.edits||{},game=opts.game
 return planTransfer({p:source,packs,keys,edits,game,get:lookup(packs,game,edits),...opts})
}
test('folder totals cover descendants and keep namespaces separate',()=>{
 const root=folderIndex([f,model,child,'assets/minecraft/textures/block/f.png','assets/demo/textures/blocks/f.png'])
 assert.equal(root.count,5)
 const demo=root.children.get('demo')
 assert.equal(demo.count,4)
 const node=demo.children.get('textures').children.get('block')
 assert.equal(node.path,'assets/demo/textures/block/')
 assert.equal(node.count,1)
})
test('opening a numbered group changes row scope, not the underlying files',()=>{
 const keys=[0,1,2].map(n=>f.replace('board','board_'+n))
 const groups=numberedGroups(keys)
 assert.deepEqual(visibleGroup(keys[0],groups,new Set()),keys)
 assert.deepEqual(visibleGroup(keys[0],groups,new Set(keys)),[keys[0]])
})
test('batch defaults to exact files, shows other models reached through parents',()=>{
 const base=pack('a',{[f]:1,[model]:block,[child]:{parent:'demo:block/board'}})
 const source=pack('b',{[f]:2,[animation]:{},[model]:block})
 const r=plan(base,source,[f,'assets/demo/missing.txt'],{exact:true})
 assert.deepEqual(r.changes,{[f]:'b'})
 assert.deepEqual(r.skipped,['assets/demo/missing.txt'])
 assert.deepEqual(r.affected,[model,child])
 assert.equal(r.after(base,f),source)
 assert.equal(base.json(f),1)
})
test('two linked models transfer one shared texture and one metadata file',()=>{
 const base=pack('a',{}),source=pack('b',{[f]:1,[animation]:{},[model]:block,[child]:block})
 const r=plan(base,source,[model,child],{full:true})
 assert.equal(Object.keys(r.changes).length,4)
 assert.deepEqual(r.shared.find(([k])=>k===f),[f,2])
 assert.deepEqual(r.shared.find(([k])=>k===animation),[animation,2])
})
test('preview removes stale animation without mutating the original edit map',()=>{
 const base=pack('a',{[f]:1,[animation]:{}}),source=pack('b',{[f]:2}),edits={}
 const r=plan(base,source,[f],{edits})
 assert.equal(r.changes[animation],null)
 assert.equal(r.after(base,animation,false),null)
 assert.deepEqual(edits,{})
 assert.equal(base.index.has(animation),true)
})
test('preview uses inline geometry and leaves shared template alone',()=>{
 const parent='assets/demo/models/block/template.json'
 const game=pack('game',{[model]:{...block,parent:'demo:block/template'},[parent]:{elements:[{from:[0,0,0]}]}})
 const base=pack('a',{[f]:1}),source=pack('b',{[f]:2,[parent]:{elements:[{from:[1,1,1]}]}})
 const r=plan(base,source,[f],{game})
 assert.equal(r.fixes.length,1)
 assert.equal(r.changes[model],'pending')
 assert.equal(r.after(base,parent),game)
 assert.deepEqual(resolve(base,model,r.after).pieces[0].m.elements[0].from,[1,1,1])
})
test('workspace keeps active project compatible with single-project files and preserves drafts',()=>{
 const state=(id,buffer)=>({packs:[pack(id,{})],favorites:new Set([f]),session:{active:0,tabs:[{dirty:true,buffer}]}})
 const spaces=[state('a','json'),state('b','png')]
 const r=JSON.parse(JSON.stringify(sessionSave(spaces,1)))
 assert.deepEqual(r.paths,['b'])
 assert.equal(r.workspace.index,1)
 assert.equal(r.workspace.others[0].session.tabs[0].buffer,'json')
 assert.equal(r.session.tabs[0].buffer,'png')
 assert.equal(sessionSave([spaces[0]],0).workspace,undefined)
})
test('empty active tab keeps the other project recoverable',()=>{
 const empty={packs:[],favorites:new Set()},other={...empty,packs:[pack('a',{})]}
 const r=sessionSave([empty,other],0)
 assert.equal(r.workspace.active,0)
 assert.equal(r.workspace.index,1)
 assert.equal(sessionSave([empty],0),null)
})
