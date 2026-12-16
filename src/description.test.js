import test from 'node:test'
import assert from 'node:assert/strict'
import {runs,component,metadata,html} from './description.js'

test('legacy formatting, reset and Cyrillic',()=>{
 const c=component(runs('§6§lСборка§r 1.21'))
 assert.deepEqual(c.extra,[{text:'Сборка',bold:true,color:'#ffaa00'},{text:' 1.21'}])
})
test('inherits styles and allows override',()=>{
 const r=runs({text:'A',bold:true,extra:[{text:'B',italic:true},{text:'C',bold:false}]})
 assert.equal(r[1].italic,true)
 assert.equal(r[1].bold,true)
 assert.equal(r[2].bold,false)
})
test('preserves metadata when untouched',()=>{
 const m={pack:{description:[{translate:'title'}],pack_format:15},filter:{block:[]}}
 assert.deepEqual(metadata(m,undefined,0),m)
})
test('changes only the intended metadata',()=>{
 const old={pack:{description:'x',pack_format:15,supported_formats:[15,55]},overlays:{entries:[{formats:[15,55],directory:'sample'}]}}
 const m=metadata(old,'тест',84)
 assert.deepEqual(m.pack,{description:'тест',min_format:84,max_format:84})
 assert.equal(old.pack.pack_format,15)
 assert.equal(m.overlays.entries[0].min_format,15)
 const classic=metadata(m,'',55)
 assert.deepEqual(classic.pack,{description:'',pack_format:55})
 assert.deepEqual(classic.overlays.entries[0].formats,{min_inclusive:15,max_inclusive:55})
})
test('escapes pasted or imported markup',()=>{
 const text=html({text:'<b>\n',bold:true,color:'" onload=bad'},s=>s.replaceAll('<','&lt;'))
 assert.equal(text,'<b>&lt;b><br></b>')
})
test('checks custom format',()=>{
 assert.throws(()=>metadata(null,'',-1))
 assert.throws(()=>metadata(null,'',12.5))
})

