import test from 'node:test'
import assert from 'node:assert/strict'
import {prep,lookup,resolve,filesFor} from './models.js'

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

