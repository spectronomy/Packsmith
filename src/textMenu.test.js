import test from 'node:test'
import assert from 'node:assert/strict'
import {editText} from './textMenu.js'

function input(t,value='abc'){
 const field={value,isConnected:true,selectionStart:1,selectionEnd:2}
 const edits=[]
 globalThis.document={activeElement:field,execCommand:(action,_,text)=>edits.push([action,text])}
 t.after(()=>delete globalThis.document)
 return {field,edits,run:(cmd,rpc)=>editText(cmd,field,null,rpc)}
}

test('copy and cut use only the selected text and cut waits for successful copy',async t=>{
 const {edits,run}=input(t)
 const writes=[]
 const rpc=async (op,{text})=>{writes.push([op,text])}
 await run('copy',rpc)
 await assert.rejects(run('cut',async()=>{throw Error('busy')}),/busy/)
 assert.deepEqual(edits,[])
 await run('cut',rpc)
 assert.deepEqual(writes,[['copy','b'],['copy','b']])
 assert.deepEqual(edits,[['delete','']])
})

test('paste inserts plain text only, leaving the selection intact on empty clipboard or lost focus',async t=>{
 const {field,edits,run}=input(t)
 await run('paste',async()=>'')
 await run('paste',async()=>{field.selectionStart=0;return 'late'})
 await run('paste',async op=>{assert.equal(op,'pasteText');return '<b>Текст</b>'})
 await run('paste',async()=>{document.activeElement=null;return 'stale'})
 assert.deepEqual(edits,[['insertText','<b>Текст</b>']])
})

test('read-only fields allow copying and ignore edit commands',async t=>{
 const {field,edits,run}=input(t)
 field.readOnly=true
 for(const cmd of ['cut','delete','paste','undo','redo'])await run(cmd,()=>assert.fail(cmd))
 await run('copy',async(op,data)=>assert.equal(data.text,'b'))
 assert.deepEqual(edits,[])
})

test('JSON edits are transactions and never overwrite a newer document',async t=>{
 const {field,edits}=input(t)
 const state={selection:{ranges:[{from:0,to:2}]},sliceDoc:()=>'{}',replaceSelection:text=>({text})}
 const changes=[]
 const cm={state,dispatch:spec=>changes.push(spec)}
 await editText('paste',field,cm,async()=>'{"name":"Пак"}')
 await editText('cut',field,cm,async()=>{cm.state={...state}})
 assert.deepEqual(changes,[{text:'{"name":"Пак"}',userEvent:'input.paste',scrollIntoView:true}])
 assert.deepEqual(edits,[])
})
