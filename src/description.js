import {tr} from './i18n.js'
export const palette={
 black:'#000000',dark_blue:'#0000aa',dark_green:'#00aa00',dark_aqua:'#00aaaa',dark_red:'#aa0000',dark_purple:'#aa00aa',gold:'#ffaa00',gray:'#aaaaaa',
 dark_gray:'#555555',blue:'#5555ff',green:'#55ff55',aqua:'#55ffff',red:'#ff5555',light_purple:'#ff55ff',yellow:'#ffff55',white:'#ffffff'
}
const flags=['bold','italic','underlined','strikethrough']
export function runs(value){
 const out=[]
 function convert(n,inherited={},depth=0){
  if(n==null||depth>32)return inherited
  if(Array.isArray(n)){
   const parent=convert(n[0],inherited,depth+1)
   for(let it of n.slice(1))convert(it,parent,depth+1)
   return inherited
  }
  let style={...inherited}
  if(typeof n==='object'){
   if(n.color)style.color=palette[n.color]||(/^#[a-f0-9]{6}$/i.test(n.color)?n.color:undefined)
   for(const flag of flags)if(n[flag]!=null)style[flag]=n[flag]===true
  }
  const text=String(typeof n==='object'?n.text??n.fallback??n.translate??'':n)
  let paint={...style}
  for(const s of text.split(/(§[a-f0-9klmnor])/gi)){
   if(!s)continue
   if(/^§[a-f0-9klmnor]$/i.test(s)){
    const c=s[1].toLowerCase(),i=parseInt(c,16)
    if(c==='r')paint={...style}
    else if(!isNaN(i))paint={color:Object.values(palette)[i]}
    else if(c!=='k')paint[({l:'bold',m:'strikethrough',n:'underlined',o:'italic'})[c]]=true
   }else out.push({text:s,...paint})
  }
  if(Array.isArray(n.extra))for(let child of n.extra)convert(child,style,depth+1)
  return style
 }
 convert(value)
 return out
}
export function html(value,esc){
 return runs(value).map(r=>{
  let t=esc(r.text).replace(/\r?\n/g,'<br>')
  for(const [attr,tag] of Object.entries({bold:'b',italic:'i',underlined:'u',strikethrough:'s'}))if(r[attr])t='<'+tag+'>'+t+'</'+tag+'>'
  return /^#[a-f0-9]{6}$/i.test(r.color)?'<font color="'+r.color+'">'+t+'</font>':t
 }).join('')
}
export function component(parts){
 const result=[]
 let previous
 for(const {text,...format} of parts){
  if(!text)continue
  let signature=JSON.stringify(format)
  if(previous===signature)result.at(-1).text+=text
  else result.push({text,...format})
  previous=signature
 }
 if(!result.length)return ''
 if(result.length===1&&Object.keys(result[0]).length===1)return result[0].text
 return {text:'',extra:result}
}
export function metadata(original,description,format,missing=false){
 const m=structuredClone(original||{pack:{}})
 if(!m.pack||typeof m.pack!=='object')throw Error(tr("Не удалось прочитать pack.mcmeta"))
 if(description!==undefined)m.pack.description=description
 if(missing&&description===undefined)m.pack.description='Packsmith'
 if(format){
  const n=Number(format)
  if(!Number.isInteger(n)||n<1||n>99999)throw Error(tr("Укажите целый номер формата"))
  const modern=n>=65
  delete m.pack.supported_formats
  if(modern){delete m.pack.pack_format;m.pack.min_format=n;m.pack.max_format=n}
  else {m.pack.pack_format=n;delete m.pack.min_format;delete m.pack.max_format}
  for(const entry of m.overlays?.entries||[]){
   if(modern&&entry.formats!=null){
    const val=entry.formats
    entry.min_format=val.min_inclusive??val[0]??val
    entry.max_format=val.max_inclusive??val[1]??val
    delete entry.formats
   }else if(!modern&&entry.min_format!=null){
    const major=f=>Array.isArray(f)?f[0]:f
    entry.formats={min_inclusive:major(entry.min_format),max_inclusive:major(entry.max_format)}
    delete entry.min_format;delete entry.max_format
   }
  }
 }
 return m
}
function readEditor(el){
 const parts=[]
 function visit(node,extra={}){
  if(node.nodeType===3){
   if(!node.nodeValue)return
   const style=getComputedStyle(node.parentElement)
   let r={text:node.nodeValue,...extra}
   if(+style.fontWeight>=600)r.bold=true
   if(style.fontStyle==='italic')r.italic=true
   const rgb=style.color.match(/\d+/g)
   if(rgb&&style.color!==getComputedStyle(el).color)r.color='#'+rgb.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join('')
   parts.push(r);return
  }
  if(node.nodeType!==1)return
  if(node.nodeName==='BR'){parts.push({text:'\n'});return}
  const decor=getComputedStyle(node).textDecorationLine
  let next={...extra}
  if(decor.includes('underline'))next.underlined=true
  if(decor.includes('line-through'))next.strikethrough=true
  if(node!==el&&(node.tagName==='DIV'||node.tagName==='P')&&node.previousSibling)parts.push({text:'\n'})
  for(let child of node.childNodes)visit(child,next)
 }
 visit(el)
 if(parts.at(-1)?.text==='\n'&&el.lastChild?.nodeName==='BR')parts.pop()
 return component(parts)
}
export function buildExport(pack,draft,info,game,icon,esc,options,dirty,mixed,form=null){
 const original=pack.json('pack.mcmeta')?.pack?.description
 const value=draft.description??original??''
 const formats=new Map()
 for(const v of info.versions)if(info.formats[v])formats.set(v,info.formats[v])
 const choices=form?.choices||[['',tr("Исходный")+(pack.format?' · '+pack.format:'')],...[...formats].map(([v,f])=>[v,'Java '+v+' · '+f]),['manual',tr("Ввести номер…")]]
 const tool=(cmd,ic,title)=>'<button type="button" class="fmt" data-fmt="'+cmd+'" title="'+title+'" aria-label="'+title+'">'+icon(ic,16)+'</button>'
 const colorNames=[tr("Чёрный"),tr("Тёмно-синий"),tr("Тёмно-зелёный"),tr("Бирюзовый"),tr("Тёмно-красный"),tr("Фиолетовый"),tr("Золотой"),tr("Серый"),tr("Тёмно-серый"),tr("Синий"),tr("Зелёный"),tr("Голубой"),tr("Красный"),tr("Розовый"),tr("Жёлтый"),tr("Белый")]
 return '<div id="exportBody" class="'+(form?'packForm':'')+'">'+
 '<div class="packPreview"><div id="iconPreview"></div><div class="space"><strong id="namePreview"></strong><div id="descPreview"></div></div></div>'+
 ('<div class="exportRow"><label class="space">'+tr("Имя пака")+'<input id="outname" maxlength="130" value="')+esc(draft.name??'Packsmith Custom')+'"></label><button data-a="icon" class="soft">'+icon('Image')+(' '+tr("Иконка PNG")+'</button></div>')+
 ('<div class="fieldTitle">'+tr("Описание")+'<span class="space"></span><button id="resetDesc">'+(form?.create?tr("Очистить"):tr("Как в основном паке"))+'</button></div>')+
 '<div class="rich"><div class="formatBar">'+tool('bold','Bold',tr("Жирный · Ctrl+B"))+tool('italic','Italic',tr("Курсив · Ctrl+I"))+tool('underline','Underline',tr("Подчеркнуть · Ctrl+U"))+tool('strikeThrough','Strikethrough',tr("Зачеркнуть"))+'<i class="line"></i>'+tool('removeFormat','RemoveFormatting',tr("Убрать оформление"))+('<div class="space"></div><label class="customColor" title="'+tr("Свой цвет")+'">')+icon('Palette')+('<input type="color" id="rgb" aria-label="'+tr("Свой цвет")+'" value="#ffaa00"></label></div>')+
 '<div class="swatches">'+Object.values(palette).map((c,i)=>'<button data-ink="'+c+'" style="--ink-sample:'+c+'" aria-label="'+colorNames[i]+'" title="'+colorNames[i]+'"></button>').join('')+'</div>'+
 ('<div id="desc" role="textbox" aria-multiline="true" aria-label="'+tr("Описание пака")+'" contenteditable="true" spellcheck="false">')+html(value,esc)+'</div></div>'+
 '<div id="textHint"></div>'+
 '<div class="exportRow">'+(form?.starter||'')+('<div class="space outModeField">'+tr("Сохранить как")+'<select id="outmode" aria-label="'+tr("Способ экспорта")+'"><option value="zip">'+tr("Новый ZIP")+'</option><option value="folder">'+tr("Новая папка")+'</option>')+(/\.zip$/i.test(pack.path)?('<option value="write">'+tr("Обновить ZIP с копией")+'</option>'):'')+'</select></div>'+
 ('<div class="space">'+(form?tr("Версия Minecraft"):tr("Формат ресурсов"))+'<select id="packFormat" aria-label="'+tr("Формат ресурсов")+'">')+choices.map(([v,t])=>'<option value="'+esc(v)+'" '+(draft.target===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></div>'+
 ('<input hidden id="customFormat" aria-label="'+tr("Номер формата")+'" type="number" min="1" max="99999" value="')+esc(draft.format||game?.format||pack.format||15)+'"></div>'+
 (form?.foot||'')+('<div class="warn" id="formatNote"></div><div class="exportMeta"><span>'+tr("Изменено файлов ·")+' ')+dirty+'</span><span class="space"></span><button data-a="online">'+icon('Download',14)+(' '+tr("Добавить из интернета")+'</button></div></div>')
}
export function mountEditor(dlg,pack,draft,info,esc,mixed,form=null){
 const $=s=>dlg.querySelector(s),el=$('#desc'),field=$('#outname')
 const original=pack.json('pack.mcmeta')?.pack?.description
 let range=null,changed=draft.description!==undefined
 function storeRange(){
  const s=window.getSelection()
  if(s.rangeCount&&el.contains(s.anchorNode)&&el.contains(s.focusNode))range=s.getRangeAt(0).cloneRange()
 }
 function command(cmd,value=null){
  el.focus({preventScroll:true})
  const s=window.getSelection()
  if(range&&el.contains(range.commonAncestorContainer)){s.removeAllRanges();s.addRange(range)}
  document.execCommand('styleWithCSS',false,false)
  document.execCommand(cmd,false,value)
  changed=true;update();storeRange()
 }
 function showIcon(){
  let url=draft.icon?'data:image/png;base64,'+draft.icon:pack.image('pack.png')
  $('#iconPreview').innerHTML=url?'<img alt="" src="'+esc(url)+'">':''
 }
 function update(){
  const value=changed?readEditor(el):original
  $('#descPreview').innerHTML=html(value,esc)
  $('#namePreview').textContent=field.value.trim()||tr("Без названия")
  $('#textHint').textContent=$('#descPreview').scrollHeight>$('#descPreview').clientHeight+1?tr("В списке игры часть текста может не поместиться."):''
  const mode=$('#packFormat').value
  $('#customFormat').hidden=mode!=='manual'
  $('#formatNote').textContent=form?form.note(mode):mode?tr("Изменится только pack.mcmeta. Пути и модели остаются прежними."):mixed?tr("У источников разные форматы. Проверьте результат в игре."):''
  $('[data-a=ok]').disabled=!field.value.trim()||mode==='manual'&&(!$('#customFormat').value||!$('#customFormat').checkValidity())
 }
 function styleState(){
  storeRange()
  for(let b of dlg.querySelectorAll('[data-fmt]'))if(b.dataset.fmt!=='removeFormat')b.classList.toggle('on',document.activeElement===el&&document.queryCommandState(b.dataset.fmt))
 }
 document.addEventListener('selectionchange',styleState)
 dlg.addEventListener('close',()=>document.removeEventListener('selectionchange',styleState),{once:true})
 for(const b of dlg.querySelectorAll('[data-ink],[data-fmt]')){
  b.onmousedown=e=>e.preventDefault()
  b.onclick=()=>b.dataset.ink?command('foreColor',b.dataset.ink):command(b.dataset.fmt)
 }
 $('#rgb').onchange=e=>command('foreColor',e.target.value)
 $('#resetDesc').onclick=()=>{range=null;changed=false;el.innerHTML=html(original,esc);update()}
 el.oninput=()=>{changed=true;update()}
 el.onpaste=e=>{e.preventDefault();command('insertText',e.clipboardData.getData('text/plain'))}
 el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();command('insertLineBreak')}}
 field.oninput=$('#packFormat').onchange=$('#customFormat').oninput=update
 if(draft.mode==='folder')$('#outmode').value='folder'
 showIcon();update()
 return {showIcon,command,setIcon(image){draft.icon=image;showIcon()},read(){
  const target=$('#packFormat').value
  return {name:field.value.trim(),description:changed?readEditor(el):undefined,icon:draft.icon||null,mode:form?draft.mode||'zip':$('#outmode').value,target,format:target==='manual'?Number($('#customFormat').value):info.formats[target]||0}
 }}
}


