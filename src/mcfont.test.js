import test from 'node:test'
import assert from 'node:assert/strict'
import {glyphs,ttf} from './mcfont.js'
import {flood} from './paint.js'

// 2×1 sheet of 8×8 cells: 'A' is a 3-wide L shape, 'B' is empty
function sheet(){
 const data=new Uint8ClampedArray(16*8*4),on=(x,y)=>{data[(y*16+x)*4+3]=255}
 for(let y=0;y<7;y++)on(0,y)
 on(1,6);on(2,6)
 return {chars:['AB'],ascent:7,width:16,heightPx:8,data}
}

test('glyph widths and merged rectangles follow the bitmap', ()=>{
 const g=glyphs([sheet()])
 assert.equal(g.get(65).advance,4)
 assert.deepEqual(g.get(65).rects,[[0,0,1,6],[0,6,3,7]])
 assert.equal(g.get(66).advance,1)
 assert.equal(g.get(32).advance,4)
})

test('sheets with scaled cells are skipped', ()=>{
 assert.equal(glyphs([{...sheet(),height:12}]).has(65),false)
})

test('ttf has a valid table directory and checksum', ()=>{
 const buf=ttf(glyphs([sheet()])),v=new DataView(buf),n=v.getUint16(4)
 assert.equal(v.getUint32(0),0x00010000)
 const tags=[];for(let i=0;i<n;i++){const o=12+16*i;tags.push(String.fromCharCode(...new Uint8Array(buf,o,4)));assert.ok(v.getUint32(o+8)+v.getUint32(o+12)<=buf.byteLength)}
 assert.deepEqual(tags,['OS/2','cmap','glyf','head','hhea','hmtx','loca','maxp','name','post'])
 let s=0;for(let i=0;i<buf.byteLength;i+=4)s=(s+v.getUint32(i))>>>0
 assert.equal(s,0xB1B0AFBA)
})

test('flood fill stops at other colours', ()=>{
 const d=new Uint8ClampedArray(3*1*4);d.set([9,9,9,255],4)
 assert.equal(flood(d,3,1,0,0,[1,2,3,255]),1)
 assert.deepEqual([...d.slice(0,4)],[1,2,3,255])
 assert.deepEqual([...d.slice(8,12)],[0,0,0,0])
})
