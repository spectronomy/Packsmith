import test from 'node:test'
import assert from 'node:assert/strict'
import {themes,fonts,defaults,preference,themeOptions} from './appearance.js'
import {changelog} from './welcome.js'

const icon=()=>'<svg></svg>'
test('first launch uses the pixel font and preserves all explicit choices',()=>{
 assert.equal(preference(fonts,null,defaults.font),'all')
 assert.equal(preference(fonts,'missing',defaults.font),'all')
 for(const v of ['all','head','sans'])assert.equal(preference(fonts,v,defaults.font),v)
})
test('seven GUI previews include near-black with one active thumbnail',()=>{
 const keys=['dark','light','deepslate','forest','nether','end','black']
 assert.deepEqual(Object.keys(themes),keys)
 for(const key of keys){
  const html=themeOptions(key,icon)
  assert.equal(html.match(/aria-pressed="true"/g).length,1)
  assert.ok(html.includes('data-v="'+key+'" class="theme" aria-pressed="true"'))
  assert.equal(html.match(/class="swatch"/g).length,7)
 }
})
test('black is near-black and all workspace surfaces are darker than dark',()=>{
 for(const key of ['bg','rail','panel','stage']){
  const rgb=color=>color.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16))
  const dark=rgb(themes.dark[key])
  assert.ok(rgb(themes.black[key]).every((c,i)=>c>0&&c<dark[i]))
 }
})

test('text and action colors remain readable on panel backgrounds',()=>{
 function luminance(hex){
  return hex.slice(1).match(/../g).reduce((sum,pair,i)=>{
   const c=parseInt(pair,16)/255
   return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
  },0)
 }
 for(const [key,p] of Object.entries(themes)){
  for(const name of ['ink','link','detail']){
   const a=luminance(p.panel),b=luminance(p[name])
   assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,key+' '+name)
  }
 }
})
test('each version starts collapsed and the current release is identified once',()=>{
 const html=changelog(String,{app:'0.8.2'},icon)
 assert.equal(html.match(/<summary>/g).length,19)
 assert.doesNotMatch(html,/<details[^>]*\bopen\b/)
 assert.equal(html.match(/class="installed"/g).length,1)
 assert.match(html,/<details class="currentRelease"><summary><span class="releaseVersion">0\.8\.2<\/span>/)
})
