import test from 'node:test'
import assert from 'node:assert/strict'
import {prep,lookup,resolve,filesFor,geometryFixes} from './models.js'

const block='assets/example/models/block/a.json'
const parent='assets/example/models/block/cube.json'
const tex='assets/example/textures/block/a.png'
const animation=tex+'.mcmeta'
const state='assets/example/blockstates/a.json'
function pack(id,data){
 return prep({id,keys:Object.keys(data),data:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]))})
}
const base=pack('base',{[tex]:'png'})
const donor=pack('donor',{[block]:{parent:'example:block/cube',textures:{all:'example:block/a'}},[tex]:'png',[animation]:{animation:{frametime:3}}})
const game=pack('game',{[state]:{variants:{'':{model:'example:block/a'}}},[parent]:{elements:[{from:[0,0,0],to:[16,16,16],faces:{up:{texture:'#all'}}}]}})
const get=lookup([base,donor],game,{})
test('resolve inherited faces from client',()=>{
 let m=resolve(donor,state,get)
 assert.equal(m.pieces[0].tex('#all'),tex)
 assert.equal(m.pieces[0].m.elements.length,1)
})
test('copy own dependencies only',()=>{
 assert.deepEqual(filesFor(donor,state,get,true),new Set([block,tex,animation]))
 assert.deepEqual(filesFor(donor,tex,get,false),new Set([tex,animation]))
})
test('overlay keeps originals intact',()=>{
 let edits=lookup([base,donor],game,{[tex]:donor.id})
 assert.equal(edits(base,tex),donor)
 assert.equal(get(base,tex),base)
 assert.equal(get(base,parent,false),null)
})
test('malformed parent cycles terminate',()=>{
 let cyclic=pack('loop',{[parent]:{parent:'example:block/cube'}})
 assert.equal(resolve(cyclic,parent,lookup([cyclic],null,{})).pieces.length,0)
})

test('texture from a pack with its own shared template brings that geometry, inlined per model',()=>{
 const t='assets/minecraft/models/block/template_sign.json',m='assets/minecraft/models/block/oak_sign.json',f='assets/minecraft/textures/block/oak_sign.png'
 const g=pack('g',{[t]:{parent:'block/block',elements:[{from:[0,0,0],to:[16,8,2],faces:{north:{uv:[0,0,12,6],texture:'#all'}}}]},[m]:{parent:'minecraft:block/template_sign',textures:{all:'minecraft:block/oak_sign'}},[f]:'png'})
 const main=pack('main',{[f]:'png'}),src=pack('src',{[f]:'png',[t]:{parent:'block/block',elements:[{from:[0,0,0],to:[16,8,2],faces:{north:{uv:[0,0,16,8],texture:'#all'}}}]}})
 const get=lookup([main,src],g,{})
 const [fix,...rest]=geometryFixes(src,main,f,get)
 assert.equal(rest.length,0)
 assert.equal(fix.model,m)
 assert.equal(fix.owner,t)
 assert.deepEqual(fix.json.elements[0].faces.north.uv,[0,0,16,8])
 assert.equal(fix.json.textures.all,'minecraft:block/oak_sign')
 assert.equal(fix.json.parent,'block/block')
 assert.equal(geometryFixes(main,main,f,get).length,0)
})
