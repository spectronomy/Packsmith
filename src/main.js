import {mergeDialog} from './packMerge.js'
import {newAsset,safeAssetPath} from './newAssets.js'
import {tr,onLanguage,locale,setLanguage,bindShell} from './i18n.js'
import {planTransfer} from './transfer.js'
import {folderIndex,visibleGroup,serializeProject,sessionSave} from './workspace.js'
import {themes,fonts,defaults,preference,applyPalette,themeOptions} from './appearance.js'
import {setupTextMenu} from './textMenu.js'
import {setupPickers} from './picker'
import {createCatalog} from './catalog'
import {buildExport,mountEditor,metadata} from './description'
import {Brush,Eraser,PaintBucket,Pipette,Pencil,ZoomIn,ZoomOut,Bold,Italic,Underline,Strikethrough,RemoveFormatting,ChevronLeft,Globe,CloudDownload,List,Folder,ChevronRight,CheckCircle2,Box,Boxes,FilePlus,FolderOpen,FolderPlus,FileArchive,Save,Undo2,Redo2,Download,Star,Plus,Search,SlidersHorizontal,MoreHorizontal,Image,LayoutGrid,Hand,Grid3X3,RotateCcw,Expand,Sun,Play,Pause,Check,ArrowLeftRight,ChevronDown,PanelLeft,PanelRight,Copy,Clock3,History,Trash2,Package,Square,Layers,Eye,FileJson,MousePointer2,ArrowRight,Monitor,BookOpen,Info,X,Focus,Pin,Palette,Settings,Sparkles,RefreshCw} from 'lucide'
import {prep,lookup,resolve,describe,short,textureKey,filesFor,generated,subcategory,subcategories,numberedGroups} from './models'
import {show,view,clear,remove,reset,invalidate,bitmap,player} from './render'
import {createStudio} from './studio'
import {welcome,changelog,releaseLines,latestNotes} from './welcome'
import {isCode} from './audit'
import {pickFace,cameraState,setCamera} from './render'
import {Scissors,ClipboardPaste,SquareDashed,House,Network,AlertCircle,ArrowUp,ArrowDown,Columns2} from 'lucide'
import {glyphs,ttf} from './mcfont'
import {pixel,brands} from './pixelicons'
import {EditorView} from '@codemirror/view'
bindShell(document.body)
const icons={Scissors,ClipboardPaste,SquareDashed,House,Network,AlertCircle,ArrowUp,ArrowDown,Columns2,Sparkles,RefreshCw,Brush,Eraser,PaintBucket,Pipette,Pencil,ZoomIn,ZoomOut,Settings,Bold,Italic,Underline,Strikethrough,RemoveFormatting,ChevronLeft,Globe,CloudDownload,List,Folder,ChevronRight,CheckCircle2,Box,Boxes,FilePlus,FolderOpen,FolderPlus,FileArchive,Save,Undo2,Redo2,Download,Star,Plus,Search,SlidersHorizontal,MoreHorizontal,Image,LayoutGrid,Hand,Grid3X3,RotateCcw,Expand,Sun,Play,Pause,Check,ArrowLeftRight,ChevronDown,PanelLeft,PanelRight,Copy,Clock3,History,Trash2,Package,Square,Layers,Eye,FileJson,MousePointer2,ArrowRight,Monitor,BookOpen,Info,X,Focus,Pin,Palette}
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)]
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
// pixel icons are 2-unit blocks on a 24 grid: one block is drawn as big as one pixel of the Minecraft font
// (whole screen pixels, so edges stay even); tiny icons get 1 screen pixel per block. The few odd-aligned
// icons are shifted onto the grid, and crisp edges stay off only where 1-unit details would land between pixels
const grids=new Map()
function pixelGrid24(name){
 if(!grids.has(name)){const p=new Set((pixel[name].match(/-?\d+(\.\d+)?/g)||[]).map(n=>Math.abs(n)%2));grids.set(name,p.size>1?'fine':p.has(1)?'odd':'even')}
 return grids.get(name)
}
function pixelIcon(name,size){
 const d=devicePixelRatio,fit=Math.round(size*d/12),k=size<=12?Math.max(1,fit):Math.max(Math.round(1.75*d),fit),css=+(12*k/d).toFixed(3),g=pixelGrid24(name)
 return '<svg class="px" fill="currentColor" shape-rendering="'+(g!=='fine'||k%2===0?'crispEdges':'auto')+'" viewBox="'+(g==='odd'?'1 1':'0 0')+' 24 24" width="'+css+'" height="'+css+'" style="width:'+css+'px;height:'+css+'px">'+pixel[name]+'</svg>'
}
const icon=(name,size=16)=>{
 if(brands[name])return '<svg class="mark '+name+'" fill="currentColor" viewBox="0 0 24 24" width="'+size+'" height="'+size+'"><path d="'+brands[name]+'"/></svg>'
 if(document.documentElement.dataset.icons==='pixel'&&pixel[name])return pixelIcon(name,size)
 let [tag,attrs,children]=icons[name]||Box
 return '<svg fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" width="'+size+'" height="'+size+'">'+children.map(([t,a])=>'<'+t+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'}
const btn=(a,ic,text='',title='',cls='',disabled=false)=>'<button data-a="'+a+'" aria-label="'+esc(title||text)+'" title="'+esc(title||text)+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+(ic?icon(ic):'')+esc(text)+'</button>'
const options=(a,v)=>Object.entries(a).map(([k,t])=>'<option value="'+esc(k)+'" '+(k==v?'selected':'')+'>'+esc(t)+'</option>').join('')
const clean=s=>s?.replace(/§./g,'')||''
const kb=n=>n<1024?n+(' '+tr("Б")):(n/1024).toFixed(1)+(' '+tr("КБ"))
const delay=n=>new Promise(r=>setTimeout(r,n))
let skins
onLanguage(()=>{skins={s1:[tr("Странник"),'/skin-1.png'],s2:[tr("Робот"),'/skin-2.png'],s3:[tr("Тень"),'/skin-3.png'],none:[tr("Манекен"),'']}})
// app settings beyond theme/font/skin: [section, label, options, default]
let prefs
onLanguage(()=>{prefs={
 icons:[tr("Внешний вид"),tr("Иконки"),{line:tr("Обычные"),pixel:tr("Пиксельные")},'line'],
 glow:[tr("Внешний вид"),tr("Кнопки Modrinth и CurseForge"),{on:tr("В цветах сервисов"),off:tr("Как остальные")},'on'],
 textureSize:[tr("Каталог"),tr("Размер новых текстур"),{16:'16 px',32:'32 px',64:'64 px',128:'128 px'},'16'],
 mergeMode:[tr("Каталог"),tr("Перенос целого пака"),{both:tr("Добавить и заменить"),add:tr("Только новые"),replace:tr("Только замены")},'both'],
 keepEdits:[tr("Каталог"),tr("Мои правки при переносе"),{on:tr("Защитить"),off:tr("Разрешить замену")},'on'],
 packOnly:[tr("Каталог"),tr("При выборе пака-источника"),{on:tr("Только его ресурсы"),off:tr("Весь каталог")},'on'],
 groups:[tr("Каталог"),tr("Номерные файлы (bow_pulling_0, _1, _2…)"),{on:tr("Одной группой"),off:tr("Отдельно")},'on'],
 subcats:[tr("Каталог"),tr("Подкатегории ванильных ресурсов"),{on:tr("Показывать"),off:tr("Скрыть")},'on'],
 newTab:[tr("Вкладки"),tr("Кнопка «+»"),{ask:tr("Спрашивать"),copy:tr("Копия вкладки"),project:tr("Новый проект")},'ask'],
 lastTab:[tr("Вкладки"),tr("Закрытие последней вкладки"),{home:tr("Открывает главную"),keep:tr("Оставляет пустую сборку")},'home'],
 codeFont:[tr("Редактор кода"),tr("Шрифт кода"),{pixel:'Minecraft',mono:tr("Моноширинный")},'pixel'],
 codeZoom:[tr("Редактор кода"),tr("Масштаб (Ctrl + колесо или Ctrl +/− в редакторе)"),{80:'80%',100:'100%',125:'125%',150:'150%',200:'200%'},'100'],
 stage:[tr("Предпросмотр"),tr("Фон сцены"),{theme:tr("Цвет темы"),gray:tr("Серый"),light:tr("Светлый"),black:tr("Чёрный")},'theme'],
 spin:[tr("Предпросмотр"),tr("Автовращение при запуске"),{off:tr("Выключено"),on:tr("Включено")},'off'],
 grid3d:[tr("Предпросмотр"),tr("Сетка под моделью"),{on:tr("Показывать"),off:tr("Скрыть")},'on'],
}})
const stages={theme:'',gray:'#373737',light:'#858585',black:'#111111'}
const pref=k=>preference(prefs[k][2],localStorage.getItem(k),prefs[k][3])
const needMc=()=>look('font')!=='sans'||pref('codeFont')==='pixel'
// code size: the Minecraft font only scales by whole screen pixels per font pixel, so each zoom step adds one
function codeLook(r){
 const levels=Object.keys(prefs.codeZoom[2]),step=levels.indexOf(pref('codeZoom'))-levels.indexOf(prefs.codeZoom[3])
 const z=+pref('codeZoom')/100,d=devicePixelRatio,px=pref('codeFont')==='pixel'
 r.dataset.code=pref('codeFont')
 r.style.setProperty('--code-size',px?8*Math.max(2,Math.round(1.75*d)+step)/d+'px':13*z+'px')
 for(const el of document.querySelectorAll('.codepane .cm-editor')){const v=EditorView.findFromDOM(el);if(!v)continue;if(v.viewState)v.viewState.mustMeasureContent=true;v.requestMeasure()}
}
function zoomCode(step){
 const levels=Object.keys(prefs.codeZoom[2]),i=levels.indexOf(pref('codeZoom'))
 const next=step?levels[Math.max(0,Math.min(levels.length-1,i+step))]:prefs.codeZoom[3]
 if(next===pref('codeZoom'))return
 localStorage.setItem('codeZoom',next);codeLook(document.documentElement);if(pref('codeFont')==='pixel')loadMcFont()
 toast((tr("Масштаб кода")+' ')+next+'%')
}
if(localStorage.getItem('theme')==='prismarine')localStorage.setItem('theme','black')
const look=k=>preference({theme:themes,font:fonts,skin:skins}[k],localStorage.getItem(k),defaults[k])
let mcFont=null
// Minecraft's own font, built from the installed client; Pixelify Sans stays the fallback
function loadMcFont(){
 return mcFont??=rpc('mcfont').then(async r=>{
  if(!r?.providers?.length)return null
  const sheets=await Promise.all(r.providers.map(async p=>{
   const img=await bitmap('data:image/png;base64,'+p.png);if(!img)return null
   const g=document.createElement('canvas').getContext('2d',{willReadFrequently:true});g.canvas.width=img.width;g.canvas.height=img.height;g.drawImage(img,0,0)
   return {chars:p.chars,ascent:p.ascent,height:p.height,width:img.width,heightPx:img.height,data:g.getImageData(0,0,img.width,img.height).data}
  }))
  const face=new FontFace('Packsmith Pixel',ttf(glyphs(sheets.filter(Boolean))))
  await face.load();document.fonts.add(face);document.documentElement.dataset.mc=r.version;return r.version
 }).catch(e=>{console.error(e);return null})
}
// one font pixel = a whole number of screen pixels, about 1.75 CSS px
const pixelGrid=()=>document.documentElement.style.setProperty('--mc',Math.max(1,Math.round(1.75*devicePixelRatio))/devicePixelRatio+'px')
addEventListener('resize',pixelGrid)
function skinPreviews(root){
 for(const c of root.querySelectorAll('canvas[data-skin]')){
  const g=c.getContext('2d'),url=c.dataset.skin
  if(!url){for(const [x,y,w,h,col] of [[4,0,8,8,'#8995a8'],[4,8,8,12,'#536d8f'],[0,8,4,12,'#75849a'],[12,8,4,12,'#75849a'],[4,20,4,12,'#445165'],[8,20,4,12,'#445165']]){g.fillStyle=col;g.fillRect(x,y,w,h)}continue}
  bitmap(url).then(img=>{if(img)for(const [sx,sy,w,h,dx,dy] of [[8,8,8,8,4,0],[40,8,8,8,4,0],[20,20,8,12,4,8],[20,36,8,12,4,8],[44,20,4,12,0,8],[44,36,4,12,0,8],[36,52,4,12,12,8],[52,52,4,12,12,8],[4,20,4,12,4,20],[4,36,4,12,4,20],[20,52,4,12,8,20],[4,52,4,12,8,20]])g.drawImage(img,sx,sy,w,h,dx,dy,w,h)})
 }
}
function applyLook(){
 const r=document.documentElement,t=look('theme');applyPalette(r,t);r.dataset.font=look('font');r.dataset.icons=pref('icons');r.dataset.glow=pref('glow');r.style.setProperty('--stage',stages[pref('stage')]);player.skin=skins[look('skin')][1];pixelGrid();codeLook(r)
 rpc('chrome',{dark:t!=='light',color:themes[t].rail}).catch(()=>{})
}
function fontNote(f){return f==='sans'?tr("Geist для интерфейса, моноширинный шрифт для кода."):document.documentElement.dataset.mc?'Minecraft '+document.documentElement.dataset.mc+(' '+tr("· Код и пути остаются моноширинными.")):tr("Для пиксельного текста используется Pixelify Sans, пока нет шрифта из клиента.")}
let sections
onLanguage(()=>{sections=[[tr("Внешний вид"),'Palette'],[tr("Каталог"),'Boxes'],[tr("Вкладки"),'Columns2'],[tr("Редактор кода"),'FileJson'],[tr("Предпросмотр"),'Box'],[tr("Обновления"),'Download']]})
let settingsPage=0
function settingsSheet(){
 const t=look('theme'),f=look('font'),section=sections[settingsPage][0]
 const nav=sections.map(([label,ic],i)=>'<button data-a="settingsPage" data-n="'+i+'" aria-pressed="'+(i===settingsPage)+'">'+icon(ic,15)+label+'</button>').join('')
 const group=(label,buttons,cls='opts')=>'<div class="settingTitle">'+esc(label)+'</div><div class="segmented '+cls+'">'+buttons+'</div>'
 const items=Object.entries(prefs).filter(([, [sec]])=>sec===section).map(([k,[,label,opts]])=>group(label,Object.entries(opts).map(([v,l])=>'<button data-a="pref" data-k="'+k+'" data-v="'+v+'" class="'+(v===pref(k)?'on':'')+'" aria-pressed="'+(v===pref(k))+'">'+esc(l)+'</button>').join(''))).join('')
 let content=''
 if(settingsPage===0)content='<div class="languageRow"><span>'+tr("Язык интерфейса")+'</span><div class="segmented opts">'+
   [['ru','Русский'],['en','English']].map(([v,label])=>'<button data-a="language" data-v="'+v+'" lang="'+v+'" class="'+(v===locale?'on':'')+'" aria-pressed="'+(v===locale)+'">'+label+'</button>').join('')+'</div></div>'+('<div class="settingTitle">'+tr("Тема")+'</div><div class="themes">')+themeOptions(t,icon)+'</div>'+
  group(tr("Шрифт интерфейса"),Object.entries(fonts).map(([k,l])=>'<button data-a="font" data-v="'+k+'" class="'+(k===f?'on':'')+'" aria-pressed="'+(k===f)+'">'+l+'</button>').join(''),'')+'<p class="fontSample">'+esc(fontNote(f))+'</p>'
 content+=items
 if(settingsPage===5)content=updateRow()
 if(settingsPage===4)content+=('<div class="settingTitle">'+tr("Персонаж в режиме «В руке»")+'</div><div class="skins">')+Object.entries(skins).map(([k,[label,url]])=>'<button data-a="skin" data-v="'+k+'" class="skin'+(k===look('skin')?' on':'')+'" aria-pressed="'+(k===look('skin'))+'"><canvas width="16" height="32" data-skin="'+url+'"></canvas><span class="label">'+label+(k===look('skin')?icon('Check',14):'')+'</span></button>').join('')+'</div>'
 return '<nav class="prefNav">'+nav+'<span class="space"></span>'+btn('prefReset','RotateCcw',tr("Сбросить всё"),tr("Сбросить все настройки"))+'</nav><section class="prefBody">'+content+'</section>'
}
function updateSettings(focus){
 const sheet=dlg.querySelector('.settings')
 if(!sheet||!dlg.open)return
 const top=focus?$('.prefBody').scrollTop:0
 sheet.innerHTML=settingsSheet();skinPreviews(sheet)
 $('.prefBody').scrollTop=top
 sheet.querySelector(focus||'[data-a=settingsPage][aria-pressed=true]')?.focus({preventScroll:true})
}
// icons and catalog rows are baked into markup, so a setting change re-renders what is on screen
function rerender(){
 chromeIcons();header();studio.bar();categoryLabel()
 if(!$('#home').hidden)home();else{refresh();renderScene()}
}
function chromeIcons(){$('[data-a=batch]').innerHTML=icon('CheckCircle2',15);$('[data-a=toggleFilters]').innerHTML=icon('SlidersHorizontal',15);$('[data-a=filter]').innerHTML=icon('Image',15);$('#getPacks').innerHTML=icon('CloudDownload',16)+('<span>'+tr("Загрузить")+'</span>');$('#prefs').innerHTML=icon('Settings',16)}
let seq=0,waiting=new Map(),toastTimer,busy=false
const channel=window.chrome.webview
channel.addEventListener('message',({data:{seq,value,error}})=>{
 let item=waiting.get(seq);if(!item)return;waiting.delete(seq)
 if(error)item.reject(new Error(error));else item.ok(value)
})
function rpc(op,data={},files){
 return new Promise((ok,reject)=>{
  const msg={op,...data,seq:++seq};waiting.set(seq,{ok,reject})
  if(files)channel.postMessageWithAdditionalObjects(msg,files);else channel.postMessage(msg)
 })
}
function toast(text,ms=3700){
 clearTimeout(toastTimer);$('#toast').textContent=text;$('#toast').hidden=false
 toastTimer=setTimeout(()=>$('#toast').hidden=true,ms)
}
window.onunhandledrejection=e=>toast(e.reason?.message||String(e.reason),7000)
window.onerror=(msg,url,line)=>{toast(msg+' · '+line,8000)}
async function wait(msg,fn){
 if(busy)return
 busy=true;document.body.classList.add('wait');$('#busy').hidden=false;$('#busy').textContent=msg
 try{return await fn()}finally{busy=false;document.body.classList.remove('wait');$('#busy').hidden=true}
}
applyLook()
const dlg=$('dialog')
const textMenu=setupTextMenu({icon,rpc,toast})
const syncPicker=setupPickers()
const online=createCatalog({rpc,esc,icon,options,channel})
let draft={},editor=null,metaEditor=null,folders=[]

function modal(title,html,ok=tr("Готово"),cancel=tr("Отмена"),onopen){
 if(dlg.open)dlg.close()
 const sheet=ok===null
 const heading='<h2 id="modalHeading">'+esc(title)+'</h2>'
 const actions=sheet?'':'<div class="flex dialogActions">'+(cancel?btn('cancel','',cancel,'','soft'):'')+btn('ok','',ok,'','primary')+'</div>'
 dlg.innerHTML=sheet?'<div class="sheetHead">'+heading+btn('cancel','X','',tr("Закрыть"),'sheetClose')+'</div>'+html:heading+html+actions
 dlg.scrollTop=0
 dlg.returnValue='';dlg.showModal();onopen?.()
 return new Promise(res=>dlg.onclose=()=>res(dlg.returnValue==='yes'))
}
function confirmBox(title,body,ok){return modal(title,'<p>'+esc(body)+'</p>',ok)}
let menuContext={}
function menu(anchor,items,context={}){
 const m=$('#menu');menuContext=context
 m.innerHTML=items.map(x=>!x?'<hr>':'<button data-a="'+x[0]+'" '+(x[5]?'class="'+x[5]+'" ':'')+(x[4]?'disabled':'')+'>'+icon(x[1],15)+esc(x[2])+'<span class="space"></span><span class="small">'+esc(x[3]||'')+'</span></button>').join('')
 m.hidden=false
 let r=anchor.getBoundingClientRect?.()
 m.style.left=Math.max(4,Math.min(innerWidth-m.offsetWidth-5,r?.left??anchor.clientX))+'px'
 m.style.top=Math.max(4,Math.min(innerHeight-m.offsetHeight-5,r?.bottom??anchor.clientY))+'px'
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu'))$('#menu').hidden=true})
let categories
onLanguage(()=>{categories={all:tr("Все ресурсы"),block:tr("Блоки"),item:tr("Предметы"),state:tr("Состояния блоков"),model:tr("Модели JSON"),def:tr("Модели предметов"),entity:tr("Сущности"),gui:tr("Интерфейс"),environment:tr("Окружение"),mod:tr("Моды"),other:tr("Прочие")}})
let filters
onLanguage(()=>{filters={all:tr("Все"),diff:tr("Различаются"),changed:tr("Изменённые"),missing:tr("Нет в основном"),fav:tr("Избранное"),anim:tr("С анимацией"),custom:tr("Своя модель")}})
let info,packs=[],game=null,ru={},en={},chosen=[],current=0,key='',edits={},undo=[],redo=[],favorites=new Set(),selected=new Set(),catalog=[],filtered=[],names=new Map(),get,mode='3d',variant=0,observer,revision=0,resolution=0,resetOnLoad=true,autoEnabled=true,sessionIcon=null
const main=()=>packs[0],source=()=>packs[current],name=k=>names.get(k)?.title||short(k),byID=id=>packs.find(p=>p.id===id)
// a collapsed group head stands for all of its numbered files
let groups=new Map(),openGroups=new Set(),sub='all',groupMembers=new Map()
let folderView=false,folder='',expanded=new Set(),scopeId='',folderRoot,matched=[],checked=null
const groupFiles=k=>visibleGroup(k,groups,openGroups)
const selectedKeys=()=>checked?[...checked]:[...new Set((selected.size?[...selected]:key?[key]:[]).flatMap(groupFiles))]
const browseState=()=>({folderView,folder,expanded:[...expanded],scopeId,sub,openGroups:[...openGroups]})
function resetBrowser(s={}){
 checked=null;folderView=!!s.folderView
 folder=folderView&&typeof s.folder==='string'&&s.folder.startsWith('assets/')?s.folder:''
 expanded=new Set(Array.isArray(s.expanded)?s.expanded:['assets/minecraft/','assets/minecraft/textures/'])
 openGroups=new Set(Array.isArray(s.openGroups)?s.openGroups:[])
 sub=typeof s.sub==='string'?s.sub:'all'
 scopeId=s.filter==='source'?source()?.id||'':s.scopeId||''
}
const kindOf=c=>({item:'item',def:'item',block:'block',state:'block'})[c]
const dirtyCount=()=>Object.keys(edits).length
const category=$('#category'),filter=$('#filter'),query=$('#query')
let catalogTotal=0,faceHit=null,contentRevision=0,templateCategory=''
function columns(){
 $('#lh').hidden=$('#left').hidden;$('#rh').hidden=$('#right').hidden
 $('main').style.gridTemplateColumns=($('#left').hidden?'0 0':'var(--left) 3px')+' minmax(0,1fr) '+($('#right').hidden?'0 0':'3px var(--right)')
 invalidate();renderList()
}
function restoreTab(s){
 clearTimeout(debounce)
 current=Math.max(0,packs.findIndex(p=>p.id===s.id))
 resetBrowser(s)
 mode=Object.hasOwn(modeNames,s.mode)?s.mode:'3d';variant=Number(s.variant)||0
 query.value=s.q||'';category.value=Object.hasOwn(categories,s.cat)?s.cat:'all';filter.value=Object.hasOwn(filters,s.filter)?s.filter:'all'
 resolution=+s.resolution||0;$('[data-a=filter]').classList.toggle('on',!!resolution);selected.clear();key=s.key;faceHit=null
 refresh()
 if(resolution){
  const tab=studio.active,requested=resolution
  textureWidths().then(()=>{
   if(studio.active!==tab||resolution!==requested)return
   applyFilter(false);renderScene();$('#list').scrollTop=Number(s.scroll)||0
   $('#gallery').scrollTop=Number(s.gallery)||0
  })
 }
 if(s.scroll!==undefined)$('#list').scrollTop=Number(s.scroll)||0;else $('#list').scrollTop=Math.max(0,filtered.indexOf(key)*46-92);$('#gallery').scrollTop=Number(s.gallery)||0
 renderList()
}
const studio=createStudio({$,$$,icon,esc,btn,options,rpc,modal,act,menu,toast,auto,confirmBox,wait,commit,loadGenerated,columns,
 metadata:exportMetadata,redraw:renderScene,landing:home,restore:restoreTab,revision:()=>contentRevision,
 state:()=>({packs,game,get,current,key,mode,variant,edits,undo,draft,resolution,browser:browseState(),previewCamera}),projectTabs:()=>projectTabs(),face:()=>{const hit=faceHit;faceHit=null;return hit}
})
function categoryLabel(){
 const width=$('#left').clientWidth
 category.options[0].text=look('font')==='all'?(width<306?tr("Тип"):tr("Категория")):width<245?tr("Категории"):tr("Все ресурсы")
}
new ResizeObserver(categoryLabel).observe($('#left'))
function header(){
 const off=!packs.length
 $('#actions').innerHTML=btn('commands','Search','',tr("Палитра команд · Ctrl+Shift+P"))+btn('undo','Undo2','',tr("Отменить • Ctrl+Z"),'',!undo.length)+btn('redo','Redo2','',tr("Повторить • Ctrl+Y"),'',!redo.length)+'<i class="line extra"></i>'+btn('left','PanelLeft','',tr("Каталог"),'extra')+btn('right','PanelRight','',tr("Свойства"),'extra')
 $('#save').innerHTML=icon('Save');$('#save').title=tr("Сохранить проект • Ctrl+S");$('#save').disabled=off
 $('#export').innerHTML=icon('Download',15)+tr("Экспорт");$('#export').disabled=off
 $('#version').innerHTML=('<span class="extra">Minecraft Java</span><select id="versions" title="'+tr("Базовые модели из локального клиента Minecraft")+'">')+options({'':tr("Без клиента"),...Object.fromEntries(clientList()),jar:tr("Обзор JAR…")},game?.name||'')+'</select>'
 $('#versions').onchange=e=>{const v=e.target.value;fetching=info.versions.includes(v)||v==='jar'?'':v;wait(fetching?(tr("Скачиваю Minecraft")+' ')+v+'…':tr("Читаю модели Java…"),async()=>{try{resetOnLoad=false;await setGame(v);refresh(true);auto()}finally{fetching=''}})}
 document.body.classList.toggle('start',off||studio.atHome)
 $('footer').innerHTML=(off?'':icon('Boxes',14)+matched.length+(' '+tr("из")+' ')+catalogTotal+('<span class="footerNoun">'+tr("ресурсов")+'</span><i></i>'+tr("Изменено")+' ')+dirtyCount()+(checked||selected.size>1||groups.has(key)?('<i></i>'+tr("Выбрано:")+' ')+selectedKeys().length:''))+'<span class="space"></span>'+(game?'Java '+esc(game.name)+('<i></i>'+tr("Формат")+' ')+game.format:tr("Без базовых моделей"))
}

// installed clients plus every release on Mojang's servers; the rest download on first pick
let fetching=''
const vnum=v=>v.split('.').map(Number)
function clientList(){
 const all=[...new Set([...info.versions,...(info.remote||[])])].sort((a,b)=>{const x=vnum(a),y=vnum(b);for(let i=0;i<3;i++)if((y[i]||0)!==(x[i]||0))return (y[i]||0)-(x[i]||0);return 0})
 return all.map(v=>[v,info.versions.includes(v)?v:v+(' '+tr("· скачать"))])
}
channel.addEventListener('message',({data})=>{
 if(data.transfer&&fetching)$('#busy').textContent=(tr("Скачиваю Minecraft")+' ')+fetching+'… '+Math.round(data.done/Math.max(data.total,1)*100)+'%'
})
async function setGame(v){
 if(v===game?.name)return
 let old=game
 let obj=v?await rpc(v==='jar'?'jar':'game',{version:v}):null
 if(!obj&&v==='jar')return
 game=obj?prep(obj.pack):null
 if(game&&!info.versions.includes(game.name))info.versions.unshift(game.name)
 try{ru=JSON.parse(obj?.ru||'{}')}catch{ru={}}
 en=game?.json('assets/minecraft/lang/en_us.json')||{}
 if(old&&old.id!==game?.id)release(old.id)
}

let covers=new Map(),libraryMode=localStorage.getItem('packsView')==='list'?'list':'grid'
async function loadCovers(){
 for(let start=0;start<info.local.length;start+=10){
  const names=info.local.slice(start,start+10)
  const data=await rpc('covers',{names})
  names.forEach((name,i)=>{
   if(!data[i])return
   covers.set(name,'data:image/png;base64,'+data[i])
   const slot=$('[data-local="'+(start+i)+'"] .cover')
   if(slot)slot.innerHTML=cover(name)
  })
 }
}
const cover=n=>covers.has(n)?'<img alt="" src="'+covers.get(n)+'">':icon(n.toLowerCase().endsWith('.zip')?'FileArchive':'Folder',28)
function paintSelection(){
 $$('.option[data-local]').forEach(o=>{
  const idx=chosen.indexOf(info.local[+o.dataset.local]),isBase=idx===0&&!packs.length
  o.classList.toggle('sel',idx>=0)
  o.setAttribute('aria-pressed',idx>=0)
  o.querySelector('.tick').innerHTML=idx>=0?icon('Check',13):''
  o.querySelector('small').textContent=idx>=0?(isBase?tr("Основной"):(tr("Источник")+' ')+(idx+(packs.length?1:0))):''
 })
 const b=$('[data-a="import"]')
 if(b){
  b.disabled=!chosen.length
  b.innerHTML=tr("Открыть")+(chosen.length?' ('+chosen.length+')':'')+icon('ArrowRight',16)
  $('#selection').innerHTML=packs.length?tr("Выбранные паки будут добавлены в текущий проект"):chosen.length?('<span>'+tr("Основной пак")+'</span><strong class="ellipsis">')+esc(clean(chosen[0]).replace(/\.zip$/i,''))+'</strong>':tr("Первый выбранный пак станет основным")
 }
 if(dlg.open&&dlg.querySelector('.local')){const ok=dlg.querySelector('[data-a=ok]');ok.disabled=!chosen.length;ok.textContent=tr("Добавить (")+chosen.length+')'}
}
function localOptions(search=''){
 const arr=info.local.map((n,i)=>[n,i]).filter(([n])=>clean(n).toLowerCase().includes(search.toLowerCase()))
 const dialogList=dlg.open&&dlg.querySelector('.local')
 const list=dialogList||$('#home .local');if(!list)return
 list.className='local '+(dialogList?'list':libraryMode)
 list.innerHTML=arr.map(([n,i])=>'<button class="option" data-local="'+i+'" title="'+esc(clean(n))+'"><div class="cover">'+cover(n)+'</div><div class="packTitle">'+esc(clean(n).replace(/\.zip$/i,''))+'</div><small></small><div class="tick"></div></button>').join('')||'<div class="emptyNote">'+(info.local.length?tr("Ничего не найдено"):tr("Добавьте ZIP или папку с диска"))+'</div>'
 paintSelection()
 if($('#count'))$('#count').textContent=arr.length
}
const searchField=()=>'<label class="find">'+icon('Search',16)+('<input id="localq" placeholder="'+tr("Поиск по пакам")+'" aria-label="'+tr("Поиск по пакам")+'" autocomplete="off"></label>')
const library=()=>'<div class="library">'+searchField()+'<div class="local"></div></div>'
function initLibrary(){
 chosen=[];localOptions()
 const input=(dlg.open&&dlg.querySelector('#localq'))||$('#home #localq')
 input.oninput=e=>localOptions(e.target.value)
}
function home(){
 ++revision;observer?.disconnect()
 rpc('recents').then(recent=>{info.recent=recent;if(!$('#home').hidden&&$('.welcome')&&!$('.welcome').hidden)$('.welcome').outerHTML=welcome({esc,btn,icon,info,p:main()})})
 $('#viewport').hidden=true
 $('main').hidden=true;$('#home').hidden=false
 $('#home').innerHTML='<aside class="nav"><div class="group">Packsmith</div>'+btn('home','House',tr("Главная"),'','on')+btn('local','Boxes',tr("Ресурс-паки")) +btn('online','modrinth','Modrinth','','store mr')+btn('curse','curseforge','CurseForge','','store cf')+btn('downloads','Download',tr("Загрузки"))+('<div class="group">'+tr("С диска")+'</div>')+btn('zip','FileArchive',tr("Выбрать ZIP"))+btn('folder','FolderPlus',tr("Выбрать папку"))+('<div class="group">'+tr("Инструменты")+'</div>')+btn('commands','Search',tr("Все команды"))+btn('changes','History',tr("Что нового"))+'<span class="space"></span>'+btn('settings','Settings',tr("Настройки"))+btn('help','BookOpen',tr("Справка"))+'<div class="meta">Packsmith '+esc(info.app||'')+'</div></aside>'+
 '<section class="library">'+welcome({esc,btn,icon,info,p:main()})+'<div class="libraryTop"><div><div class="crumb">'+icon('Folder',14)+'.minecraft '+icon('ChevronRight',12)+(' resourcepacks</div><h1>'+tr("Ресурс-паки")+' <span id="count"></span></h1></div><div class="space"></div>')+searchField()+'<div class="switch">'+btn('cardsview','LayoutGrid','',tr("Сетка"),libraryMode==='grid'?'on':'')+btn('listview','List','',tr("Список"),libraryMode==='list'?'on':'')+'</div></div><div class="local"></div><div class="homebar"><span id="selection" class="ellipsis"></span><span class="space"></span>'+btn('import','',tr("Открыть"),'','primary',true)+'</div></section>'
 initLibrary();header();adaptSearch()
}

async function importPacks(op,files){
 let payload=await rpc(op,{format:game?.format||15,names:op==='fromDownloads'?files:chosen},op==='drop'?files:undefined)
 if(!payload)return
 if(op==='fromDownloads'&&!payload.results.length)throw Error(payload.errors[0]||tr("Архив не найден. Обновите список загрузок."))
 if(payload.errors.length)await modal(tr("Не удалось добавить часть паков"),'<p>'+esc(payload.errors.join('\n'))+'</p>',tr("Закрыть"),'')
 const first=!packs.length
 for(let p of payload.results)if(!byID(p.id))packs.push(prep(p))
 if(packs.length){
  if(first&&!game&&resetOnLoad){
   let fmt=main().format,closest=info.versions.filter(v=>info.formats[v]>=15&&fmt>=15).sort((a,b)=>Math.abs(info.formats[a]-fmt)-Math.abs(info.formats[b]-fmt))[0]
   let v=[closest,'1.21.5','1.20.1',info.versions[0]].find(v=>info.versions.includes(v));if(v)await setGame(v)
  }
  if(first){resetBrowser();$('#list').scrollTop=0}
  if(first)current=Math.min(1,packs.length-1);else if(current===0&&packs.length>1)current=packs.length-1
  if(op==='fromDownloads'&&payload.results.length)current=packs.findIndex(p=>p.id===payload.results[0].id)
  refresh(true);auto()
 }
}
function project(){return serializeProject(park())}
// project tabs: every open project keeps its own packs, edits and history; the live one sits in the globals
let spaces=[{}],space=0
const blank=()=>({packs:[],folders:[],game,ru,en,edits:{},undo:[],redo:[],favorites:new Set(),current:0,key:'',draft:{},templateCategory:'',mode:'3d',variant:0,session:null})
const projectName=()=>draft.name||clean(main()?.name)||tr("Новый проект")
function park(){return {packs,folders,game,ru,en,edits,undo,redo,favorites,current,key,draft,templateCategory,mode,variant,session:packs.length?studio.session():null,name:projectName()}}
function unpark(w){
 ;({packs,folders,game,ru,en,edits,undo,redo,favorites,current,key,draft,templateCategory,mode,variant}=w)
 clearTimeout(debounce);resetBrowser();selected.clear();resolution=0;query.value='';filter.value=category.value='all'
 // The studio lays out the new tab before its filters are restored. Do not draw the previous project's rows.
 filtered=[];matched=[];groups.clear();groupMembers.clear()
 studio.reset(w.session)
 if(packs.length&&studio.active){index();studio.resume()}else if(packs.length)refresh(true);else{refresh();home()}
 header();studio.bar()
}
// the client and packs are shared by path between projects, so only free them once no project uses them
const release=id=>{if(!spaces.some((w,i)=>i!==space&&(w.game?.id===id||w.packs?.some(p=>p.id===id))))rpc('release',{id})}
function switchProject(n){
 if(n===space||!spaces[n])return
 spaces[space]=park();space=n;unpark(spaces[n]);auto()
}
function addProject(){spaces.push(blank());switchProject(spaces.length-1)}
async function closeProject(n){
 const live=n===space,w=live?park():spaces[n]
 if((w.undo.length||w.session?.tabs.some(t=>t.dirty))&&!await confirmBox(tr("Закрыть проект «")+w.name+(locale==='en'?'”?':'»?'),tr("Несохранённые замены и черновики вкладок пропадут. Сохраните проект через Ctrl+S, если он ещё нужен."),tr("Закрыть")))return
 if(live){spaces[space]=w;space=n?n-1:1;unpark(spaces[space])}
 spaces.splice(n,1);if(space>n)space--
 for(const id of new Set([w.game?.id,...w.packs.map(p=>p.id)]))if(id&&game?.id!==id&&!packs.some(p=>p.id===id))release(id)
 studio.bar();auto()
}
function projectTabs(){
 if(spaces.length<2)return ''
 return '<div class="projects">'+spaces.map((w,i)=>'<div class="projTab '+(i===space?'active':'')+('" title="'+tr("Проект")+'"><button data-a="switchproject" data-n="')+i+'">'+icon('Package',14)+'<span class="ellipsis">'+esc(i===space?projectName():(w.packs.length?w.name:tr('Новый проект')))+'</span></button><button data-a="closeproject" data-n="'+i+('" class="x" aria-label="'+tr("Закрыть проект")+'" title="'+tr("Закрыть проект")+'">')+icon('X',12)+'</button></div>').join('')+'</div>'
}
function workspaceSave(){
 if(!autoEnabled)return null
 return sessionSave(spaces.map((w,i)=>i===space?park():w),space)
}
function auto(){
 const project=workspaceSave()
 if(project)rpc('auto',{project}).then(()=>info.last=true).catch(e=>toast((tr("Ошибка автосохранения —")+' ')+e.message))
}
window.pendingWorkspace=()=>studio.pending?workspaceSave():null
function validateProject(s){
 if(s.schema!==1||!Array.isArray(s.paths)||!Array.isArray(s.revisions))throw Error(tr("Неверный проект"))
 const validId=id=>id==null||id===''||typeof id==='string'&&(/^[A-F0-9]{20}$/.test(id)||/^paint:[a-f0-9]{32}$/.test(id))
 const validPair=([k,id])=>typeof k==='string'&&k.startsWith('assets/')&&validId(id)
 if(!Object.entries(s.edits||{}).every(validPair)||![...(s.undo||[]),...(s.redo||[])].every(a=>Array.isArray(a.patch)&&a.patch.every(tuple=>validPair(tuple)&&validId(tuple[2]))))throw Error(tr("Не удалось прочитать замены в проекте"))
}
async function loadProject(op,path){
 const r=await rpc(op,{path,session:op==='resume'||!packs.length&&spaces.length===1})
 if(!r)return
 const root=r.state,ws=r.session&&root.workspace
 const states=ws?[...ws.others]:[]
 states.splice(ws?ws.index:0,0,root)
 const {results,errors}=r.payload
 if(!results.length||errors.length&&!ws)throw Error(errors.join('\n')||tr("Неверный проект"))
 const loaded=new Map(results.map(p=>[p.path,prep(p)]))
 const records=states.map(s=>{
  validateProject(s)
  const list=ws?s.paths.map(path=>loaded.get(path)):results
  return {s,list}
 }).filter(r=>r.list.every(Boolean))
 if(!records.some(r=>r.list.length))throw Error(errors.join('\n')||tr("Нет доступных проектов"))
 if(errors.length&&op!=='resume')throw Error(errors.join('\n'))
 if(errors.length){
  if(!await confirmBox(tr("Часть проектов недоступна"),errors.join('\n')+tr("\nСохранить резервную копию сеанса и открыть доступные проекты?"),tr("Открыть")))return
  const backup=await rpc('backupSession')
  toast((tr("Копия сеанса —")+' ')+backup,9500)
 }
 if(records.some(({s,list})=>list.some((p,i)=>s.revisions[i]!==p.revision))&&!await confirmBox(tr("Изменились исходники"),tr("Часть паков отличается от сохранённой версии. Проверьте замены перед экспортом."),tr("Продолжить")))return
 const clients=new Map([['',{game:null,ru:{},en:{}}]])
 if(game)clients.set(game.name,{game,ru,en})
 const restored=[]
 for(const {s,list} of records){
  const v=info.versions.includes(s.version)?s.version:''
  if(!v&&s.version)toast(tr("Клиент из проекта не установлен. Выберите его в списке версий."))
  if(!clients.has(v)){
   const obj=await rpc('game',{version:v}),g=obj?prep(obj.pack):null
   let lang={}
   try{lang=JSON.parse(obj?.ru||'{}')}catch{}
   clients.set(v,{game:g,ru:lang,en:g?.json('assets/minecraft/lang/en_us.json')||{}})
  }
  await loadGenerated([...Object.entries(s.edits||{}),...(s.undo||[]).concat(s.redo||[]).flatMap(a=>a.patch).flatMap(([k,f,t])=>[[k,f],[k,t]])])
  restored.push({...blank(),...clients.get(v),packs:list,folders:Array.isArray(s.folders)?s.folders.filter(d=>typeof d==='string'&&d.endsWith('/')&&safeAssetPath(d.slice(0,-1))):[],name:s.draft?.name||clean(list[0]?.name)||tr("Новый проект"),session:s.session,templateCategory:s.templateCategory||'',
   draft:s.draft||{},key:String(s.key||''),current:list[+s.current]?+s.current:0,edits:s.edits||{},undo:s.undo||[],redo:s.redo||[],favorites:new Set(s.favorites)})
 }
 const old=[game,...packs].filter(Boolean)
 if(ws){
  spaces=restored
  const target=records.findIndex(r=>r.s===states[ws.active])
  space=target<0?records.findIndex(r=>r.list.length):target
 }else spaces[space]=restored[0]
 unpark(spaces[space])
 for(const p of old)if(p.id!==game?.id&&!byID(p.id))release(p.id)
 auto()
}
function index(){
 contentRevision++
 get=lookup(packs,game,edits)
 let all=new Set()
 for(let p of packs)for(let k of p.keys)if(k.startsWith('assets/')&&(k.endsWith('.png')||/\/(models|blockstates|items)\/.+\.json$/.test(k)||/\.(jem|jpm|properties)$/.test(k)))all.add(k)
 for(const k of game?.keys||[])if(k.includes('/blockstates/')&&k.endsWith('.json')||templateCategory&&(/\/(models|textures|items)\//.test(k)&&/\.(json|png)$/.test(k)))all.add(k)
 for(const k of Object.keys(edits))if(edits[k]&&/\.(json|png|mcmeta)$/.test(k))all.add(k)
 for(const p of packs)for(const k of p.keys)if(k.endsWith('.png.mcmeta'))all.add(k)
 const standard=new Set(all)
 for(const p of packs)for(const k of p.keys)if(k.startsWith('assets/'))all.add(k)
 names.clear()
 let lang={...ru},english={...en}
 for(const p of packs)for(const k of p.keys)if(k.endsWith('/lang/ru_ru.json'))Object.assign(lang,p.json(k));else if(k.endsWith('/lang/en_us.json'))Object.assign(english,p.json(k))
 for(const k of all){
  let d=describe(k),base=short(k),prefix=(d.item?'item':'block')+'.'+d.ns+'.'+d.id
  let title=(locale==='en'?english[prefix]:lang[prefix]||english[prefix])||base.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase())
  if(typeof title!=='string')title=base
  let type=d.type
  names.set(k,{title,type,extra:!standard.has(k),item:d.item,ns:d.ns,sub:subcategory(d)?.sub,search:[k,lang[prefix],english[prefix],base.replaceAll('_',' ')].join(' ').toLowerCase().replaceAll('ё','е')})
 }
 const order=Object.keys(categories)
 catalog=[...all].sort((a,b)=>order.indexOf(names.get(a).type)-order.indexOf(names.get(b).type)||a.localeCompare(b))
}
function refresh(reindex=false){
 if(!packs.length){clear();studio.reset();home();return}
 $('#home').hidden=true;$('#home').innerHTML='';$('main').hidden=false;$('#viewport').hidden=false
 if(reindex)index();else get=lookup(packs,game,edits)
 if(key&&!names.has(key)&&game?.index.has(key)){
  const d=describe(key);names.set(key,{title:short(key),type:d.type,item:d.item,ns:d.ns,search:key});catalog.unshift(key)
 }
 if(!key||!names.has(key)){
  key=catalog.find(k=>k.endsWith('/block/oak_planks.png')&&['all','block'].includes(category.value))||catalog.find(k=>names.get(k)?.type===category.value)||catalog.find(k=>!names.get(k).extra)||''
  reset(names.get(key)?.item)
 }
 applyFilter(false);renderPacks();renderScene()
}
function renderPacks(){
 const baseIcon=draft.icon?'data:image/png;base64,'+esc(draft.icon):main()?.image('pack.png')
 const packIcon=(p,i)=>i?p.image('pack.png'):baseIcon
 const packFormat=(p,i)=>!i&&draft.format?draft.format:p.format
 $('#packs').innerHTML=packs.map((p,i)=>'<div class="pack '+(i===current?'active':'')+'" draggable="'+(i>0)+'" data-pack="'+i+'" title="'+esc(p.path)+'">'+(packIcon(p,i)?'<img class="mini" src="'+packIcon(p,i)+'">':'<div class="mini">'+icon('Package',21)+'</div>')+'<div class="ellipsis space"><div class="ellipsis">'+esc(i?clean(p.name):projectName())+'</div><small>'+(i?tr("Источник"):tr("Основной"))+'<span class="format"> · '+(packFormat(p,i)?(tr("Формат")+' ')+esc(packFormat(p,i)):tr("Без формата"))+'</span></small></div>'+btn('packmenu','MoreHorizontal','',tr("Действия"))+'</div>').join('')
}
function applyFilter(first=true){
 syncPicker(category);syncPicker(filter)
 const scopePack=byID(scopeId)
 if(!scopePack)scopeId=''
 const where=$('#where')
 where.innerHTML=options({'':tr("Все паки"),...Object.fromEntries(packs.map(p=>[p.id,clean(p.name)]))},scopeId)
 syncPicker(where)
 $('[data-a=catalogMode]').classList.toggle('on',!folderView)
 $('[data-a=folderMode]').classList.toggle('on',folderView)
 $('[data-a=filter]').classList.toggle('on',!!resolution)
 const count={}
 catalogTotal=0
 const kind=pref('subcats')==='on'&&kindOf(category.value),subOn=!!kind
 if(!kind||!subcategories[kind].some(r=>r[0]===sub)&&sub!=='other')sub='all'
 let term=query.value.trim().toLowerCase().replaceAll('ё','е').split(/\s+/),f=filter.value,c=category.value
 const candidates=catalog.filter(k=>{
  const n=names.get(k)
  if(folderView?!packs.some(p=>p.index.has(k))&&!edits[k]:n.extra)return false
  catalogTotal++
  if(scopePack&&!get(scopePack,k,false))return false
  if(c!=='all'&&n.type!==c&&!(c==='mod'&&n.ns!=='minecraft'))return false
  if(!term.every(q=>n.search.includes(q)))return false
  switch(f){
  case 'changed':if(!Object.hasOwn(edits,k))return false;break
  case 'missing':if(get(main(),k,false)||!packs.slice(1).some(p=>p.index.has(k)))return false;break
  case 'fav':if(!favorites.has(k))return false;break
  case 'anim':if(!packs.some(p=>p.index.has(k+'.mcmeta')))return false;break
  case 'custom':if(!packs.some(p=>p.index.has(k.replace('/textures/','/models/').replace('.png','.json'))))return false;break
  case 'diff':if(new Set(packs.map(p=>{let src=get(p,k,false);return src?(src.crc[src.index.get(k)]??src.sizes[src.index.get(k)]):-1})).size<2)return false;break
  }
  return !resolution||dims.get(get(source(),k)?.image(k))===resolution
 })
 if(subOn)for(const k of candidates)if(!folder||k.startsWith(folder)){
  const v=names.get(k).sub||'other';count[v]=(count[v]||0)+1
 }
 const subset=subOn&&sub!=='all'?candidates.filter(k=>(names.get(k).sub||'other')===sub):candidates
 if(folderView)folderRoot=folderIndex(subset,!scopePack||scopePack===main()?folders:[])
 matched=folder?subset.filter(k=>k.startsWith(folder)):subset
 filtered=matched
 groups=pref('groups')==='on'?numberedGroups(filtered):new Map()
 groupMembers=new Map()
 if(groups.size){
  const member=groupMembers;for(const [h,list] of groups)for(const k of list)member.set(k,h)
  const seen=new Set();filtered=filtered.flatMap(k=>{const h=member.get(k);if(!h)return [k];if(seen.has(h))return [];seen.add(h);return openGroups.has(h)?groups.get(h):[h]})
 }
 const pills=$('#subcats');pills.hidden=!kind
 if(kind){
  const s=$('#subcat');s.innerHTML=[['all',tr("Все подкатегории")],...subcategories[kind],['other',tr("Прочее")]].filter(([v])=>v==='all'||v===sub||count[v]).map(([v,l])=>'<option value="'+v+'">'+esc(l)+(v==='all'?'':' · '+(count[v]||0))+'</option>').join('');s.value=sub;syncPicker(s)
 }
 if(checked)checked=first?new Set():new Set(matched.filter(k=>checked.has(k)))
 if(!first){
  const visible=new Set(filtered)
  selected=new Set([...selected].filter(k=>visible.has(k)))
  if(!visible.has(key)&&groupMembers.has(key))key=groupMembers.get(key)
 }
 if(first){selected.clear();key=filtered[0]||'';variant=0;reset(names.get(key)?.item)}
 if(!selected.size&&key&&filtered.includes(key))selected.add(key)
 const list=$('#list');list.innerHTML='<div style="height:'+filtered.length*46+'px"></div>'
 if(!filtered.length)list.innerHTML=('<div class="emptyNote">'+tr("Нет совпадений")+'</div>')
 if(first)list.scrollTop=0;else if(!list.scrollTop&&filtered.indexOf(key)>7)list.scrollTop=filtered.indexOf(key)*46-92
 renderFilterBar();renderTree();renderBulk()
 renderList();header();if(first)renderScene()
}
function renderFilterBar(){
 const labels={category:category.value!=='all'&&categories[category.value],sub:sub!=='all'&&$('#subcat').selectedOptions[0]?.textContent.split(' · ')[0],filter:filter.value!=='all'&&filters[filter.value],
  scope:scopeId&&clean(byID(scopeId)?.name),folder:folder&&folder.split('/').at(-2),resolution:resolution&&resolution+' px'}
 const bar=$('#scope')
 bar.innerHTML=Object.entries(labels).filter(([,label])=>label).map(([field,label])=>'<button data-a="unfilter" data-field="'+field+('" title="'+tr("Снять фильтр ·")+' ')+esc(field==='folder'?folder:label)+'"><span class="ellipsis">'+esc(label)+'</span>'+icon('X',11)+'</button>').join('')
 bar.hidden=!bar.childElementCount
}
function renderTree(reveal=true){
 const el=$('#folders')
 el.hidden=!folderView
 if(!folderView){folderRoot=null;el.replaceChildren();return}
 const draw=(node,depth)=>{
  const path=node.path,open=!depth||expanded.has(path),branch=!!node.children.size
  const label=depth?node.name:tr("Все папки")
  const toggle=branch&&depth?'<button data-a="expandDir" data-path="'+esc(path)+('" aria-label="'+tr("Развернуть или свернуть")+'" aria-expanded="')+open+'">'+icon(open?'ChevronDown':'ChevronRight',12)+'</button>':'<i></i>'
  const row='<div class="directory '+((depth?path:'')===folder?'active':'')+'" style="padding-left:'+Math.min(96,depth*11)+'px">'+toggle+
   '<button data-a="directory" data-path="'+(depth?esc(path):'')+'" title="'+esc(path)+'">'+icon(open&&branch?'FolderOpen':'Folder',14)+'<span class="ellipsis space">'+esc(label)+'</span><small>'+node.count+'</small></button></div>'
  return row+(open?[...node.children.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(child=>draw(child,depth+1)).join(''):'')
 }
 const top=el.scrollTop
 el.innerHTML=draw(folderRoot,0);el.scrollTop=top
 if(reveal&&folder)el.querySelector('.active')?.scrollIntoView({block:'nearest'})
}
function renderBulk(){
 const bar=$('#bulk'),button=$('[data-a=batch]')
 button.classList.toggle('on',!!checked)
 bar.hidden=!checked
 if(!checked){bar.replaceChildren();return}
 bar.innerHTML=('<label><input type="checkbox" id="checkAll" aria-label="'+tr("Выбрать весь список")+'">')+checked.size+' / '+matched.length+'</label><span class="space"></span>'+
  btn('batchApply','ArrowLeftRight',tr("Перенести"),current?tr("Перенести выбранные файлы"):tr("Выберите пак-источник"),'soft',!current||!checked.size)+btn('batch','X','',tr("Выйти из выбора"))
 const all=$('#checkAll')
 all.checked=!!matched.length&&checked.size===matched.length;all.indeterminate=checked.size>0&&!all.checked
 all.onchange=()=>{checked=new Set(all.checked?matched:[]);updateSelection()}
}
function updateSelection(){renderBulk();renderList();header();renderDetails()}
function thumb(k){
 let file=textureKey(k),p=get(source(),file)||packs.find(p=>p.index.has(file))
 return file.endsWith('.png')&&p?.image(file)?'<img class="mini" src="'+p.image(file)+'">':'<div class="mini muted">'+icon('Box',20)+'</div>'
}
function renderList(){
 let list=$('#list'),start=Math.max(0,Math.floor(list.scrollTop/46)-3)
 for(let row of list.querySelectorAll('.row'))row.remove()
 let html=''
 for(let i=start;i<Math.min(filtered.length,start+Math.ceil(list.clientHeight/46)+7);i++){
  let k=filtered[i],n=names.get(k),g=groups.get(k),inGroup=!g&&groupMembers.has(k)
  const open=g&&openGroups.has(k),label=g&&!open?name(k).replace(/[ _]?\d+$/,''):name(k)
  const tick=checked?'<input type="checkbox" data-mark="'+i+('" aria-label="'+tr("Выбрать")+' ')+esc(label)+'" '+(groupFiles(k).every(f=>checked.has(f))?'checked':'')+'>':''
  html+='<div class="row '+(selected.has(k)?'selected':'')+(inGroup?' member':'')+'" data-index="'+i+'" style="top:'+i*46+'px" title="'+esc(g&&!open?g.join('\n'):k)+'">'+tick+(g?'<button class="fold'+(open?' open':'')+'" data-a="group" data-k="'+esc(k)+'" aria-label="'+(open?tr("Свернуть"):tr("Развернуть"))+(' '+tr("группу")+'" aria-expanded="')+!!open+'">'+icon('ChevronRight',13)+'</button>':'')+thumb(k)+'<div class="ellipsis space"><div class="ellipsis">'+esc(label)+(g&&!open?'<span class="count">'+g.length+'</span>':'')+'</div><small class="ellipsis">'+esc(folderView?k.split('/').pop():(n.type==='block'||n.type==='item'?'':categories[n.type]+' · ')+short(k))+'</small></div>'+(favorites.has(k)?icon('Star',12):'')+(Object.hasOwn(edits,k)?'<i class="dot"></i>':'')+'</div>'
 }
 list.insertAdjacentHTML('beforeend',html)
 if(checked)for(const box of list.querySelectorAll('[data-mark]')){
  const files=groupFiles(filtered[+box.dataset.mark])
  box.indeterminate=!box.checked&&files.some(f=>checked.has(f))
  box.onchange=()=>{for(const k of files)if(box.checked)checked.add(k);else checked.delete(k);updateSelection()}
 }
}
const dims=new Map()
async function textureWidths(){
 const files={},urls=new Map(),widths=new Set()
 for(const k of catalog){
  if(!k.endsWith('.png'))continue
  const p=get(source(),k),url=p?.image(k)
  if(!url)continue
  if(dims.has(url))widths.add(dims.get(url))
  else{files[k]=p.id;urls.set(k,url)}
 }
 if(urls.size){
  const found=await rpc('dimensions',{files})
  for(const [k,[width]] of Object.entries(found)){dims.set(urls.get(k),width);widths.add(width)}
 }
 return [...widths].sort((a,b)=>a-b)
}
async function sizeFilter(){
 const widths=await wait(tr("Проверяю разрешения PNG…"),textureWidths)
 if(!widths)return
 if(await modal(tr("Ширина текстуры"),'<select id="widths">'+options({0:tr("Все разрешения"),...Object.fromEntries(widths.map(n=>[n,n+' px']))},resolution)+'</select>',tr("Применить"))){
  resolution=Number($('#widths').value);searchCatalog()
 }
}
function selectPack(i){
 faceHit=null
 if(studio.special){studio.go(key,packs[i]);return}
 if(pref('packOnly')==='on'&&i!==current)scopeId=i>0?packs[i].id:''
 current=i;resolution=0;studio.schedule();renderPacks();applyFilter(false);renderScene()
}
function selectKey(i,e={}){
 faceHit=null
 let k=filtered[i];if(!k)return
 if(studio.special||e.altKey||e.button===1){studio.go(k,source());return}
 if(e.shiftKey&&filtered.includes(key)){
  let j=filtered.indexOf(key);selected=new Set(filtered.slice(Math.min(i,j),Math.max(i,j)+1))
 }else if(e.ctrlKey){
  if(selected.has(k)&&selected.size>1){selected.delete(k);k=[...selected].at(-1)}
  else selected.add(k)
 }else selected=new Set([k])
 if(names.get(k).item!==names.get(key)?.item)reset(names.get(k).item)
 key=k;variant=0;renderList();header();studio.capture();studio.bar();studio.schedule()
 if(mode==='gallery'){$$('.item').forEach(el=>el.classList.toggle('selected',selected.has(filtered[+el.dataset.index])));renderDetails()}
 else renderScene()
}
let modeNames
onLanguage(()=>{modeNames={'3d':['Box','3D'],'2d':['Image','2D'],gui:['Square',tr("Инвентарь")],hand:['Hand',tr("В руке")],gallery:['LayoutGrid',tr("Галерея")]}})
function tools(){
 $('#tools').innerHTML=btn('reset','Focus','',tr("Сбросить камеру • F"))+btn('grid','Grid3X3','',tr("Сетка"),$('#grid').hidden?'':'on')+btn('spin',view.spin?'Pause':'Play','',tr("Автовращение"),view.spin?'on':'')+btn('light','Sun','',tr("Освещение"))+btn('color','Palette','',tr("Фон"))+btn('full','Expand','',tr("Полный экран • F11"))
}
const row=(k,v)=>'<div class="value"><span>'+esc(k)+'</span><span class="ellipsis" title="'+esc(v)+'">'+esc(v)+'</span></div>'
function renderDetails(){
 const p=source(),pane=$('#details')
 $('[data-a=fav]').innerHTML=icon('Star');$('[data-a=fav]').classList.toggle('on',favorites.has(key))
 $('#history').innerHTML=undo.length?undo.slice(-25).reverse().map(x=>'<div class="log ellipsis" title="'+esc(historyLabel(x))+'">'+esc(historyLabel(x))+'<small class="ellipsis">'+esc(historyNote(x))+'</small></div>').join(''):('<div class="muted">'+tr("Пока нет изменений")+'</div>')
 if(!key){pane.innerHTML=('<span class="small">'+tr("Выберите ресурс")+'</span>');return}
 let r=resolve(p,key,get,variant),file=r.primary,src=get(p,file),actual=get(p,key,false),url=file.endsWith('.png')&&src?.image(file),n=names.get(key)
 let graph=filesFor(p,key,get,true),noTexture=!filesFor(p,key,get,false,variant).size,related=[...graph].some(k=>k!==key&&k!==key+'.mcmeta')
 const quantity=checked?.size??selectedKeys().length
 let count=quantity>1||checked?' ('+quantity+')':''
 const buttonLabel=checked?tr("Перенести выбранное"):noTexture&&!count||!file.endsWith('.png')?tr("Перенести файлы"):get(main(),file,false)?tr("Заменить текстуру"):tr("Добавить текстуру")
 let can=!!current,original=Object.hasOwn(edits,key)||undo.some(x=>x.keys?.includes(key))
 pane.innerHTML='<h3>'+esc(name(key))+'</h3><div class="ellipsis muted">'+esc(categories[n?.type]||tr("Файл"))+' · '+esc(n?.ns)+'</div>'+
 (url?'<div class="checker"><img id="raw" src="'+url+'"></div>':'<div style="height:10px"></div>')+
 row(tr("Пак"),clean(p.name))+(url?'<div id="size"></div>'+(src.sizes[src.index.get(file)]?row(tr("Размер PNG"),kb(src.sizes[src.index.get(file)])):''):'')+
 (actual===p?'':row(tr("Файл"),actual?clean(actual.name):get(p,key)?.vanilla?tr("Из игры"):tr("Нет в паке")))+
 (src?.vanilla?('<div class="small">'+tr("Базовая текстура из клиента Java")+'</div>'):'')+
 ('<div class="path" title="'+tr("Скопировать путь")+'" data-a="copy"><span>')+esc(key).replaceAll('/','/<wbr>')+'</span>'+icon('Copy',14)+'</div>'+
 '<div id="issues" class="warn">'+esc(r.issues.join(' · '))+'</div>'+
 (n?.type==='mod'?('<div class="warn">'+tr("Правила мода не применяются")+'</div>'):'')+
 (can?btn('replace','ArrowLeftRight',buttonLabel+count,checked?tr("Проверить выбранные файлы"):buttonLabel,'primary',!quantity||!graph.size&&!count)+
 ((!noTexture&&(related||!key.endsWith('.png')))||count?btn('fullreplace','Layers',tr("С моделью и связями"),tr("Связанные файлы из выбранного пака"),'soft',!quantity||!graph.size&&!count):''):btn('add','Plus',tr("Добавить источник"),'','soft'))+
 btn('restore','RotateCcw',tr("Вернуть оригинал"),'','',!quantity||!original&&!count)+
 (url?btn('paint','Brush',tr("Рисовать"),tr("Открыть текстуру в редакторе пикселей")):'')+
 (isCode(key)||r.pieces[0]?.key?btn('json','FileJson',tr("Править JSON"),tr("Редактировать JSON")):'')+btn('origin','Network',tr("Откуда это взялось?"))
 if(url)bitmap(url).then(img=>{if(img&&$('#raw')?.getAttribute('src')===url)$('#size').innerHTML=row(tr("Разрешение"),img.width+' × '+img.height)})
}
function renderScene(){
 let rev=++revision;clear();observer?.disconnect()
 if(studio.draw()){renderDetails();return}
 const gal=mode==='gallery'
 $('#scene').hidden=gal;$('#gallery').hidden=!gal;$('#compare').hidden=gal;$('#bh').hidden=gal
 const scroll=$('#cards').scrollLeft;$('#gallery').innerHTML='';$('#cards').innerHTML='';$('#label').innerHTML=''
 let r=key?resolve(source(),key,get,variant):null
 const oldTab=$('#modes .on')?.getBoundingClientRect();$('#modes').innerHTML=Object.entries(modeNames).map(([m,[ic,t]])=>btn('mode-'+m,ic,t,t,mode===m?'on':'')).join('')+'<span class="space"></span>'+
 (!gal&&r?.variants.length>1?('<select id="variant" title="'+tr("Вариант модели")+'">')+options(Object.fromEntries(r.variants.map((v,i)=>[i,v.name])),variant)+'</select>':'')
 const tab=$('#modes .on')
 if(tab&&oldTab&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const r=tab.getBoundingClientRect()
  if(r.left!==oldTab.left)tab.animate([{transform:'translateX('+(oldTab.left-r.left)+'px) scaleX('+(oldTab.width/r.width)+')'},{transform:'none'}],{duration:180,easing:'ease-out',pseudoElement:'::after'})
 }
 if($('#variant'))$('#variant').onchange=e=>{variant=+e.target.value;faceHit=null;renderScene();studio.schedule()}
 tools();renderDetails()
 if(gal){
  const g=$('#gallery')
  g.innerHTML=filtered.map((k,i)=>'<div class="item '+(selected.has(k)?'selected':'')+'" data-index="'+i+'" title="'+esc(k)+'"><div class="slot"></div><div class="ellipsis">'+esc(name(k))+'</div><small class="ellipsis">'+esc(short(k))+'</small></div>').join('')
  observer=new IntersectionObserver(rows=>{
   for(const e of rows){
    let el=e.target.querySelector('.slot'),k=filtered[+e.target.dataset.index]
    if(e.isIntersecting&&k)show(el,source(),k,get,'3d',0,true);else remove(el)
   }
  },{root:g})
  for(const item of g.children)observer.observe(item)
  return
 }
 $('#big').classList.remove('empty')
 if(!key){
  $('#hint').textContent=tr("Выберите ресурс в каталоге")
  $('#cards').innerHTML=btn('texture','Brush',tr("Новая текстура"),'','soft')+btn('importPNG','Image',tr("Импорт PNG"),'','soft')+btn('add','Plus',tr("Добавить пак"),'','soft')
  return
 }
 $('#label').innerHTML='<b class="ellipsis">'+esc(name(key))+'</b><small class="ellipsis">'+esc(clean(source().name))+'<span class="slash">/</span>'+esc(short(key))+'</small>'
 $('#hint').innerHTML=('<span>'+tr("ЛКМ")+'</span> '+tr("Вращение")+' <span>'+tr("СКМ")+'</span> '+tr("Сдвиг")+' <span>'+tr("Колесо")+'</span> '+tr("Масштаб"))
 $('#axis').innerHTML='<svg width="61" height="55" viewBox="0 0 61 55"><g stroke-width="1.5"><path d="M29 32V12" stroke="#75c799"/><path d="M29 32 49 40" stroke="#ef767a"/><path d="M29 32 11 41" stroke="#72acff"/></g><g font-size="10" font-weight="600"><text x="25" y="10" fill="#75c799">Y</text><text x="51" y="46" fill="#ef767a">X</text><text x="2" y="47" fill="#72acff">Z</text></g></svg>'
 show($('#big'),source(),key,get,mode,variant).then(m=>{
  if(rev===revision&&m&&$('#issues'))$('#issues').textContent=m.info.issues.join(' · ')
 })
 $('#qty').textContent=packs.length
 $('#cards').innerHTML=packs.map((p,i)=>{
  const own=get(p,key,false),deps=[...resolve(p,key,get,variant).deps],custom=own||deps.some(k=>get(p,k,false))
  const changed=[key,...deps].some(k=>i?edits[k]===p.id:Object.hasOwn(edits,k))
  const label=changed?(i?tr("В основном"):edits[key]===null?tr("Удалён"):tr("Уже заменён")):own?tr("Из пака"):custom?tr("Свои файлы"):get(p,key)?.vanilla?tr("Из игры"):tr("Отсутствует")
  return '<div class="card '+(current===i?'active':'')+'" data-card="'+i+'"><div class="slot"></div><div class="cardname">'+(i?'':icon('Pin',14))+'<div class="space ellipsis" title="'+esc(clean(p.name))+'"><div class="ellipsis">'+esc(clean(p.name))+'</div><small class="ellipsis '+(changed?'applied':'')+'">'+label+'</small></div>'+(i?btn('quick','ArrowLeftRight','',tr("Перенести в основной"),'soft',!custom):'')+'</div></div>'
 }).join('')+(packs.length<2?btn('add','Plus',tr("Добавить пак"),'','soft'):'')
 $('#cards').scrollLeft=scroll
 const active=$('#cards .active')
 if(active)active.scrollIntoView({block:'nearest',inline:'nearest'})
 $$('#cards .slot').forEach((el,i)=>show(el,packs[i],key,get,mode,variant))
}
// Older projects store display strings only. Keep those intact, including custom names.
function historyLabel(action){
 if(action.merge)return tr("Перенос пака")
 if(action.sourceName!=null&&Array.isArray(action.keys))return action.keys.length===1?name(action.keys[0]):tr("Выбрано ресурсов —")+' '+action.keys.length
 return action.labelKey?tr(action.labelKey):action.label
}
function historyNote(action){
 if(action.sourceName!=null)return action.sourceName+' '+tr("· Файлов")+' '+action.fileCount
 if(action.recipeCount!=null)return action.recipeCount+' '+tr("файлов")
 return action.note
}
function commit(changes,keys,label,note,extra={}){
 const labelKey=extra.sourceName==null?label:undefined
 if(labelKey)label=tr(labelKey)
 let patch=[]
 for(const [k,to] of Object.entries(changes)){
  let from=Object.hasOwn(edits,k)?edits[k]:''
  if(from!==to)patch.push([k,from,to])
 }
 if(!patch.length&&!extra.base&&!extra.drafts&&!extra.folders){toast(tr("Изменений нет"));studio.bar();return}
 let action={patch,keys,label,labelKey,note,...extra};undo.push(action);redo=[];apply(action,2)
}
function apply(action,idx){
 if(!action)return
 if(action.base){
  const pos=packs.findIndex(p=>p.id===action.base[idx-1])
  if(pos<0)throw Error(tr("Не найдена основа для возврата"))
  ;[packs[0],packs[pos]]=[packs[pos],packs[0]];current=0
 }
 if(action.drafts)draft=action.drafts[idx-1]
 if(action.folders){folders=action.folders[idx-1];if(idx===1&&!folders.includes(folder))folder=''}
 contentRevision++
 for(let a of action.patch){if(a[idx]==='')delete edits[a[0]];else edits[a[0]]=a[idx]}
 refresh(!!action.base||action.patch.some(([k,from,to])=>!names.has(k)&&edits[k]||!edits[k]&&!packs.some(p=>p.index.has(k))));auto();toast((idx===1?(tr("Отмена —")+' '):'')+historyLabel(action))
}
function undoAction(){if(undo.length){redo.push(undo.pop());apply(redo.at(-1),1)}}
function redoAction(){if(redo.length){undo.push(redo.pop());apply(undo.at(-1),2)}}
let previewCamera=null
async function replace(full=false,batch=false,keys=selectedKeys()){
 const p=source()
 if(!current||!keys.length)return
 if(batch)full=true
 if(!full&&keys.length===1&&!filesFor(p,keys[0],get,false,variant).size)full=true
 const saved=cameraState(),canvas=$('#viewport')
 const before=main(),target=keys.includes(key)?key:keys[0]
 let plan,exact=batch,focus=target,flat=false
 const plans=new Map()
 function prepare(){
  if(!plans.has(exact))plans.set(exact,planTransfer({packs,game,edits,get,p,keys,full,exact,key,variant}))
  plan=plans.get(exact)
 }
 prepare()
 if(!Object.keys(plan.changes).length&&!batch){toast(plan.skipped.length?tr("Файлы отсутствуют в выбранном паке"):tr("Изменений нет"));return}
 const pane=label=>'<div><span>'+label+'</span><div class="slot"></div></div>'
 const html='<section class="review"><div class="route ellipsis">'+esc(clean(p.name))+' → '+esc(clean(before.name))+'</div>'+
  ('<div class="reviewBar"><span id="reviewName" class="ellipsis space"></span><button id="reviewMode">2D</button><button id="reviewReset" title="'+tr("Сбросить камеру")+'">')+icon('Focus')+'</button></div>'+
  '<div class="pair">'+pane(tr("Было"))+pane(tr("Станет"))+'</div>'+
  (batch?('<label class="reviewLinks"><input type="checkbox"> '+tr("Включить модели, анимации и связи")+'</label>'):'')+
  '<div id="reviewCount"></div><div id="reviewFiles"></div></section>'
 let slots=[]
 function display(k){
  focus=k
  $('#reviewName').textContent=k.replace(/^assets\//,'')
  $('#reviewName').title=k
  $('#reviewMode').textContent=flat?'3D':'2D'
  for(const button of $$('#reviewFiles [data-path]'))button.classList.toggle('on',button.dataset.path===k)
  const file=k.endsWith('.png.mcmeta')?k.slice(0,-7):k
  slots.forEach((el,i)=>{
   const read=i?plan.after:get
   el.classList.remove('empty')
   if(!read(before,file)&&!resolve(before,file,read).deps.size){remove(el);el.style.background='';el.classList.add('empty');return}
   show(el,before,file,read,flat?'2d':'3d',k===key?variant:0)
  })
 }
 function details(){
  const {changes,shared,affected,skipped,fixes}=plan,entries=Object.entries(changes)
  const rows=entries.map(([k,id])=>[k,!id?tr("Удаление"):id==='pending'?tr("Геометрия"):get(before,k,false)?tr("Замена"):tr("Добавление")])
  const files=$('#reviewFiles')
  files.replaceChildren()
  function section(title,list,open=false){
   if(!list.length)return
   const box=document.createElement('details')
   box.innerHTML='<summary>'+title+' · '+list.length+'</summary>'
   let n=0
   function more(){
    box.lastElementChild?.matches('.moreRows')&&box.lastElementChild.remove()
    box.insertAdjacentHTML('beforeend',list.slice(n,n+100).map(([k,label])=>'<button data-path="'+esc(k)+'" title="'+esc(k)+'"><span class="space ellipsis">'+esc(k.replace(/^assets\//,''))+'</span><small>'+esc(label)+'</small></button>').join(''))
    n+=100
    if(n<list.length){
     box.insertAdjacentHTML('beforeend',('<button class="moreRows">'+tr("Показать ещё")+'</button>'))
     box.lastElementChild.onclick=more
    }
   }
   box.ontoggle=()=>{if(box.open&&!n)more()}
   if(open){box.open=true;more()}
   files.append(box)
  }
  section(tr("Файлы"),rows,true)
  section(tr("Общие зависимости"),shared.map(([k,n])=>[k,(tr("Связей ·")+' ')+n]))
  section(tr("Связанные модели"),affected.map(k=>[k,tr("Связь")]))
  section(tr("Пропущено"),skipped.map(k=>[k,tr("Нет в источнике")]))
  if(!entries.length&&!skipped.length)files.textContent=tr("Выбранные файлы уже в основном паке.")
  files.scrollTop=0
  $('#reviewCount').textContent=(tr("Выбрано ·")+' ')+keys.length+('   '+tr("/   Изменений ·")+' ')+rows.length+(shared.length?('   '+tr("/   Общих ·")+' ')+shared.length:'')+(affected.length?('   '+tr("/   Связанных моделей ·")+' ')+affected.length:'')+(skipped.length?('   '+tr("/   Пропущено ·")+' ')+skipped.length:'')+(fixes.length?('   '+tr("/   Геометрия ·")+' ')+fixes.length:'')
  dlg.querySelector('[data-a=ok]').disabled=!rows.length
  display(focus)
 }
 let ok
 try{
  ok=await modal(tr("Проверка переноса"),html,tr("Применить"),tr("Отмена"),()=>{
   slots=$$('.pair .slot')
   previewCamera=saved;dlg.append(canvas)
   reset(describe(target).item)
   $('#reviewReset').onclick=()=>reset(describe(focus).item)
   $('#reviewMode').onclick=()=>{flat=!flat;display(focus)}
   $('#reviewFiles').onclick=e=>{const el=e.target.closest('[data-path]');if(el)display(el.dataset.path)}
   if(batch)$('.reviewLinks input').onchange=e=>{exact=!e.target.checked;prepare();details()}
   details()
  })
 }finally{
  for(const el of slots)remove(el)
  document.body.prepend(canvas);setCamera(saved);previewCamera=null;dlg.replaceChildren()
 }
 if(!ok)return
 const {changes,fixes}=plan
 if(fixes.length&&!await wait(tr("Переношу геометрию…"),async()=>{
  for(const fix of fixes){
   const text=JSON.stringify(fix.json,null,2),id=await rpc('paint',{json:text})
   generated.set(id,fix.json);changes[fix.model]='paint:'+id
  }
  return true
 }))return
 checked=null
 commit(changes,keys,keys.length===1?name(keys[0]):(tr("Выбрано ресурсов —")+' ')+keys.length,clean(p.name)+(' '+tr("· Файлов")+' ')+Object.keys(changes).length,{sourceName:clean(p.name),fileCount:Object.keys(changes).length})
}
async function loadGenerated(pairs){
 await Promise.all(pairs.filter(([k,v])=>isCode(k)&&String(v).startsWith('paint:')&&!generated.has(v.slice(6))).map(async([,v])=>{
  try{generated.set(v.slice(6),await (await fetch('/paint/'+v.slice(6)+'.json')).json())}catch{}
 }))
}
function restore(){
 let keys=selectedKeys(),changes={}
 for(let k of keys){
  if(Object.hasOwn(edits,k))changes[k]=''
  for(let a of undo)if(a.keys.includes(k))for(const [f] of a.patch)if(f===k||f===k+'.mcmeta'||a.keys.length===1)changes[f]=''
 }
 commit(changes,keys,"Возврат оригинала",name(key))
}
async function downloadPack(action){
 const n=await online(({curse:'curse',downloads:'saved'})[action]||'mod',info,game)
 if(!n)return
 await wait((tr("Открываю")+' ')+n+'…',()=>importPacks('fromDownloads',[n]))
 toast((tr("Добавлен")+' ')+n)
}
function exportMetadata(d){
 const m=main().json('pack.mcmeta'),missing=!main().index.has('pack.mcmeta')
 if(!missing&&d.description===undefined&&!d.format)return null
 if(!m?.pack&&!missing)throw Error(tr("Не удалось прочитать pack.mcmeta"))
 return JSON.stringify(metadata(m,d.description,d.format||(missing?game?.format||15:0),missing),null,2)
}
async function exportPack(){
 if(!main())return
 if(studio.dirty&&!await confirmBox(tr("Есть черновики"),tr("Неприменённые правки останутся во вкладках и не попадут в экспорт."),tr("Продолжить")))return
 if(!await studio.tools.preflight())return
 const previous=draft
 draft={name:projectName(),...draft}
 const mixed=packs.some(p=>p.format!==main().format)
 let ok=await modal(tr("Экспорт ресурс-пака"),buildExport(main(),draft,info,game,icon,esc,options,dirtyCount(),mixed),tr("Экспорт"),tr("Отмена"),()=>{
  editor=mountEditor(dlg,main(),draft,info,esc,mixed)
 })
 editor=null
 if(dlg.returnValue==='online'){
  auto()
  try{await downloadPack('online')}catch(e){toast(e.message)}
  return exportPack()
 }
 if(!ok){draft=previous;return}
 renderPacks();studio.bar();auto()
 const meta=exportMetadata(draft)
 const remaining=draft.mode==='write'&&spaces.length>1?sessionSave(spaces.filter((_,i)=>i!==space),0):null
 let path=await wait(tr("Собираю ресурс-пак…"),()=>rpc('export',{remaining,folders,name:draft.name,mode:draft.mode,main:main().id,changes:edits,icon:draft.icon,meta}))
 if(path)toast((tr("Готово —")+' ')+path,9500)
}

function assetActions(){
 return [['texture','Brush',tr("Новая текстура")],['importPNG','Image',tr("Импорт PNG")],['model','FileJson',tr("Новая модель")],['dir','FolderPlus',tr("Новая папка")]]
}
async function createAsset(type,dir=folder){
 if(!main())return
 const item=await newAsset({type,edits,size:pref('textureSize'),folder:dir,key,dlg,esc,icon,options,rpc,modal,base:main(),get,folders})
 if(!item)return
 const {path,id}=item
 if(type==='dir'){
  if(studio.special)studio.open('view')
  current=0;resetBrowser({folderView:true,folder:path})
  let part=''
  for(const name of path.split('/').filter(Boolean)){part+=name+'/';expanded.add(part)}
  selected.clear();query.value='';category.value=filter.value='all';resolution=0
  commit({},[],"Новая папка",path,{folders:[folders,[...folders,path]]})
  renderTree(true)
 }else{
  const labels={texture:"Новая текстура",model:"Новая модель",importPNG:"Импорт PNG"}
  commit({[path]:id},[path],labels[type],short(path))
  if(type==='importPNG')studio.go(path,main())
  else studio.open(type==='model'?'json':'paint',{key:path,file:path,id:main().id})
 }
}
async function mergePack(p){
 if(!p||p===main()||!packs.includes(p)||dlg.open||busy)return
 const changes=await mergeDialog({source:p,base:main(),baseName:projectName(),get,edits,dlg,modal,esc,icon,options,mode:pref('mergeMode'),keep:pref('keepEdits')==='on'})
 if(!changes)return
 const keys=Object.keys(changes)
 commit(changes,keys,"Перенос пака",clean(p.name),{sourceName:clean(p.name),fileCount:keys.length,merge:true})
}
async function packForm(create){
 if(!create&&!main())return
 const pack=create?{format:15,path:'',json:()=>null,image:()=>''}:main()
 const data=create?{name:tr("Мой ресурс-пак"),target:game?.name||info.versions[0]||'manual',format:game?.format||15}:{...draft,name:projectName()}
 const versions=clientList()
 const choices=[...(create?[]:[['',tr("Исходный")+' · '+pack.format]]),...versions.map(([v,label])=>[v,'Java '+label]),['manual',tr("Ввести номер…")]]
 if(!choices.some(([v])=>v===data.target)&&data.target)data.target='manual'
 let parent=''
 const form={create,choices,
  starter:create?'<div class="space">'+tr("Начальная категория")+'<select id="starter">'+options({all:tr("Все ресурсы"),block:tr("Блоки"),item:tr("Предметы"),model:tr("Модели JSON")},'all')+'</select></div>':'',
  foot:create?'<div class="packParent"><button class="soft" id="parentPick">'+icon('FolderOpen',15)+tr("Папка проекта")+'</button><span class="ellipsis">'+tr("Автоматически · Packsmith")+'</span></div>':'',
  note:v=>v&&v!=='manual'&&!info.versions.includes(v)?tr("Клиент будет загружен для предпросмотра."):create?tr("Создаётся пустой пак. Ванильные ресурсы не попадут в экспорт."):tr("Свойства сохраняются в проекте и применяются при экспорте.")
 }
 const title=create?tr("Создать ресурс-пак"):tr("Свойства проекта")
 const ok=await modal(title,buildExport(pack,data,info,game,icon,esc,options,0,false,form),create?tr("Создать"):tr("Применить"),tr("Отмена"),()=>{
  metaEditor=mountEditor(dlg,pack,data,info,esc,false,form)
  if(create)$('#parentPick').onclick=async()=>{
   const p=await rpc('chooseParent')
   if(!p||!dlg.open||!$('#parentPick'))return
   parent=p;const label=$('.packParent span');label.textContent=label.title=p
  }
  $('#outname').focus();$('#outname').select()
 })
 const next=ok?metaEditor.read():null
 metaEditor=null
 if(!ok)return
 const kind=create?$('#starter').value:''
 const v=next.target
 await wait(v&&v!=='manual'&&!info.versions.includes(v)?tr("Скачиваю Minecraft")+' '+v+'…':tr("Читаю ресурсы…"),async()=>{
  let client=game,lang=ru
  if(v&&v!=='manual'&&v!==game?.name){
   const obj=await rpc('game',{version:v})
   if(!obj)throw Error(tr("Клиент не найден"))
   client=prep(obj.pack)
   try{lang=JSON.parse(obj.ru||'{}')}catch{lang={}}
  }
  if(client?.format){
   if(!info.versions.includes(client.name))info.versions.unshift(client.name)
   info.formats[client.name]=client.format
  }
  if(v&&v!=='manual'){
   if(!client?.format)throw Error(tr("Укажите целый номер формата"))
   next.format=client.format
  }
  if(!create){
   if(client!==game){const old=game;game=client;ru=lang;en=client.json('assets/minecraft/lang/en_us.json')||{};if(old)release(old.id);index()}
   if(JSON.stringify(next)!==JSON.stringify(draft))commit({},[],"Свойства проекта",next.name,{drafts:[draft,next]})
   else{refresh();auto()}
   return
  }
  const meta=metadata(null,next.description??'',next.format||15,true)
  const result=await rpc('template',{name:next.name,parent,meta,icon:next.icon})
  if(!result.results.length)throw Error(result.errors.join('\n'))
  const base=prep(result.results[0])
  if(packs.length){spaces[space]=park();space=spaces.length}
  const w={...blank(),packs:[base],game:client,ru:lang,en:client?.json('assets/minecraft/lang/en_us.json')||{},
   templateCategory:kind,name:next.name,draft:{name:next.name,target:v,format:next.format}}
  spaces[space]=w;unpark(w)
  category.value=kind;applyFilter();studio.capture();auto()
 })
}

let dragPack=null
function endPackDrag(){
 dragPack=null
 $('#packs .dropBase')?.classList.remove('dropBase')
}
$('#packs').addEventListener('dragstart',e=>{
 const row=e.target.closest('.pack')
 if(!row||+row.dataset.pack===0){e.preventDefault();return}
 dragPack=packs[+row.dataset.pack]
 e.dataTransfer.effectAllowed='copy'
 e.dataTransfer.setData('application/x-packsmith-pack',dragPack.id)
 $('#packs [data-pack="0"]').classList.add('dropBase')
})
document.addEventListener('dragend',endPackDrag)
function packMenu(el,i){
 menu(el,[...(i?[['mergePack','Layers',tr("Перенести пак в основной…")]]:[['properties','Settings',tr("Свойства проекта")],...assetActions()]),null,['primary','Star',tr("Сделать основным"),'',i===0],['rebase','RefreshCw',tr("Обновить основу…"),'',i===0],['revealpack','FolderOpen',tr("Показать в проводнике")],null,['remove','Trash2',i===0?tr("Основной пак нельзя удалить"):tr("Удалить из проекта"),'',i===0,'danger']],{i})
}
function context(e){
 if(!key)return
 let off=!current,card=e.target?.closest?.('[data-card]'),ci=card?+card.dataset.card:0
 menu(e,[['openview','Plus',tr("В новой вкладке"),tr("Alt+клик")],['origin','Network',tr("Откуда это взялось?")],['json','FileJson',tr("Редактировать JSON")],['split','Columns2',tr("Разделить просмотр")],null,['replace','ArrowLeftRight',tr("Перенести текстуру"),'Enter',off],['fullreplace','Layers',tr("С моделью и связями"),'',off],['restore','RotateCcw',tr("Вернуть оригинал")],['paint','Brush',tr("Рисовать")],null,['mode-3d','Box',tr("Открыть в 3D")],['mode-2d','Image',tr("Посмотреть PNG")],['fav','Star',favorites.has(key)?tr("Убрать из избранного"):tr("В избранное")],null,['copy','Copy',tr("Скопировать путь")],['reveal','FolderOpen',tr("Показать в проводнике")],...(ci>0?[null,['remove','Trash2',tr("Убрать пак из сравнения"),'Del',false,'danger']]:[])],{i:ci})
}
let addActions
onLanguage(()=>{addActions=[['online','modrinth',tr("Найти на Modrinth")],['curse','curseforge',tr("Скачать с CurseForge")],['downloads','Download',tr("Мои загрузки")],null,['zip','FileArchive',tr("Добавить ZIP"),'Ctrl+O'],['folder','FolderPlus',tr("Добавить папку")],['local','Package',tr("Из .minecraft")]]})
async function act(a,b){
 let off=!packs.length
 if(a==='rebase'&&b?.closest('#menu')&&menuContext.i>0){studio.open('rebase',{target:packs[menuContext.i].id});return}
 if(studio.action(a,b))return
 if(!off&&studio.atHome&&['mergeCurrent','properties','dir','texture','model','importPNG','local','folder','zip','online','curse','downloads','import','export','save','undo','redo','left','right'].includes(a))studio.resume()
 if(a.startsWith('mode-')){if(studio.special)studio.open('view');mode=a.slice(5);renderScene();studio.schedule();return}
 switch(a){
 case 'cancel':dlg.close();break
 case 'ok':if(editor)draft=editor.read();dlg.close('yes');break
 case 'online':case 'curse':case 'downloads':{
  if(dlg.open&&editor){draft=editor.read();dlg.close('online');return}
  await downloadPack(a);break
 }
 case 'cardsview':case 'listview':{
  libraryMode=a==='listview'?'list':'grid'
  localStorage.setItem('packsView',libraryMode)
  for(const el of $$('.switch button'))el.classList.toggle('on',el===b)
  localOptions($('#localq').value)
  break
 }
 case 'file':menu(b,[['template','FilePlus',tr("Создать ресурс-пак")],...(!off?[['properties','Settings',tr("Свойства проекта")],...assetActions()]:[]),null,...addActions,null,['home','House',tr("Главная")],['new','FilePlus',tr("Новый проект"),'',off],['load','FolderOpen',tr("Открыть проект")],['save','Save',tr("Сохранить проект"),'Ctrl+S',off],['export','Download',tr("Экспорт"),'Ctrl+E',off],null,['recipeSave','Save',tr("Сохранить рецепт"),'',off],['recipeRead','FolderOpen',tr("Применить рецепт"),'',off],null,['help','Info',tr("Справка")]]);break
 case 'add':menu(b,[...addActions,null,...assetActions()]);break
 case 'template':case 'properties':await packForm(a==='template');break
 case 'mergePack':await mergePack(packs[menuContext.i]);break
 case 'mergeCurrent':await mergePack(source());break
 case 'dir':case 'texture':case 'model':case 'importPNG':await createAsset(a,b?.closest('#menu')?menuContext.dir:undefined);break
 case 'edit':menu(b,[['undo','Undo2',tr("Отменить"),'Ctrl+Z',!undo.length],['redo','Redo2',tr("Повторить"),'Ctrl+Y',!redo.length],null,['replace','ArrowLeftRight',tr("Перенести текстуру"),'Enter',!current],['fullreplace','Layers',tr("С моделью и связями"),'',!current],['restore','RotateCcw',tr("Вернуть оригинал"),'',off]]);break
 case 'view':menu(b,[['home','House',tr("Главная")],['commands','Search',tr("Все команды"),'Ctrl+Shift+P'],['changes','History',tr("Журнал изменений")],null,['left','PanelLeft',tr("Каталог")],['right','PanelRight',tr("Свойства")],['grid','Grid3X3',tr("Сетка")],['reset','Focus',tr("Сбросить камеру"),'F'],['full','Expand',tr("Полный экран"),'F11'],null,['settings','Palette',tr("Тема и шрифт…")],['credits','BookOpen',tr("Лицензии")]]);break
 case 'zip':case 'folder':case 'import':await wait(tr("Читаю ресурсы…"),()=>importPacks(a==='import'?'local':a));break
 case 'local':
  if(!packs.length){$('.welcome').hidden=true;$('.nav .on')?.classList.remove('on');$('.nav [data-a=local]').classList.add('on');$('#localq').value='';localOptions();$('#localq').focus();return}
  if(await modal(tr("Ресурс-паки Minecraft"),library(),tr("Добавить"),tr("Отмена"),initLibrary))await wait(tr("Читаю ресурсы…"),()=>importPacks('local'))
  dlg.innerHTML='';break
 case 'changes':await modal(tr("Журнал изменений"),changelog(esc,info,icon),null);break
 case 'new':{
  if(!off&&!await confirmBox(tr("Закрыть проект?"),tr("Новый проект займёт место автосохранения. Сначала сохраните нужные изменения через Ctrl+S."),tr("Закрыть")))return
  for(let p of packs)release(p.id)
  clearTimeout(debounce);resetBrowser();studio.reset();mode='3d';variant=0;templateCategory='';draft={};folders=[];packs=[];key='';current=0;edits={};undo=[];redo=[];favorites.clear();selected.clear();resolution=0;query.value='';filter.value=category.value='all';refresh()
  break
 }
 case 'load':case 'resume':case 'recent':
  if(a==='resume'&&spaces.length>1){const n=spaces.findIndex((w,i)=>i!==space&&w.packs?.length);if(n>=0){switchProject(n);break}}
  if(!off&&!await confirmBox(tr("Открыть другой проект?"),tr("Автосохранение будет заменено. Сохраните текущий проект через Ctrl+S, чтобы вернуться к нему."),tr("Открыть")))return
  await wait(tr("Открываю проект…"),()=>loadProject(a,a==='recent'?info.recent[+b.dataset.n]:undefined));break
 case 'save':if(!off&&await rpc('save',{project:project()}))toast(tr("Проект сохранён"));break
 case 'export':await exportPack();break
 case 'icon':{
  let image=await rpc('icon');if(image)(metaEditor||editor)?.setIcon(image);break
 }
 case 'undo':undoAction();break
 case 'redo':redoAction();break
 case 'replace':await replace(false,!!checked);break
 case 'fullreplace':await replace(true);break
 case 'restore':restore();break
 case 'quick':{
  const keys=groupFiles(key)
  selectPack(+b.closest('[data-card]').dataset.card);await replace(!key.endsWith('.png'),false,keys);break
 }
 case 'packmenu':packMenu(b,+b.closest('[data-pack]').dataset.pack);break
 case 'group':{const h=b.dataset.k;if(openGroups.has(h))openGroups.delete(h);else openGroups.add(h);applyFilter(false);renderScene();studio.schedule();break}
 case 'catalogMode':case 'folderMode':
  folderView=a==='folderMode';folder='';checked=null;searchCatalog();break
 case 'expandDir':{
  const path=b.dataset.path
  if(expanded.has(path))expanded.delete(path);else expanded.add(path)
  renderTree(false);studio.schedule();break
 }
 case 'directory':
  folder=b.dataset.path;expanded.add(folder);if(compactCatalog.matches)setFilterPanel(false);searchCatalog();break
 case 'batch':checked=checked?null:new Set();updateSelection();break
 case 'batchApply':await replace(true,true);break
 case 'unfilter':
  switch(b.dataset.field){
   case 'scope':scopeId='';break
   case 'folder':folder='';break
   case 'category':category.value='all';sub='all';break
   case 'sub':sub='all';break
   case 'filter':filter.value='all';break
   case 'resolution':resolution=0;break
  }
  searchCatalog();break
 case 'newtab':{
  const pref=localStorage.getItem('newTab')||'ask'
  if(pref==='copy'&&!off)return act('duplicate')
  if(pref==='project')return act('newproject')
  menu(b,[['duplicate','Copy',tr("Копия этой вкладки"),'Ctrl+T',off],null,['template','FilePlus',tr("Создать ресурс-пак")],['newproject','FilePlus',tr("Новый проект")],['openproject','FolderOpen',tr("Открыть проект…")]]);break
 }
 case 'newproject':addProject();break
 case 'openproject':addProject();await act('load');break
 case 'switchproject':switchProject(+b.dataset.n);break
 case 'closeproject':await closeProject(+b.dataset.n);break
 case 'primary':{
  let i=menuContext.i
  if(undo.length&&!await confirmBox(tr("Сменить основной пак?"),tr("При смене основы история и замены будут сброшены."),tr("Сменить")))return
  draft={};folders=[];templateCategory='';packs.unshift(...packs.splice(i,1));current=0;undo=[];redo=[];edits={};refresh(true);auto();break
 }
 case 'remove':{
  let i=menuContext.i;if(!(i>0)||!packs[i])break
  let id=packs[i].id
  if(studio.hasPack(id)||[...undo,...redo].some(step=>step.base?.includes(id)||step.patch.some(x=>x.includes(id)))){toast(tr("Этот пак используется в истории или открытых черновиках."));return}
  const gone=clean(packs[i].name);packs.splice(i,1);current=0;refresh(true);auto();release(id);toast(tr("Пак «")+gone+tr("» убран из проекта"));break
 }
 case 'revealpack':rpc('reveal',{id:packs[menuContext.i].id});break
 case 'reveal':rpc('reveal',{id:(get(source(),key,false)||source()).id,key});break
 case 'fav':if(key){if(favorites.has(key))favorites.delete(key);else favorites.add(key);refresh();auto()}break
 case 'copy':await rpc('copy',{text:key});toast(tr("Путь скопирован"));break
 case 'history':await modal(tr("История проекта"),'<pre>'+esc(undo.map(x=>historyLabel(x)+' — '+historyNote(x)+'\n'+x.patch.map(s=>s[0]).join('\n')).join('\n\n')||tr("Пока без изменений"))+'</pre>',tr("Закрыть"),'');break
 case 'toggleFilters':setFilterPanel($('#filterPanel').hidden);break
 case 'filter':await sizeFilter();break
 case 'grid':$('#grid').hidden=!$('#grid').hidden;tools();break
 case 'reset':reset(names.get(key)?.item);break
 case 'spin':view.spin=!view.spin;tools();invalidate();break
 case 'light':view.light=view.light===1?1.35:view.light===1.35?.65:1;invalidate();break
 case 'color':{
  let colors=['','#373737','#858585','#111111'],s=document.documentElement.style;s.setProperty('--stage',colors[(colors.indexOf(s.getPropertyValue('--stage'))+1)%colors.length]);break
 }
 case 'left':case 'right':{
  let el=$('#'+a);el.hidden=!el.hidden
  columns();break
 }
 case 'full':rpc('full');break
 case 'credits':await modal(tr("Компоненты"),'<pre>'+esc(await rpc('credits'))+'</pre>',tr("Закрыть"),'');break
 case 'language':await changeLanguage(b.dataset.v);break
 case 'settingsPage':settingsPage=+b.dataset.n;updateSettings();break
 case 'settings':
  settingsPage=0
  await modal(tr("Настройки"),'<div class="settings">'+settingsSheet()+'</div>',null,'',()=>skinPreviews(dlg))
  if(dlg.returnValue==='changes')act('changes')
  break
 case 'versionLog':dlg.close('changes');break
 case 'theme':case 'font':case 'skin':{
  localStorage.setItem(a,b.dataset.v);applyLook()
  if(a==='font'){categoryLabel();adaptSearch()}
  if(needMc())loadMcFont()
  const redraw=()=>updateSettings('[data-a='+a+'][aria-pressed=true]')
  redraw();if(a==='font'&&mcFont)mcFont.then(redraw)
  if(a==='skin'&&mode==='hand'&&packs.length)renderScene()
  break
 }
 case 'pref':case 'prefReset':{
  if(a==='prefReset'){if(!await confirmBox(tr("Сбросить настройки?"),tr("Тема, шрифт, иконки и остальные настройки вернутся к значениям по умолчанию."),tr("Сбросить")))return;for(const k of [...Object.keys(prefs),'theme','font','skin'])localStorage.removeItem(k);await changeLanguage('ru')}
  else localStorage.setItem(b.dataset.k,b.dataset.v)
  applyLook()
  const k=a==='pref'?b.dataset.k:''
  if(needMc())loadMcFont()
  if(!k||['icons','packOnly','groups','subcats'].includes(k))rerender()
  if(!k||k==='spin'){view.spin=pref('spin')==='on';tools()}
  if(!k||k==='grid3d')$('#grid').hidden=pref('grid3d')==='off'
  invalidate()
  if(!k)return act('settings')
  updateSettings('[data-k='+k+'][aria-pressed=true]')
  break
 }
 case 'updCheck':checkUpdate(true);break
 case 'updInstall':$('#update').hidden=false;dlg.close();installUpdate();break
 case 'updLater':if(upd.state!=='loading'&&upd.state!=='restart'){$('#update').hidden=true;if(upd.version)localStorage.setItem('skipUpdate',upd.version)}break
 case 'help':await modal('Packsmith · Java Edition',('<p>'+tr("Создайте проект из ZIP или папок. Через «Загрузить» доступны Modrinth, CurseForge и ранее скачанные архивы. Добавьте основной пак, а затем источники. Выберите ресурс слева и вариант внизу. ПКМ открывает действия. Для нескольких файлов используйте Ctrl или Shift. Либо откройте «Папки», выберите папку и нажмите значок галочки рядом с ней. Отметьте файлы и нажмите «Перенести».")+'</p><p>'+tr("Раздел «Состояния блоков» показывает формы из локального клиента с текстурами паков. Для переноса всех связанных ресурсов используйте «С моделью и связями».")+'</p><p>'+tr("Ctrl+T дублирует вид, Alt+клик открывает ресурс во вкладке, Ctrl+W её закрывает. В JSON и рисовании Ctrl+Enter применяет правки к сборке. Все команды доступны через Ctrl+Shift+P.")+'</p><p>'+tr("Проект хранит пути к исходникам. Не перемещайте их до экспорта. Ctrl+S сохраняет проект, Ctrl+E собирает готовый пак. «Продолжить работу» на главной восстанавливает все открытые проекты, вкладки и черновики.")+'</p><p>'+tr("Вид в игре может отличаться. Динамические модели, правила модов, шейдеры и смена формата версии не эмулируются.")+'</p>'),tr("Закрыть"),'');break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');$('#menu').hidden=true
 if(!b?.closest('#menu'))faceHit=null
 if(e.target.closest('[data-mark]'))return
 if(b){act(b.dataset.a,b);return}
 let row=e.target.closest('[data-index]'),pack=e.target.closest('[data-pack]'),card=e.target.closest('[data-card]'),local=e.target.closest('[data-local]')
 if(local){
  const n=info.local[+local.dataset.local],i=chosen.indexOf(n);if(i<0)chosen.push(n);else chosen.splice(i,1);paintSelection()
 }else if(row)selectKey(+row.dataset.index,e)
 else if(pack)selectPack(+pack.dataset.pack)
 else if(card&&!dragged)selectPack(+card.dataset.card)
})
document.addEventListener('dblclick',e=>{
 if(e.target.closest('.item'))act('mode-3d')
 else if(e.target.closest('#big'))act('reset')
})
document.addEventListener('contextmenu',e=>{
 e.preventDefault()
 if(textMenu(e)||dlg.open||$('#online').open||!packs.length)return
 let row=e.target.closest('[data-index]'),pack=e.target.closest('[data-pack]'),card=e.target.closest('[data-card]')
 if(pack){packMenu(e,+pack.dataset.pack);return}
 const dir=e.target.closest('.directory')?.querySelector('[data-path][data-a=directory]')
 if(dir){menu(e,assetActions(),{dir:dir.dataset.path});return}
 if(card)selectPack(+card.dataset.card)
 if(row&&!selected.has(filtered[+row.dataset.index]))selectKey(+row.dataset.index)
 faceHit=e.target.closest('#big')?pickFace($('#big'),e.clientX,e.clientY):null
 if(row||card||e.target.closest('#big,#details'))context(e)
})
let drag=null,dragged=false
document.addEventListener('pointerdown',e=>{
 dragged=false
 if(e.button===2)return
 const h=e.target.closest('.handle'),slot=e.target.closest('#scene .slot,#cards .slot,#bench .slot,.pair .slot');if(!h&&!slot)return
 drag={x:e.clientX,y:e.clientY,h:h?.id,pan:e.button===1||e.shiftKey}
 ;(h||slot).setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove',e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY
 if(Math.abs(dx)+Math.abs(dy)>1)dragged=true
 if(drag.h){
  let h=drag.h,side=h==='lh'?'left':h==='rh'?'right':'bottom'
  const value=side==='bottom'?Math.max(145,Math.min(innerHeight*.48,innerHeight-e.clientY-27)):Math.max(190,Math.min(innerWidth*.33,side==='left'?e.clientX:innerWidth-e.clientX))
  document.documentElement.style.setProperty('--'+side,value+'px')
 }else if(drag.pan){view.dx+=dx;view.dy+=dy}
 else{view.y+=dx*.011;view.x+=dy*.011}
 invalidate()
})
document.addEventListener('pointerup',()=>{if(drag&&!dlg.open)studio.schedule();drag=null})
document.addEventListener('pointercancel',()=>drag=null)
document.addEventListener('wheel',e=>{
 if(!e.target.closest('#scene .slot,#cards .slot,#bench .slot,.pair .slot'))return
 if(e.shiftKey)return
 if(!dlg.open)studio.schedule();e.preventDefault();view.zoom=Math.max(.2,Math.min(14,view.zoom*Math.exp(-e.deltaY*.001)));invalidate()
},{passive:false})
document.addEventListener('keydown',e=>{
 if(e.ctrlKey&&['Enter','KeyS','KeyE','KeyP'].includes(e.code)&&e.target.closest('.cm-editor')&&!dlg.open&&!busy){
  const cmd=e.code==='KeyP'?(e.shiftKey?'commands':''):{Enter:'applydoc',KeyS:'save',KeyE:'export'}[e.code]
  if(cmd){e.preventDefault();e.stopPropagation();act(cmd)}
 }
},true)
document.addEventListener('keydown',e=>{
 if(dlg.open||$('#online').open||busy)return
 const shortcut=e.ctrlKey?(e.shiftKey&&e.code==='KeyP'?'commands':{KeyT:'duplicate',KeyW:'closetab',Tab:'nexttab',Enter:'applydoc'}[e.code]):''
 if(shortcut&&(shortcut==='commands'||packs.length)){e.preventDefault();act(shortcut);return}
 if(e.target.closest('.cm-editor')&&!(e.ctrlKey&&['KeyS','KeyE','KeyO'].includes(e.code)))return
 if(e.key==='Enter'&&e.target.closest('button'))return
 if(e.key==='Escape'){$('#menu').hidden=true;return}
 if(e.key==='F11'){e.preventDefault();act('full');return}
 if(e.target.matches('input,textarea')&&!['KeyE','KeyS','KeyO','KeyF'].some(code=>e.ctrlKey&&code===e.code))return
 if(e.target.matches('select')&&!e.ctrlKey)return
 if(studio.atHome&&!e.ctrlKey)return
 if(studio.special&&!e.ctrlKey&&e.key==='Enter')return
 if(e.key==='Delete'&&!e.ctrlKey&&current>0){menuContext={i:current};act('remove');return}
 const action=e.ctrlKey?{KeyS:'save',KeyO:'zip',KeyZ:'undo',KeyY:'redo',KeyE:'export'}[e.code]:{KeyF:'reset',Enter:'replace'}[e.code]
 if(action){e.preventDefault();act(action)}
 if(e.ctrlKey&&e.code==='KeyF'){e.preventDefault();let field=packs.length&&!studio.atHome?query:$('#localq');field?.focus();field?.select()}
 if(['ArrowDown','ArrowUp'].includes(e.key)&&filtered.length&&packs.length){
  e.preventDefault();let i=Math.max(0,Math.min(filtered.length-1,filtered.indexOf(key)+(e.key==='ArrowDown'?1:-1)))
  selectKey(i,e);$('#list').scrollTop=i*46-100
 }
})
document.addEventListener('dragover',e=>{e.preventDefault();if(dragPack){e.dataTransfer.dropEffect=e.target.closest('[data-pack="0"]')?'copy':'none';return}if(!busy&&!dlg.open&&!$('#online').open)$('#drop').hidden=false})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true})
document.addEventListener('drop',e=>{
 e.preventDefault();$('#drop').hidden=true;if(busy||dlg.open||$('#online').open)return
 if(dragPack){const p=dragPack;endPackDrag();if(e.target.closest('[data-pack="0"]'))mergePack(p);return}
 const files=Array.from(e.dataTransfer.files)
 if(!files.length)return
 if(studio.atHome)studio.resume()
 wait(tr("Добавляю паки…"),()=>importPacks('drop',files))
})
let debounce
function searchCatalog(){
 clearTimeout(debounce)
 if(studio.special)studio.open('view')
 applyFilter();studio.schedule()
}
query.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(searchCatalog,140)}
onLanguage(()=>{
 category.innerHTML=options(categories,category.value||'all')
 filter.innerHTML=options(filters,filter.value||'all')
 syncPicker(category);syncPicker(filter)
})
category.onchange=()=>{sub='all';searchCatalog()}
filter.onchange=searchCatalog
$('#where').onchange=e=>{
 scopeId=e.target.value
 const pack=byID(scopeId)
 if(pack&&pack!==source()){
  current=packs.indexOf(pack);resolution=0;faceHit=null;renderPacks()
 }
 searchCatalog()
}
const compactCatalog=matchMedia('(max-height:640px)')
function setFilterPanel(open){
 $('#filterPanel').hidden=!open
 const toggle=$('[data-a=toggleFilters]')
 toggle.setAttribute('aria-expanded',String(open))
 toggle.classList.toggle('on',open)
}
compactCatalog.onchange=()=>setFilterPanel(!compactCatalog.matches)
setFilterPanel(!compactCatalog.matches)
$('#scope').onwheel=e=>{if(e.deltaY&&e.currentTarget.scrollWidth>e.currentTarget.clientWidth){e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY}}
// Ctrl+wheel and Ctrl +/−/0 zoom the code editor only
document.addEventListener('wheel',e=>{if(e.ctrlKey&&e.target.closest?.('.codepane')){e.preventDefault();zoomCode(e.deltaY<0?1:-1)}},{passive:false})
document.addEventListener('keydown',e=>{if(e.ctrlKey&&!e.altKey&&document.activeElement?.closest?.('.codepane')&&['=','+','-','0'].includes(e.key)){e.preventDefault();e.stopPropagation();zoomCode(e.key==='0'?0:e.key==='-'?-1:1)}},true)
$('#subcat').onchange=e=>{sub=e.target.value;searchCatalog()}
$('#list').onscroll=renderList
document.addEventListener('auxclick',e=>{const el=e.target.closest('[data-index]');if(el&&e.button===1)selectKey(+el.dataset.index,e)})
document.addEventListener('pointerdown',e=>{if(e.button===1&&e.target.closest('[data-tab],[data-index]'))e.preventDefault()})
new ResizeObserver(()=>{invalidate();renderList()}).observe($('#list'))
function adaptSearch(){
 const input=$('#home #localq')
 if(input)input.placeholder=innerWidth<1100&&look('font')==='all'?tr("Поиск"):tr("Поиск по пакам")
}
addEventListener('resize',adaptSearch)
$('#searchbar').insertAdjacentHTML('afterbegin',icon('Search',15))
onLanguage(()=>{
for(let [id,ic,title] of [['add','Plus',tr("Добавить пак")],['toggleFilters','SlidersHorizontal',tr("Фильтры")],['filter','Image',tr("Ширина текстуры")],['history','History',tr("Вся история")]]){
 let b=$('[data-a='+id+']');b.innerHTML=icon(ic);b.title=title
}
 const language=$('#language')
 language.dataset.v=locale==='en'?'ru':'en'
 language.textContent=locale==='en'?'Русский':'English'
 language.lang=language.dataset.v
 language.title=tr("Сменить язык")
})
async function changeLanguage(next){
 if(next===locale)return
 setLanguage(await rpc('language',{language:next}))
 $('#toast').hidden=true
 chromeIcons();categoryLabel()
 if(packs.length)index()
 if(!$('#home').hidden){
  const selection=chosen.slice(),field=$('#localq')?.value||'',local=$('.welcome')?.hidden,scroll=$('#home .local')?.scrollTop||0
  home();chosen=selection
  if(local){$('.welcome').hidden=true;$('.nav .on')?.classList.remove('on');$('.nav [data-a=local]').classList.add('on')}
  $('#localq').value=field;localOptions(field);$('#home .local').scrollTop=scroll
 }else refresh()
 studio.bar();paintUpdate()
 if(dlg.open&&dlg.querySelector('.settings')){
  $('#modalHeading').textContent=tr("Настройки")
  const close=dlg.querySelector('.sheetClose')
  close.title=tr("Закрыть");close.setAttribute('aria-label',close.title)
  updateSettings('[data-a=language][aria-pressed=true]')
 }
}
async function boot(){
 view.spin=pref('spin')==='on';$('#grid').hidden=pref('grid3d')==='off'
 info=await rpc('init');setLanguage(info.language);chromeIcons();home();loadCovers()
 if(needMc())loadMcFont().then(()=>{if(dlg.open&&dlg.querySelector('.fontSample'))dlg.querySelector('.fontSample').textContent=fontNote(look('font'))})
 if(info.updated)act('changes')
 setTimeout(()=>checkUpdate(false),4000)
 rpc('remoteVersions').then(r=>{info.remote=r;if($('#versions'))header()}).catch(()=>{})
}
// updates: one GitHub request per launch; the card appears only when a newer release exists
let upd={state:'idle'}
async function checkUpdate(manual){
 if(['checking','loading','restart'].includes(upd.state))return
 $('#update').hidden=true;upd={state:'checking'};paintUpdate()
 try{
  const r=await rpc('checkUpdate')
  upd=r.version?{state:'ready',...r}:{state:'none'}
  if(r.version&&(manual||localStorage.getItem('skipUpdate')!==r.version))$('#update').hidden=false
 }catch(e){upd={state:'error',error:e.message}}
 paintUpdate()
}
async function installUpdate(){
 if(upd.state!=='ready')return
 upd={...upd,state:'loading',done:0};paintUpdate()
 try{await rpc('installUpdate');upd.state='restart'}catch(e){upd={...upd,state:'ready',error:e.message}}
 paintUpdate()
}
channel.addEventListener('message',({data})=>{
 if(data.transfer&&upd.state==='loading'){upd.done=data.done/Math.max(data.total,1);paintUpdate()}
})
function updateStatus(){
 return {checking:tr("Проверяю обновления…"),none:tr("Установлена последняя версия"),error:(tr("Не удалось проверить:")+' ')+esc(upd.error||''),ready:(tr("Доступна версия")+' ')+esc(upd.version||''),loading:(tr("Загрузка")+' ')+Math.round((upd.done||0)*100)+'%',restart:tr("Перезапуск…")}[upd.state]||''
}
function paintUpdate(){
 const card=$('#update'),row=document.querySelector('.updateRow')
 if(row)row.outerHTML=updateRow()
 if(card.hidden||!upd.version)return
 const notes=releaseLines(upd.notes,locale).slice(0,4)
 card.innerHTML='<div class="updHead">'+icon('Sparkles',16)+'<b>Packsmith '+esc(upd.version)+('</b><span>'+tr("сейчас")+' ')+esc(upd.current)+('</span><button data-a="updLater" aria-label="'+tr("Позже")+'">')+icon('X',15)+'</button></div>'+
  (notes.length?'<ul>'+notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'')+
  (upd.error?'<p class="updErr">'+esc(upd.error)+'</p>':'')+
  (upd.state==='loading'||upd.state==='restart'?'<div class="updBar"><i style="--p:'+(upd.state==='restart'?1:upd.done||0)+'"></i></div><p class="updNote">'+updateStatus()+'</p>':
  '<div class="updActions"><span>'+(upd.size?(upd.size/1048576).toFixed(0)+(' '+tr("МБ,")+' '):'')+(tr("проверка SHA-256")+'</span><button data-a="updLater" class="soft">'+tr("Позже")+'</button><button data-a="updInstall" class="primary">'+tr("Обновить")+'</button></div>'))
}
function updateRow(){
 const remote=!!upd.version,version=upd.version||info.app
 const locked=['checking','loading','restart'].includes(upd.state)
 return '<section class="updateRow"><div class="versionPanel"><div class="updateSymbol">'+icon(remote?'Download':'Package',32)+'</div><div class="space"><strong>Packsmith <b class="releaseVersion">'+esc(version)+'</b></strong>'+
  '<small class="'+(upd.state==='none'?'upToDate':'')+'" role="status">'+(remote?tr("Установлена")+' '+esc(info.app)+' · ':'')+(updateStatus()||tr("Установлена"))+'</small></div>'+
  (upd.state==='ready'?btn('updInstall','Download',tr("Обновить"),'','primary'):'')+
  btn('updCheck','RefreshCw',remote?'':tr("Проверить"),tr("Проверить обновления"),'soft',locked)+'</div>'+
  '<div class="notesTitle"><strong>'+tr("Что нового")+' · '+esc(version)+'</strong>'+btn('versionLog','History',tr("Журнал изменений"))+'</div>'+
  latestNotes(esc,icon,version,upd.notes,locale)+'</section>'
}
boot()









