import test from 'node:test'
import assert from 'node:assert/strict'
import {mergePlan,comparePack,packSection} from './packMerge.js'
import {prep,lookup} from './models.js'
import {modelContent,safeAssetPath} from './newAssets.js'
import {folderIndex} from './workspace.js'
import {releaseLines,latestNotes} from './welcome.js'
import {setLanguage} from './i18n.js'
setLanguage('ru') // the checks below read Russian messages

const sword='assets/minecraft/textures/item/iron_sword.png',anim=sword+'.mcmeta'
const block='assets/minecraft/textures/block/stone.png',sound='assets/mod/sounds/hit.ogg'
const make=(id,files)=>prep({id,keys:Object.keys(files),crc:Object.values(files),sizes:Object.values(files).map(()=>128),data:{}})
function scenario(before,source,edits={}){
 const a=make('base',before),b=make('from',source),third=make('unused',{[block]:7})
 const groups=comparePack(b,a,lookup([a,b,third],make('vanilla',{[sword]:3}),edits),edits)
 return opts=>mergePlan(groups,b,opts)
}
test('whole source includes mod assets and ignores same files, metadata, icon and other packs',()=>{
 const plan=scenario({[block]:1,[sound]:4},{[sword]:3,[block]:1,[sound]:2,'pack.png':3,'pack.mcmeta':2,'README.md':8})
 const result=plan()
 assert.deepEqual(result.changes,{[sword]:'from',[sound]:'from'})
 assert.deepEqual([result.add,result.replace,result.same],[1,1,1])
 assert.deepEqual(plan({mode:'add'}).changes,{[sword]:'from'})
 assert.deepEqual(plan({mode:'replace'}).changes,{[sound]:'from'})
})
test('selected category, per-file exceptions and protection work on the effective project',()=>{
 const plan=scenario({[block]:1},{[sword]:3,[sound]:8,[block]:7},{[block]:'unused',[sword]:'paint:abcd'})
 assert.equal(plan().protectedCount,1)
 assert.equal(plan().same,1)
 assert.deepEqual(plan({keep:false,sections:new Set(['weapon'])}).changes,{[sword]:'from'})
 assert.deepEqual(plan({excluded:new Set([sound])}).changes,{})
 assert.equal(packSection('assets/custom/models/item/diamond_helmet.json'),'armor')
 assert.equal(packSection('assets/custom/items/diamond_sword.json'),'weapon')
 assert.equal(packSection('assets/custom/textures/gui/inventory.png'),'gui')
})
test('animated textures travel together, stale metadata is removed only for selected replacements',()=>{
 const plan=scenario({[sword]:1,[anim]:2},{[sword]:3})
 assert.deepEqual(plan().changes,{[sword]:'from',[anim]:null})
 assert.deepEqual(plan({mode:'add'}).changes,{})
 assert.deepEqual(plan({excluded:new Set([sword])}).changes,{})
 const animated=scenario({[sword]:1},{[sword]:3,[anim]:2})
 assert.deepEqual(animated({mode:'replace'}).changes,{[sword]:'from',[anim]:'from'})
 assert.deepEqual(animated({mode:'add'}).changes,{})
 assert.deepEqual(scenario({[sword]:1,[anim]:2},{[sword]:1})().changes,{[anim]:null})
})
test('asset paths reject traversal, device names, mixed case and empty segments',()=>{
 for(const bad of ['../test','assets/../../escape','assets/aux/item','assets/test/File','assets/xx/.','assets/minecraft//empty'])assert.equal(safeAssetPath(bad),false,bad)
 assert.equal(safeAssetPath('assets/my_mod/textures/item/my-blade.png'),true)
 assert.deepEqual(modelContent('cube','x:block/y'),{parent:'minecraft:block/cube_all',textures:{all:'x:block/y'}})
 assert.equal(modelContent('hand','x:item/z').textures.layer0,'x:item/z')
})
test('empty directories are visible without inflating the file count',()=>{
 const root=folderIndex([sword],['assets/minecraft/extra/'])
 assert.equal(root.count,1)
 assert.equal(root.children.get('minecraft').children.get('extra').count,0)
})
test('update panel renders current features offline and prefers localized release notes',()=>{
 const notes='## Что нового\n- Свои паки\n## What’s new\n- **New packs**\n## Windows x64\n[EXE](url)'
 assert.deepEqual(releaseLines(notes,'en'),['New packs'])
 assert.deepEqual(releaseLines(notes,'ru'),['Свои паки'])
 assert.match(latestNotes(String,()=>'', '0.7.0','','ru'),/Перенос целого пака/)
 assert.match(latestNotes(String,()=>'', '99.0.0',notes,'en'),/New packs/)
})
