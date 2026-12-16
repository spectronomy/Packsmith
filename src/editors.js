import {tr,locale} from './i18n.js'
import {basicSetup} from 'codemirror'
import {EditorView,keymap} from '@codemirror/view'
import {indentWithTab} from '@codemirror/commands'
import {json} from '@codemirror/lang-json'
import {syntaxHighlighting,HighlightStyle} from '@codemirror/language'
import {tags} from '@lezer/highlight'
import {show,bitmap} from './render.js'
import {generated,short} from './models.js'
import {textOf,validateShape} from './audit.js'
import {mountPaint} from './paint.js'

const tokens=HighlightStyle.define([
 {tag:tags.propertyName,color:'var(--syntax-key)'},
 {tag:tags.string,color:'var(--syntax-val)'},
 {tag:[tags.number,tags.bool,tags.null],color:'var(--warn)'},
 {tag:tags.punctuation,color:'var(--dim)'}
])
export function editors(api){
 const {state,btn,icon,esc,options,commit,rpc,active,mark,confirmBox}=api
 // Update controls in place to keep the selection, undo stack and unsaved content.
 function relabel(t){
  if(t.uiLanguage===locale||!t.save)return
  const root=t.root
  const button=(action,text,title=text)=>{
   const b=root.querySelector('[data-a='+action+']')
   b.lastChild.data=text
   b.title=title
   b.setAttribute('aria-label',title)
  }
  button('applydoc',tr("В основной пак"),tr("Применить в проекте • Ctrl+Enter"))
  if(t.cm){
   button('pretty',tr("Форматировать"))
   const mode=root.querySelector('#displayMode')
   mode.setAttribute('aria-label',tr("Ракурс"))
   mode.options[1].text=tr("Инвентарь")
   mode.options[2].text=tr("В руке")
   t.reparse()
  }else t.paint.relabel()
  t.uiLanguage=locale
 }
 function preview(t,obj){
  if(t!==active()||!t.root?.isConnected)return
  const {packs,get}=state(),p=packs.find(p=>p.id===t.snap.id)||packs[0]
  const read=(pack,k,base)=>k===t.file?{json:()=>obj}:get(pack,k,base)
  read.game=get.game
  const key=t.file.endsWith('.mcmeta')?t.file.slice(0,-7):t.file
  const slot=t.root.querySelector('.live.slot')
  show(slot,p,key,read,t.preview||'3d',t.snap.variant).then(m=>{
   if(m)slot.title=m.info.issues.join(' · ')
  })
 }
 async function code(t,p){
  const root=t.root,src=state().get(p,t.file)
  let initial=t.buffer??textOf(src,t.file)
  // Folders include language files and custom JSON outside the model index.
  if(t.buffer==null&&src&&!Object.hasOwn(src.data,t.file)&&!src.id.startsWith('paint:')){
   initial=await rpc('document',{id:src.id,key:t.file})
   if(t.closed||root!==t.root)return
  }
  if(t.dirty&&src?.json(t.file)&&!validateShape(t.file,src.json(t.file)))t.good=src.json(t.file)
  root.innerHTML='<div class="docbar">'+icon('FileJson')+'<span class="ellipsis" title="'+esc(t.file)+'">'+esc(t.file)+'</span>'+btn('pretty','List',tr("Форматировать"))+btn('applydoc','Check',tr("В основной пак"),tr("Применить в проекте • Ctrl+Enter"),'primary')+'</div>'+
   '<div class="codegrid"><div class="codepane"></div><div class="inspector"><div class="docbar"><span class="space ellipsis">'+esc(src?.name)+('</span><select id="displayMode" aria-label="'+tr("Ракурс")+'">')+options({'3d':'3D',gui:tr("Инвентарь"),hand:tr("В руке"),'2d':'2D'},'3d')+'</select></div><div class="live slot"></div><div class="fields"></div></div></div><div class="codeStatus"></div>'
  const $=q=>root.querySelector(q),fields=$('.fields')
  let timer,valid=false,value
  function parse(updateFields=true){
   clearTimeout(timer)
   try{
    value=JSON.parse(t.cm.state.doc.toString())
    const message=validateShape(t.file,value)
    if(message)throw Error(message)
    valid=true;t.good=value;$('.codeStatus').title=''
    $('.codeStatus').textContent='JSON  ·  '+t.cm.state.doc.lines+(' '+tr("стр.  ·")+'  ')+(t.dirty?tr("Есть неприменённые правки"):tr("Предпросмотр обновлён"))
    if(updateFields)controls()
    preview(t,value)
   }catch(e){
    valid=false
    const pos=/line (\d+) column (\d+)/.exec(e.message)
    const error=e instanceof SyntaxError?tr("Ошибка JSON")+(pos?(' '+tr("· строка")+' ')+pos[1]+(tr(", столбец")+' ')+pos[2]:(' '+tr("· проверьте скобки и кавычки"))):e.message
    $('.codeStatus').title=e.message
    $('.codeStatus').textContent=error+(t.good?(' '+tr("· Показана последняя корректная версия")):'')
   }
   $('.codeStatus').classList.toggle('warn',!valid)
   $('[data-a=applydoc]').disabled=$('[data-a=pretty]').disabled=!valid
   fields.inert=!valid
  }
  function change(obj,redraw=true){
   const insert=JSON.stringify(obj,null,2)
   t.cm.dispatch({changes:{from:0,to:t.cm.state.doc.length,insert}})
   parse(redraw)
  }
  function controls(){
   const inputs=[],model=value
   const add=(arr,key,title,min,max,step=1)=>{
    if(!Number.isFinite(arr?.[key]))return
    const i=inputs.length
    inputs.push({arr,key,html:'<label><span>'+esc(title)+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+arr[key]+'" data-slider="'+i+'"><output>'+arr[key]+'</output></label>'})
   }
   const el=value.elements?.[t.element||0]
   if(el){
    for(const f of ['from','to'])for(let i=0;i<3;i++)add(el[f],i,f+' '+'XYZ'[i],-16,32,.25)
    add(el.rotation,'angle',tr("Угол"),-45,45,22.5)
   }
   add(value.animation,'frametime',tr("Тики"),1,100)
   const pos=value.display?.[t.preview==='hand'?'thirdperson_righthand':'gui']
   if(pos)for(let i=0;i<3;i++)add(pos.rotation,i,(tr("Поворот")+' ')+'XYZ'[i],-180,180)
   fields.innerHTML=(value.elements?.length?('<select id="elementIndex" aria-label="'+tr("Элемент")+'">')+options(Object.fromEntries(value.elements.map((e,i)=>[i,(tr("Элемент")+' ')+(i+1)])),t.element||0)+'</select>':'')+inputs.map(x=>x.html).join('')+
    Object.entries(value.textures||{}).filter(([,v])=>typeof v==='string').map(([k,v])=>'<label class="textureField"><span class="ellipsis" title="'+esc(k)+'">#'+esc(k)+'</span><input data-var="'+esc(k)+'" value="'+esc(v)+'"></label>').join('')
   if($('#elementIndex'))$('#elementIndex').onchange=e=>{t.element=+e.target.value;controls()}
   fields.oninput=e=>{
    const f=inputs[e.target.dataset.slider];if(!f)return
    f.arr[f.key]=+e.target.value;e.target.nextElementSibling.textContent=e.target.value
    // All controls in this group point at the same mutable object until rebuilt.
    change(model,false)
   }
   for(const el of fields.querySelectorAll('[data-var]'))el.onchange=()=>{value.textures[el.dataset.var]=el.value;change(value)}
  }
  $('#displayMode').onchange=e=>{t.preview=e.target.value;if(valid)controls();if(t.good)preview(t,t.good)}
  t.cm=new EditorView({doc:initial,parent:$('.codepane'),extensions:[
   basicSetup,json(),keymap.of([indentWithTab]),syntaxHighlighting(tokens),EditorView.lineWrapping,
   EditorView.updateListener.of(u=>{if(u.docChanged){mark(t);clearTimeout(timer);timer=setTimeout(parse,180)}})
  ]})
  t.destroy=()=>{clearTimeout(timer);t.cm.destroy()}
  t.reparse=()=>{parse();if(!valid)fields.replaceChildren()}
  t.pretty=()=>{parse();if(valid)change(value)}
  t.save=async()=>{
   parse();if(!valid)throw Error(tr("Сначала исправьте JSON"))
   const text=t.cm.state.doc.toString()
   const id=await rpc('paint',{json:text});generated.set(id,value)
   return {[t.file]:'paint:'+id}
  }
  parse();if(!valid&&t.good)preview(t,t.good)
 }
 async function paint(t,p){
  const src=state().get(p,t.file)
  const img=await bitmap(t.buffer?'data:image/png;base64,'+t.buffer:src?.image(t.file))
  if(t.closed)return
  if(!img||img.width*img.height>1048576)throw Error(tr("Нужен PNG до 1 048 576 пикселей"))
  t.root.innerHTML='<div class="docbar">'+icon('Brush')+'<span class="ellipsis">'+esc(t.file)+'</span>'+btn('applydoc','Check',tr("В основной пак"),tr("Применить в проекте • Ctrl+Enter"),'primary')+'</div><div class="paint"></div>'
  t.paint=mountPaint(t.root.querySelector('.paint'),img,{icon,esc,changed:()=>{t.buffer=undefined;mark(t)}})
  t.destroy=t.paint.destroy
  t.save=async()=>{
   const id=await rpc('paint',{png:await t.paint.png()}),changes={[t.file]:'paint:'+id}
   const {packs,get}=state(),mc=t.file+'.mcmeta',anim=get(p,mc,false)
   if(p!==packs[0]){
    if(anim)changes[mc]=anim.id
    else if(get(packs[0],mc,false))changes[mc]=packs[0].index.has(mc)?null:''
   }
   return changes
  }
 }
 return {
  async draw(t,host){
   const {packs,get}=state(),p=packs.find(x=>x.id===t.snap.id)||packs[0]
   const owner=get(p,t.file)?.id
   if(t.root&&!t.dirty&&owner!==t.owner){
    t.destroy?.();t.cm=t.paint=t.good=t.save=t.root=t.destroy=null
   }
   if(!t.root){
    t.uiLanguage=locale
    t.owner=owner
    t.root=document.createElement('section');t.root.className='document'
    host.replaceChildren(t.root)
    t.baseline=state().get(packs[0],t.file,false)?.id
    try{if(t.type==='json')await code(t,p);else await paint(t,p)}
    catch(e){t.root.textContent=e.message}
   }else{
    if(host.firstChild!==t.root)host.replaceChildren(t.root)
    t.cm?.requestMeasure();if(t.good&&t.uiLanguage===locale)preview(t,t.good)
   }
   relabel(t)
  },
  async apply(t){
   if(!t.save)return
   const {packs,get}=state()
   if(get(packs[0],t.file,false)?.id!==t.baseline&&!await confirmBox(tr("Файл изменился"),tr("В основном паке уже есть другая версия. Заменить её содержимым вкладки?"),tr("Заменить")))return
   const changes=await t.save()
   t.dirty=false;t.buffer=undefined;t.baseline=changes[t.file]
   if(t.snap.id===packs[0].id)t.owner=t.baseline
   commit(changes,[t.file],t.cm?"Правка JSON":"Рисование",short(t.file))
   if(t.cm)t.root.querySelector('.codeStatus').textContent=tr("Сохранено в основной пак")
  }
 }
}
