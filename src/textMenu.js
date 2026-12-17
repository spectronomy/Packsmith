import {EditorView} from '@codemirror/view'
import {undo,redo,undoDepth,redoDepth,selectAll} from '@codemirror/commands'
import {tr} from './i18n.js'

const fields='textarea,input:is([type=text],[type=search],[type=number],[type=url],[type=email],[type=tel],:not([type])),[contenteditable=true]'
function selection(field,cm){
 if(cm)return cm.state.selection.ranges.filter(r=>!r.empty).map(r=>cm.state.sliceDoc(r.from,r.to)).join('\n')
 if(field.selectionStart!=null)return field.value.slice(field.selectionStart,field.selectionEnd)
 return window.getSelection().toString()
}

// Native DOM edits participate in the field's own undo history. CodeMirror keeps
// a separate document, so use transactions there instead of modifying its DOM.
export async function editText(action,field,cm,rpc){
 const selected=selection(field,cm)
 const state=cm?.state,start=field.selectionStart,end=field.selectionEnd
 const current=()=>field.isConnected&&document.activeElement===field&&
  (cm?cm.state===state:field.selectionStart===start&&field.selectionEnd===end&&selection(field,cm)===selected)
 if(action==='selectAll'){
  if(cm)selectAll(cm)
  else if(field.select)field.select()
  else document.execCommand('selectAll')
  return
 }
 if(action!=='copy'&&(field.readOnly||state?.readOnly))return
 if(action==='undo'||action==='redo'){
  if(cm)(action==='undo'?undo:redo)(cm)
  else document.execCommand(action)
  return
 }
 if(action==='copy'||action==='cut'){
  if(!selected)return
  await rpc('copy',{text:selected})
  if(action==='copy'||!current())return
 }
 if(!['cut','delete','paste'].includes(action))return
 const paste=action==='paste'
 if(!paste&&!selected)return
 const text=paste?await rpc('pasteText'):''
 if(!current()||paste&&!text)return
 if(cm)cm.dispatch({...state.replaceSelection(text),scrollIntoView:true,userEvent:paste?'input.paste':'delete.cut'})
 else document.execCommand(paste?'insertText':'delete',false,text)
}

export function setupTextMenu({icon,rpc,toast}){
 let menu,hot
 function close(){
  menu?.remove()
  menu=hot=null
 }
 // Keep focus and the selected range in the editor even when the menu is in
 // the top layer of a modal dialog or a searchable picker.
 document.addEventListener('pointerdown',e=>{
  if(menu?.contains(e.target)){e.stopImmediatePropagation();return}
  close()
 },true)
 document.addEventListener('keydown',e=>{
  if(!menu)return
  if(!['Escape','ArrowDown','ArrowUp','Enter'].includes(e.key)){close();return}
  e.preventDefault();e.stopImmediatePropagation()
  if(e.key==='Escape'){close();return}
  if(e.key==='Enter'){hot?.click();return}
  const items=[...menu.querySelectorAll('button:enabled')]
  const down=e.key==='ArrowDown'
  const i=hot?items.indexOf(hot):down?-1:0
  hot?.classList.remove('hot')
  hot=items[(i+(down?1:-1)+items.length)%items.length]
  hot?.classList.add('hot')
  hot?.scrollIntoView({block:'nearest'})
 },true)
 document.addEventListener('close',close,true)
 document.addEventListener('scroll',e=>{if(menu&&!menu.contains(e.target))close()},true)
 window.addEventListener('blur',close)
 window.addEventListener('resize',close)
 return e=>{
  const field=e.target.closest(fields)
  if(!field||field.disabled)return false
  close()
  field.focus({preventScroll:true})
  const cm=field.matches('.cm-content')?EditorView.findFromDOM(field):null
  const writable=!field.readOnly&&!cm?.state.readOnly
  const selected=!!selection(field,cm)
  const hasText=!!(cm?cm.state.doc.length:field.value??field.textContent)
  const rows=[
   ['undo','Undo2',tr("Отменить"),'Ctrl+Z',writable&&(cm?undoDepth(cm.state):document.queryCommandEnabled('undo'))],
   ['redo','Redo2',tr("Повторить"),'Ctrl+Y',writable&&(cm?redoDepth(cm.state):document.queryCommandEnabled('redo'))],
   null,
   ['cut','Scissors',tr("Вырезать"),'Ctrl+X',writable&&selected],
   ['copy','Copy',tr("Копировать"),'Ctrl+C',selected],
   ['paste','ClipboardPaste',tr("Вставить"),'Ctrl+V',writable],
   ['delete','Trash2',tr("Удалить"),'Del',writable&&selected],
   null,
   ['selectAll','SquareDashed',tr("Выделить всё"),'Ctrl+A',hasText]
  ]
  const panel=menu=document.createElement('div')
  panel.className='textMenu'
  panel.popover='manual'
  panel.setAttribute('role','menu')
  panel.setAttribute('aria-label',tr("Правка"))
  panel.innerHTML=rows.map(row=>{
   if(!row)return '<hr>'
   const [key,glyph,label,shortcut,enabled]=row
   return '<button type="button" role="menuitem" tabindex="-1" data-edit="'+key+'" '+(enabled?'':'disabled')+'>'+icon(glyph,15)+label+'<span class="space"></span><span class="small">'+shortcut+'</span></button>'
  }).join('')
  panel.onmousedown=ev=>ev.preventDefault()
  panel.onpointermove=()=>{hot?.classList.remove('hot');hot=null}
  panel.onclick=ev=>{
   ev.stopPropagation()
   const button=ev.target.closest('button:enabled')
   if(!button)return
   close()
   editText(button.dataset.edit,field,cm,rpc).catch(error=>toast(error.message))
  }
  ;(field.closest('dialog')||document.body).append(panel)
  panel.showPopover()
  const rect=field.getBoundingClientRect()
  const {clientX:x,clientY:y}=e
  panel.style.left=Math.max(5,Math.min(innerWidth-panel.offsetWidth-5,x||rect.left))+'px'
  panel.style.top=Math.max(5,Math.min(innerHeight-panel.offsetHeight-5,y||rect.bottom))+'px'
  return true
 }
}
