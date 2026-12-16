import {themes,fonts,defaults,preference,applyPalette,themeOptions} from './appearance.js'
import {setupPickers} from './picker'
import {createCatalog} from './catalog'
import {buildExport,mountEditor,metadata} from './description'
import {Brush,Eraser,PaintBucket,Pipette,Pencil,ZoomIn,ZoomOut,Bold,Italic,Underline,Strikethrough,RemoveFormatting,ChevronLeft,Globe,CloudDownload,List,Folder,ChevronRight,CheckCircle2,Box,Boxes,FilePlus,FolderOpen,FolderPlus,FileArchive,Save,Undo2,Redo2,Download,Star,Plus,Search,SlidersHorizontal,MoreHorizontal,Image,LayoutGrid,Hand,Grid3X3,RotateCcw,Expand,Sun,Play,Pause,Check,ArrowLeftRight,ChevronDown,PanelLeft,PanelRight,Copy,Clock3,History,Trash2,Package,Square,Layers,Eye,FileJson,MousePointer2,ArrowRight,Monitor,BookOpen,Info,X,Focus,Pin,Palette,Settings,Sparkles,RefreshCw} from 'lucide'
import {prep,lookup,resolve,describe,short,textureKey,filesFor,geometryFixes,generated,locate,subcategory,subcategories,numberedGroups} from './models'
import {show,view,clear,remove,reset,invalidate,bitmap,player} from './render'
import {createStudio} from './studio'
import {welcome,changelog} from './welcome'
import {isCode} from './audit'
import {pickFace} from './render'
import {House,Network,AlertCircle,ArrowUp,ArrowDown,Columns2} from 'lucide'
import {glyphs,ttf} from './mcfont'
import {pixel,brands} from './pixelicons'
import {EditorView} from '@codemirror/view'
const icons={House,Network,AlertCircle,ArrowUp,ArrowDown,Columns2,Sparkles,RefreshCw,Brush,Eraser,PaintBucket,Pipette,Pencil,ZoomIn,ZoomOut,Settings,Bold,Italic,Underline,Strikethrough,RemoveFormatting,ChevronLeft,Globe,CloudDownload,List,Folder,ChevronRight,CheckCircle2,Box,Boxes,FilePlus,FolderOpen,FolderPlus,FileArchive,Save,Undo2,Redo2,Download,Star,Plus,Search,SlidersHorizontal,MoreHorizontal,Image,LayoutGrid,Hand,Grid3X3,RotateCcw,Expand,Sun,Play,Pause,Check,ArrowLeftRight,ChevronDown,PanelLeft,PanelRight,Copy,Clock3,History,Trash2,Package,Square,Layers,Eye,FileJson,MousePointer2,ArrowRight,Monitor,BookOpen,Info,X,Focus,Pin,Palette}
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
const kb=n=>n<1024?n+' Б':(n/1024).toFixed(1)+' КБ'
const delay=n=>new Promise(r=>setTimeout(r,n))
const skins={s1:['Странник','/skin-1.png'],s2:['Робот','/skin-2.png'],s3:['Тень','/skin-3.png'],none:['Манекен','']}
// app settings beyond theme/font/skin: [section, label, options, default]
const prefs={
 icons:['Внешний вид','Иконки',{line:'Обычные',pixel:'Пиксельные'},'line'],
 glow:['Внешний вид','Кнопки Modrinth и CurseForge',{on:'В цветах сервисов',off:'Как остальные'},'on'],
 packOnly:['Каталог','При выборе пака-источника',{on:'Только его ресурсы',off:'Весь каталог'},'on'],
 groups:['Каталог','Номерные файлы (bow_pulling_0, _1, _2…)',{on:'Одной группой',off:'Отдельно'},'on'],
 subcats:['Каталог','Подкатегории ванильных ресурсов',{on:'Показывать',off:'Скрыть'},'on'],
 newTab:['Вкладки','Кнопка «+»',{ask:'Спрашивать',copy:'Копия вкладки',project:'Новый проект'},'ask'],
 lastTab:['Вкладки','Закрытие последней вкладки',{home:'Открывает главную',keep:'Оставляет пустую сборку'},'home'],
 codeFont:['Редактор кода','Шрифт кода',{pixel:'Minecraft',mono:'Моноширинный'},'pixel'],
 codeZoom:['Редактор кода','Масштаб (Ctrl + колесо или Ctrl +/− в редакторе)',{80:'80%',100:'100%',125:'125%',150:'150%',200:'200%'},'100'],
 stage:['Предпросмотр','Фон сцены',{theme:'Цвет темы',gray:'Серый',light:'Светлый',black:'Чёрный'},'theme'],
 spin:['Предпросмотр','Автовращение при запуске',{off:'Выключено',on:'Включено'},'off'],
 grid3d:['Предпросмотр','Сетка под моделью',{on:'Показывать',off:'Скрыть'},'on'],
}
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
 toast('Масштаб кода '+next+'%')
}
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
function fontNote(f){return f==='sans'?'Geist для интерфейса, моноширинный шрифт для кода.':document.documentElement.dataset.mc?'Minecraft '+document.documentElement.dataset.mc+' · Код и пути остаются моноширинными.':'Для пиксельного текста используется Pixelify Sans, пока нет шрифта из клиента.'}
function settingsSheet(){
 const t=look('theme'),f=look('font'),fontHint=fontNote(f)
 return '<h3 class="settingSection">Оформление</h3><div class="settingTitle">Тема</div><div class="themes">'+themeOptions(t,icon)+'</div>'+
  '<div class="settingTitle">Шрифт интерфейса</div><div class="segmented">'+Object.entries(fonts).map(([k,l])=>'<button data-a="font" data-v="'+k+'" class="'+(k===f?'on':'')+'" aria-pressed="'+(k===f)+'">'+l+'</button>').join('')+'</div><p class="fontSample">'+esc(fontHint)+'</p>'+
  Object.entries(prefs).map(([k,[sec,label,opts]],i,all)=>(all[i-1]?.[1][0]!==sec?'<h3 class="settingSection">'+sec+'</h3>':'')+'<div class="settingTitle">'+esc(label)+'</div><div class="segmented opts">'+Object.entries(opts).map(([v,l])=>'<button data-a="pref" data-k="'+k+'" data-v="'+v+'" class="'+(v===pref(k)?'on':'')+'" aria-pressed="'+(v===pref(k))+'">'+esc(l)+'</button>').join('')+'</div>').join('')+
  '<h3 class="settingSection">Обновления</h3>'+updateRow()+'<div class="settingTitle">Персонаж в режиме «В руке»</div><div class="skins">'+Object.entries(skins).map(([k,[label,url]])=>'<button data-a="skin" data-v="'+k+'" class="skin'+(k===look('skin')?' on':'')+'" aria-pressed="'+(k===look('skin'))+'"><canvas width="16" height="32" data-skin="'+url+'"></canvas><span class="label">'+label+(k===look('skin')?icon('Check',14):'')+'</span></button>').join('')+'</div><div class="settingsFoot">'+btn('prefReset','RotateCcw','Сбросить все настройки','','soft')+'</div>'
}
// icons and catalog rows are baked into markup, so a setting change re-renders what is on screen
function rerender(){
 chromeIcons();header();studio.bar();categoryLabel()
 if(!$('#home').hidden)home();else{refresh();renderScene()}
}
function chromeIcons(){$('#getPacks').innerHTML=icon('CloudDownload',16)+'<span>Загрузить</span>';$('#prefs').innerHTML=icon('Settings',16)}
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
const syncPicker=setupPickers()
const online=createCatalog({rpc,esc,icon,options,channel})
let draft={},editor=null

function modal(title,html,ok='Готово',cancel='Отмена',onopen){
 if(dlg.open)dlg.close()
 const sheet=ok===null
 const heading='<h2 id="modalHeading">'+esc(title)+'</h2>'
 const actions=sheet?'':'<div class="flex dialogActions">'+(cancel?btn('cancel','',cancel,'','soft'):'')+btn('ok','',ok,'','primary')+'</div>'
 dlg.innerHTML=sheet?'<div class="sheetHead">'+heading+btn('cancel','X','','Закрыть','sheetClose')+'</div>'+html:heading+html+actions
 dlg.scrollTop=0
 const strip=dlg.querySelector('.difference')
 if(strip)dlg.prepend(strip)
 dlg.returnValue='';dlg.showModal();onopen?.()
 return new Promise(res=>dlg.onclose=()=>res(dlg.returnValue==='yes'))
}
function compareStrip(from,to){
 const picture=(url,label)=>'<div><img alt="'+label+'" src="'+url+'"><span>'+label+'</span></div>'
 return '<section class="difference">'+picture(from,'Было')+picture(to,'Станет')+'<i>'+icon('ArrowRight',17)+'</i></section>'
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
const categories={all:'Все ресурсы',block:'Блоки',item:'Предметы',state:'Состояния блоков',model:'Модели JSON',def:'Модели предметов',entity:'Сущности',gui:'Интерфейс',environment:'Окружение',mod:'Моды',other:'Прочие'}
const filters={all:'Все',diff:'Различаются',changed:'Изменённые',missing:'Нет в основном',fav:'Избранное',anim:'С анимацией',custom:'Своя модель',source:'Только выбранный пак'}
let info,packs=[],game=null,ru={},en={},chosen=[],current=0,key='',edits={},undo=[],redo=[],favorites=new Set(),selected=new Set(),catalog=[],filtered=[],names=new Map(),get,mode='3d',variant=0,observer,revision=0,resolution=0,resetOnLoad=true,autoEnabled=true,sessionIcon=null
const main=()=>packs[0],source=()=>packs[current],name=k=>names.get(k)?.title||short(k),byID=id=>packs.find(p=>p.id===id)
// a collapsed group head stands for all of its numbered files
const selectedKeys=()=>(selected.size?[...selected]:key?[key]:[]).flatMap(k=>groups.has(k)&&!openGroups.has(k)?groups.get(k):[k])
let groups=new Map(),openGroups=new Set(),sub='all'
const kindOf=c=>({item:'item',def:'item',block:'block',state:'block'})[c]
const dirtyCount=()=>Object.keys(edits).length
const category=$('#category'),filter=$('#filter'),query=$('#query')
let faceHit=null,contentRevision=0,templateCategory=''
function columns(){
 $('#lh').hidden=$('#left').hidden;$('#rh').hidden=$('#right').hidden
 $('main').style.gridTemplateColumns=($('#left').hidden?'0 0':'var(--left) 3px')+' minmax(0,1fr) '+($('#right').hidden?'0 0':'3px var(--right)')
 invalidate();renderList()
}
function restoreTab(s){
 clearTimeout(debounce)
 current=Math.max(0,packs.findIndex(p=>p.id===s.id))
 mode=Object.hasOwn(modeNames,s.mode)?s.mode:'3d';variant=Number(s.variant)||0
 query.value=s.q||'';category.value=Object.hasOwn(categories,s.cat)?s.cat:'all';filter.value=Object.hasOwn(filters,s.filter)?s.filter:'all'
 resolution=+s.resolution||0;$('[data-a=filter]').classList.toggle('on',!!resolution);selected.clear();key=s.key;faceHit=null
 refresh()
 if(s.scroll!==undefined)$('#list').scrollTop=Number(s.scroll)||0;else $('#list').scrollTop=Math.max(0,filtered.indexOf(key)*46-92);$('#gallery').scrollTop=Number(s.gallery)||0
 renderList()
}
const studio=createStudio({$,$$,icon,esc,btn,options,rpc,modal,act,menu,toast,auto,confirmBox,wait,commit,loadGenerated,columns,
 metadata:exportMetadata,redraw:renderScene,landing:home,restore:restoreTab,revision:()=>contentRevision,
 state:()=>({packs,game,get,current,key,mode,variant,edits,undo,draft,resolution}),projectTabs:()=>projectTabs(),face:()=>{const hit=faceHit;faceHit=null;return hit}
})
function categoryLabel(){
 const width=$('#left').clientWidth
 category.options[0].text=look('font')==='all'?(width<306?'Тип':'Категория'):width<245?'Категории':'Все ресурсы'
}
new ResizeObserver(categoryLabel).observe($('#left'))
function header(){
 const off=!packs.length
 $('#actions').innerHTML=btn('commands','Search','','Палитра команд · Ctrl+Shift+P')+btn('undo','Undo2','','Отменить • Ctrl+Z','',!undo.length)+btn('redo','Redo2','','Повторить • Ctrl+Y','',!redo.length)+'<i class="line extra"></i>'+btn('left','PanelLeft','','Каталог','extra')+btn('right','PanelRight','','Свойства','extra')
 $('#save').innerHTML=icon('Save');$('#save').title='Сохранить проект • Ctrl+S';$('#save').disabled=off
 $('#export').innerHTML=icon('Download',15)+'Экспорт';$('#export').disabled=off
 $('#version').innerHTML='<span class="extra">Minecraft Java</span><select id="versions" title="Базовые модели из локального клиента Minecraft">'+options({'':'Без клиента',...Object.fromEntries(clientList()),jar:'Обзор JAR…'},game?.name||'')+'</select>'
 $('#versions').onchange=e=>{const v=e.target.value;fetching=info.versions.includes(v)||v==='jar'?'':v;wait(fetching?'Скачиваю Minecraft '+v+'…':'Читаю модели Java…',async()=>{try{resetOnLoad=false;await setGame(v);refresh(true);auto()}finally{fetching=''}})}
 document.body.classList.toggle('start',off||studio.atHome)
 $('footer').innerHTML=(off?'':icon('Boxes',14)+filtered.length+' из '+catalog.length+'<span class="footerNoun">ресурсов</span><i></i>Изменено '+dirtyCount()+(selected.size>1?'<i></i>Выбрано: '+selected.size:''))+'<span class="space"></span>'+(game?'Java '+esc(game.name)+'<i></i>Формат '+game.format:'Без базовых моделей')
}

// installed clients plus every release on Mojang's servers; the rest download on first pick
let fetching=''
const vnum=v=>v.split('.').map(Number)
function clientList(){
 const all=[...new Set([...info.versions,...(info.remote||[])])].sort((a,b)=>{const x=vnum(a),y=vnum(b);for(let i=0;i<3;i++)if((y[i]||0)!==(x[i]||0))return (y[i]||0)-(x[i]||0);return 0})
 return all.map(v=>[v,info.versions.includes(v)?v:v+' · скачать'])
}
channel.addEventListener('message',({data})=>{
 if(data.transfer&&fetching)$('#busy').textContent='Скачиваю Minecraft '+fetching+'… '+Math.round(data.done/Math.max(data.total,1)*100)+'%'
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
  o.querySelector('small').textContent=idx>=0?(isBase?'Основной':'Источник '+(idx+(packs.length?1:0))):''
 })
 const b=$('[data-a="import"]')
 if(b){
  b.disabled=!chosen.length
  b.innerHTML='Открыть'+(chosen.length?' ('+chosen.length+')':'')+icon('ArrowRight',16)
  $('#selection').innerHTML=packs.length?'Выбранные паки будут добавлены в текущий проект':chosen.length?'<span>Основной пак</span><strong class="ellipsis">'+esc(clean(chosen[0]).replace(/\.zip$/i,''))+'</strong>':'Первый выбранный пак станет основным'
 }
 if(dlg.open&&dlg.querySelector('.local')){const ok=dlg.querySelector('[data-a=ok]');ok.disabled=!chosen.length;ok.textContent='Добавить ('+chosen.length+')'}
}
function localOptions(search=''){
 const arr=info.local.map((n,i)=>[n,i]).filter(([n])=>clean(n).toLowerCase().includes(search.toLowerCase()))
 const list=dlg.open?dlg.querySelector('.local'):$('#home .local');if(!list)return
 list.className='local '+(dlg.open?'list':libraryMode)
 list.innerHTML=arr.map(([n,i])=>'<button class="option" data-local="'+i+'" title="'+esc(clean(n))+'"><div class="cover">'+cover(n)+'</div><div class="packTitle">'+esc(clean(n).replace(/\.zip$/i,''))+'</div><small></small><div class="tick"></div></button>').join('')||'<div class="emptyNote">'+(info.local.length?'Ничего не найдено':'Добавьте ZIP или папку с диска')+'</div>'
 paintSelection()
 if($('#count'))$('#count').textContent=arr.length
}
const searchField=()=>'<label class="find">'+icon('Search',16)+'<input id="localq" placeholder="Поиск по пакам" aria-label="Поиск по пакам" autocomplete="off"></label>'
const library=()=>'<div class="library">'+searchField()+'<div class="local"></div></div>'
function initLibrary(){
 chosen=[];localOptions();(dlg.open?dlg.querySelector('#localq'):$('#localq')).oninput=e=>localOptions(e.target.value)
}
function home(){
 ++revision;observer?.disconnect()
 rpc('recents').then(recent=>{info.recent=recent;if(!$('#home').hidden&&$('.welcome'))$('.welcome').outerHTML=welcome({esc,btn,icon,info,p:main()})})
 $('#viewport').hidden=true
 $('main').hidden=true;$('#home').hidden=false
 $('#home').innerHTML='<aside class="nav"><div class="group">Packsmith</div>'+btn('home','House','Главная','','on')+btn('local','Boxes','Ресурс-паки') +btn('online','modrinth','Modrinth','','store mr')+btn('curse','curseforge','CurseForge','','store cf')+btn('downloads','Download','Загрузки')+'<div class="group">С диска</div>'+btn('zip','FileArchive','Выбрать ZIP')+btn('folder','FolderPlus','Выбрать папку')+'<div class="group">Инструменты</div>'+btn('commands','Search','Все команды')+btn('changes','History','Что нового')+'<span class="space"></span>'+btn('settings','Settings','Настройки')+btn('help','BookOpen','Справка')+'<div class="meta">Packsmith '+esc(info.app||'')+'</div></aside>'+
 '<section class="library">'+welcome({esc,btn,icon,info,p:main()})+'<div class="libraryTop"><div><div class="crumb">'+icon('Folder',14)+'.minecraft '+icon('ChevronRight',12)+' resourcepacks</div><h1>Ресурс-паки <span id="count"></span></h1></div><div class="space"></div>'+searchField()+'<div class="switch">'+btn('cardsview','LayoutGrid','','Сетка',libraryMode==='grid'?'on':'')+btn('listview','List','','Список',libraryMode==='list'?'on':'')+'</div></div><div class="local"></div><div class="homebar"><span id="selection" class="ellipsis"></span><span class="space"></span>'+btn('import','','Открыть','','primary',true)+'</div></section>'
 initLibrary();header();adaptSearch()
}

async function importPacks(op,files){
 let payload=await rpc(op,{format:game?.format||15,names:op==='fromDownloads'?files:chosen},op==='drop'?files:undefined)
 if(!payload)return
 if(op==='fromDownloads'&&!payload.results.length)throw Error(payload.errors[0]||'Архив не найден. Обновите список загрузок.')
 if(payload.errors.length)await modal('Не удалось добавить часть паков','<p>'+esc(payload.errors.join('\n'))+'</p>','Закрыть','')
 const first=!packs.length
 for(let p of payload.results)if(!byID(p.id))packs.push(prep(p))
 if(packs.length){
  if(first&&!game&&resetOnLoad){
   let fmt=main().format,closest=info.versions.filter(v=>info.formats[v]>=15&&fmt>=15).sort((a,b)=>Math.abs(info.formats[a]-fmt)-Math.abs(info.formats[b]-fmt))[0]
   let v=[closest,'1.21.5','1.20.1',info.versions[0]].find(v=>info.versions.includes(v));if(v)await setGame(v)
  }
  if(first)$('#list').scrollTop=0
  if(first&&op==='template'){templateCategory=files;category.value=files;draft={name:'Мой ресурс-пак'}}
  if(first)current=Math.min(1,packs.length-1);else if(current===0&&packs.length>1)current=packs.length-1
  if(op==='fromDownloads'&&payload.results.length)current=packs.findIndex(p=>p.id===payload.results[0].id)
  refresh(true);auto()
 }
}
function project(){
 return {schema:1,session:studio.session(),templateCategory,draft,paths:packs.map(p=>p.path),revisions:packs.map(p=>p.revision),edits,undo,redo,current,key,version:game?.name||'',favorites:[...favorites]}
}
// project tabs: every open project keeps its own packs, edits and history; the live one sits in the globals
let spaces=[{}],space=0
const blank=()=>({packs:[],game,ru,en,edits:{},undo:[],redo:[],favorites:new Set(),current:0,key:'',draft:{},templateCategory:'',mode:'3d',variant:0,session:null})
const projectName=()=>clean(main()?.name)||'Новый проект'
function park(){return {packs,game,ru,en,edits,undo,redo,favorites,current,key,draft,templateCategory,mode,variant,session:packs.length?studio.session():null,name:projectName()}}
function unpark(w){
 ;({packs,game,ru,en,edits,undo,redo,favorites,current,key,draft,templateCategory,mode,variant}=w)
 selected.clear();resolution=0;query.value='';filter.value=category.value='all'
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
function addProject(){spaces[space]=park();spaces.push(blank());switchProject(spaces.length-1)}
async function closeProject(n){
 const live=n===space,w=live?park():spaces[n]
 if(w.undo.length&&!await confirmBox('Закрыть проект «'+w.name+'»?','Несохранённые замены пропадут. Сохраните проект через Ctrl+S, если он ещё нужен.','Закрыть'))return
 if(live){spaces[space]=w;space=n?n-1:1;unpark(spaces[space])}
 spaces.splice(n,1);if(space>n)space--
 for(const id of new Set([w.game?.id,...w.packs.map(p=>p.id)]))if(id&&game?.id!==id&&!packs.some(p=>p.id===id))release(id)
 studio.bar();auto()
}
function projectTabs(){
 if(spaces.length<2)return ''
 return '<div class="projects">'+spaces.map((w,i)=>'<div class="projTab '+(i===space?'active':'')+'" title="Проект"><button data-a="switchproject" data-n="'+i+'">'+icon('Package',14)+'<span class="ellipsis">'+esc(i===space?projectName():w.name)+'</span></button><button data-a="closeproject" data-n="'+i+'" class="x" aria-label="Закрыть проект" title="Закрыть проект">'+icon('X',12)+'</button></div>').join('')+'</div>'
}
function auto(){
 if(!autoEnabled||!packs.length)return
 rpc('auto',{project:project()}).then(()=>info.last=true).catch(e=>toast('Ошибка автосохранения — '+e.message))
}
async function loadProject(op,path){
 let r=await rpc(op,{path});if(!r)return
 let s=r.state
 if(s.schema!==1||r.payload.errors.length||!r.payload.results.length)throw Error(r.payload.errors.join('\n')||'Неверный проект')
 const validId=id=>id==null||id===''||typeof id==='string'&&(/^[A-F0-9]{20}$/.test(id)||/^paint:[a-f0-9]{32}$/.test(id))
 const validPair=([k,id])=>typeof k==='string'&&k.startsWith('assets/')&&validId(id)
 if(!Object.entries(s.edits||{}).every(validPair)||![...(s.undo||[]),...(s.redo||[])].every(a=>Array.isArray(a.patch)&&a.patch.every(tuple=>validPair(tuple)&&validId(tuple[2]))))throw Error('Не удалось прочитать замены в проекте')
 if(r.payload.results.some((p,i)=>s.revisions[i]!==p.revision)&&!await confirmBox('Изменились исходники','Часть паков отличается от сохранённой версии. Проверьте замены перед экспортом.','Продолжить'))return
 let keep=new Set(r.payload.results.map(p=>p.id))
 for(let p of packs)if(!keep.has(p.id))release(p.id)
 if(s.version&&!info.versions.includes(s.version))toast("Клиент из проекта не установлен. Выберите его в списке версий.")
 await setGame(info.versions.includes(s.version)?s.version:"")
 await loadGenerated([...Object.entries(s.edits||{}),...(s.undo||[]).concat(s.redo||[]).flatMap(a=>a.patch).flatMap(([k,f,t])=>[[k,f],[k,t]])])
 packs=r.payload.results.map(prep);edits=s.edits;undo=s.undo;redo=s.redo;favorites=new Set(s.favorites);current=+s.current||0;if(!source())current=0
 studio.reset(s.session);templateCategory=s.templateCategory||'';draft=s.draft||{};key=String(s.key);selected.clear();category.value=filter.value='all';query.value=''
 if(studio.active){index();studio.resume()}else {$('#list').scrollTop=0;refresh(true)}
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
 names.clear()
 let lang={...ru},english={...en}
 for(const p of packs)for(const k of p.keys)if(k.endsWith('/lang/ru_ru.json'))Object.assign(lang,p.json(k));else if(k.endsWith('/lang/en_us.json'))Object.assign(english,p.json(k))
 for(const k of all){
  let d=describe(k),base=short(k),prefix=(d.item?'item':'block')+'.'+d.ns+'.'+d.id
  let title=lang[prefix]||english[prefix]||base.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase())
  if(typeof title!=='string')title=base
  let type=d.type
  names.set(k,{title,type,item:d.item,ns:d.ns,sub:subcategory(d)?.sub,search:[k,title,english[prefix],base.replaceAll('_',' ')].join(' ').toLowerCase().replaceAll('ё','е')})
 }
 catalog=[...all].sort((a,b)=>Object.keys(categories).indexOf(names.get(a).type)-Object.keys(categories).indexOf(names.get(b).type)||a.localeCompare(b))
}
function refresh(reindex=false){
 if(!packs.length){clear();studio.reset();home();return}
 $('#home').hidden=true;$('#home').innerHTML='';$('main').hidden=false;$('#viewport').hidden=false
 if(reindex)index();else get=lookup(packs,game,edits)
 if(key&&!names.has(key)&&game?.index.has(key)){
  const d=describe(key);names.set(key,{title:short(key),type:d.type,item:d.item,ns:d.ns,search:key});catalog.unshift(key)
 }
 if(!key||!names.has(key)){
  key=catalog.find(k=>k.endsWith('/block/oak_planks.png')&&['all','block'].includes(category.value))||catalog.find(k=>names.get(k)?.type===category.value)||catalog[0]||''
  reset(names.get(key)?.item)
 }
 applyFilter(false);renderPacks();renderScene()
}
function renderPacks(){
 $('#packs').innerHTML=packs.map((p,i)=>'<div class="pack '+(i===current?'active':'')+'" data-pack="'+i+'" title="'+esc(p.path)+'">'+(p.image('pack.png')?'<img class="mini" src="'+p.image('pack.png')+'">':'<div class="mini">'+icon('Package',21)+'</div>')+'<div class="ellipsis space"><div class="ellipsis">'+esc(clean(p.name))+'</div><small>'+(i?'Источник':'Основной')+'<span class="format"> · '+(p.format?'Формат '+p.format:'Без формата')+'</span></small></div>'+btn('packmenu','MoreHorizontal','','Действия')+'</div>').join('')
}
function applyFilter(first=true){
 syncPicker(category);syncPicker(filter)
 const kind=pref('subcats')==='on'&&kindOf(category.value),subOn=!!kind
 if(!kind||!subcategories[kind].some(r=>r[0]===sub)&&sub!=='other')sub='all'
 let term=query.value.trim().toLowerCase().replaceAll('ё','е').split(/\s+/),f=filter.value,c=category.value
 filtered=catalog.filter(k=>{
  const n=names.get(k)
  if(c!=='all'&&n.type!==c&&!(c==='mod'&&n.ns!=='minecraft'))return false
  if(subOn&&sub!=='all'&&(n.sub||'other')!==sub)return false
  if(!term.every(q=>n.search.includes(q)))return false
  switch(f){
  case 'changed':if(!Object.hasOwn(edits,k))return false;break
  case 'missing':if(get(main(),k,false)||!packs.slice(1).some(p=>p.index.has(k)))return false;break
  case 'fav':if(!favorites.has(k))return false;break
  case 'source':if(!get(source(),k,false))return false;break
  case 'anim':if(!packs.some(p=>p.index.has(k+'.mcmeta')))return false;break
  case 'custom':if(!packs.some(p=>p.index.has(k.replace('/textures/','/models/').replace('.png','.json'))))return false;break
  case 'diff':if(new Set(packs.map(p=>{let src=get(p,k,false);return src?(src.crc[src.index.get(k)]??src.sizes[src.index.get(k)]):-1})).size<2)return false;break
  }
  return !resolution||dims.get(get(source(),k)?.image(k))===resolution
 })
 groups=pref('groups')==='on'?numberedGroups(filtered):new Map()
 if(groups.size){
  const member=new Map();for(const [h,list] of groups)for(const k of list)member.set(k,h)
  const seen=new Set();filtered=filtered.flatMap(k=>{const h=member.get(k);if(!h)return [k];if(seen.has(h))return [];seen.add(h);return openGroups.has(h)?groups.get(h):[h]})
 }
 const pills=$('#subcats');pills.hidden=!kind
 if(kind){
  const count={};for(const k of catalog){const n=names.get(k);if(n.type===category.value)count[n.sub||'other']=(count[n.sub||'other']||0)+1}
  const s=$('#subcat');s.innerHTML=[['all','Все подкатегории'],...subcategories[kind],['other','Прочее']].filter(([v])=>v==='all'||count[v]).map(([v,l])=>'<option value="'+v+'">'+esc(l)+(v==='all'?'':' · '+count[v])+'</option>').join('');s.value=sub;syncPicker(s)
 }
 if(first){selected.clear();key=filtered[0]||'';variant=0;reset(names.get(key)?.item)}
 if(!selected.size&&key&&filtered.includes(key))selected.add(key)
 const list=$('#list');list.innerHTML='<div style="height:'+filtered.length*46+'px"></div>'
 if(!filtered.length)list.innerHTML='<div class="emptyNote">Нет совпадений</div>'
 if(first)list.scrollTop=0;else if(!list.scrollTop&&filtered.indexOf(key)>7)list.scrollTop=filtered.indexOf(key)*46-92
 renderList();header();if(first)renderScene()
 const scope=$('#scope');scope.hidden=f!=='source'
 if(f==='source')scope.innerHTML=icon('Package',14)+'<span class="ellipsis space">Только «'+esc(clean(source()?.name))+'» · '+filtered.length+'</span>'+btn('allres','','Показать всё','Показать весь каталог')
}
function thumb(k){
 let file=textureKey(k),p=get(source(),file)||packs.find(p=>p.index.has(file))
 return p?.image(file)?'<img class="mini" src="'+p.image(file)+'">':'<div class="mini muted">'+icon('Box',20)+'</div>'
}
function renderList(){
 let list=$('#list'),start=Math.max(0,Math.floor(list.scrollTop/46)-3)
 for(let row of list.querySelectorAll('.row'))row.remove()
 let html=''
 for(let i=start;i<Math.min(filtered.length,start+Math.ceil(list.clientHeight/46)+7);i++){
  let k=filtered[i],n=names.get(k),g=groups.get(k),inGroup=!g&&[...groups.values()].some(l=>l.includes(k)&&openGroups.has(l[0]))
  const open=g&&openGroups.has(k),label=g&&!open?name(k).replace(/[ _]?\d+$/,''):name(k)
  html+='<div class="row '+(selected.has(k)?'selected':'')+(inGroup?' member':'')+'" data-index="'+i+'" style="top:'+i*46+'px" title="'+esc(g&&!open?g.join('\n'):k)+'">'+(g?'<button class="fold'+(open?' open':'')+'" data-a="group" data-k="'+esc(k)+'" aria-label="'+(open?'Свернуть':'Развернуть')+' группу" aria-expanded="'+!!open+'">'+icon('ChevronRight',13)+'</button>':'')+thumb(k)+'<div class="ellipsis space"><div class="ellipsis">'+esc(label)+(g&&!open?'<span class="count">'+g.length+'</span>':'')+'</div><small class="ellipsis">'+esc((n.type==='block'||n.type==='item'?'':categories[n.type]+' · ')+short(k))+'</small></div>'+(favorites.has(k)?icon('Star',12):'')+(Object.hasOwn(edits,k)?'<i class="dot"></i>':'')+'</div>'
 }
 list.insertAdjacentHTML('beforeend',html)
}
const dims=new Map()
async function sizeFilter(){
 let paths=[...new Set(catalog.filter(k=>k.endsWith('.png')).map(k=>get(source(),k)?.image(k)).filter(Boolean))]
 let idx=0
 await wait('Проверяю разрешения PNG…',()=>Promise.all(Array.from({length:6},async()=>{
  while(idx<paths.length){
   const url=paths[idx++];if(dims.has(url))continue
   const img=await bitmap(url);if(img)dims.set(url,img.width)
  }
 })))
 let widths=[...new Set(paths.map(p=>dims.get(p)).filter(Boolean))].sort((a,b)=>a-b)
 if(await modal('Ширина текстуры','<select id="widths">'+options({0:'Все разрешения',...Object.fromEntries(widths.map(n=>[n,n+' px']))},resolution)+'</select>','Применить')){
  resolution=Number($('#widths').value);$('[data-a=filter]').classList.toggle('on',!!resolution);applyFilter()
 }
}
function selectPack(i){
 faceHit=null
 if(studio.special){studio.go(key,packs[i]);return}
 const was=filter.value
 if(pref('packOnly')==='on'&&i!==current)filter.value=i>0?'source':was==='source'?'all':was
 current=i;resolution=0;studio.schedule();renderPacks();if(filter.value==='source'||was!==filter.value)applyFilter(false);renderList();renderScene()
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
const modeNames={'3d':['Box','3D'],'2d':['Image','2D'],gui:['Square','Инвентарь'],hand:['Hand','В руке'],gallery:['LayoutGrid','Галерея']}
function tools(){
 $('#tools').innerHTML=btn('reset','Focus','','Сбросить камеру • F')+btn('grid','Grid3X3','','Сетка',$('#grid').hidden?'':'on')+btn('spin',view.spin?'Pause':'Play','','Автовращение',view.spin?'on':'')+btn('light','Sun','','Освещение')+btn('color','Palette','','Фон')+btn('full','Expand','','Полный экран • F11')
}
const row=(k,v)=>'<div class="value"><span>'+esc(k)+'</span><span class="ellipsis" title="'+esc(v)+'">'+esc(v)+'</span></div>'
function renderDetails(){
 const p=source(),pane=$('#details')
 $('[data-a=fav]').innerHTML=icon('Star');$('[data-a=fav]').classList.toggle('on',favorites.has(key))
 $('#history').innerHTML=undo.length?undo.slice(-25).reverse().map(x=>'<div class="log ellipsis" title="'+esc(x.label)+'">'+esc(x.label)+'<small class="ellipsis">'+esc(x.note)+'</small></div>').join(''):'<div class="muted">Пока нет изменений</div>'
 if(!key){pane.innerHTML='<span class="small">Выберите ресурс</span>';return}
 let r=resolve(p,key,get,variant),file=r.primary,src=get(p,file),actual=get(p,key,false),url=src?.image(file),n=names.get(key)
 let graph=filesFor(p,key,get,true),noTexture=!filesFor(p,key,get,false,variant).size,related=[...graph].some(k=>k!==key&&k!==key+'.mcmeta')
 let count=selected.size>1?' ('+selected.size+')':''
 let can=!!current,original=Object.hasOwn(edits,key)||undo.some(x=>x.keys?.includes(key))
 pane.innerHTML='<h3>'+esc(name(key))+'</h3><div class="ellipsis muted">'+esc(categories[n?.type]||'Файл')+' · '+esc(n?.ns)+'</div>'+
 (url?'<div class="checker"><img id="raw" src="'+url+'"></div>':'<div style="height:10px"></div>')+
 row('Пак',clean(p.name))+(url?'<div id="size"></div>'+(src.sizes[src.index.get(file)]?row('Размер PNG',kb(src.sizes[src.index.get(file)])):''):'')+
 (actual===p?'':row('Файл',actual?clean(actual.name):get(p,key)?.vanilla?'Из игры':'Нет в паке'))+
 (src?.vanilla?'<div class="small">Базовая текстура из клиента Java</div>':'')+
 '<div class="path" title="Скопировать путь" data-a="copy"><span>'+esc(key).replaceAll('/','/<wbr>')+'</span>'+icon('Copy',14)+'</div>'+
 '<div id="issues" class="warn">'+esc(r.issues.join(' · '))+'</div>'+
 (n?.type==='mod'?'<div class="warn">Правила мода не применяются</div>':'')+
 (can?btn('replace','ArrowLeftRight',(noTexture&&!count?'Перенести файлы':get(main(),file,false)?'Заменить текстуру':'Добавить текстуру')+count,'Перенести текстуру и её анимацию','primary',!graph.size&&!count)+
 ((!noTexture&&(related||!key.endsWith('.png')))||count?btn('fullreplace','Layers','С моделью и связями','Связанные файлы из выбранного пака','soft',!graph.size&&!count):''):btn('add','Plus','Добавить источник','','soft'))+
 btn('restore','RotateCcw','Вернуть оригинал','','',!original&&!count)+
 (url?btn('paint','Brush','Рисовать','Открыть текстуру в редакторе пикселей'):'')+
 (isCode(key)||r.pieces[0]?.key?btn('json','FileJson','Править JSON','Редактировать JSON'):'')+btn('origin','Network','Откуда это взялось?')
 if(url)bitmap(url).then(img=>{if(img&&$('#raw')?.getAttribute('src')===url)$('#size').innerHTML=row('Разрешение',img.width+' × '+img.height)})
}
function renderScene(){
 let rev=++revision;clear();observer?.disconnect()
 if(studio.draw()){renderDetails();return}
 const gal=mode==='gallery'
 $('#scene').hidden=gal;$('#gallery').hidden=!gal;$('#compare').hidden=gal;$('#bh').hidden=gal
 const scroll=$('#cards').scrollLeft;$('#gallery').innerHTML='';$('#cards').innerHTML='';$('#label').innerHTML=''
 let r=key?resolve(source(),key,get,variant):null
 const oldTab=$('#modes .on')?.getBoundingClientRect();$('#modes').innerHTML=Object.entries(modeNames).map(([m,[ic,t]])=>btn('mode-'+m,ic,t,t,mode===m?'on':'')).join('')+'<span class="space"></span>'+
 (!gal&&r?.variants.length>1?'<select id="variant" title="Вариант модели">'+options(Object.fromEntries(r.variants.map((v,i)=>[i,v.name])),variant)+'</select>':'')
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
 if(!key){$('#hint').textContent='Выберите ресурс в каталоге';return}
 $('#label').innerHTML='<b class="ellipsis">'+esc(name(key))+'</b><small class="ellipsis">'+esc(clean(source().name))+'<span class="slash">/</span>'+esc(short(key))+'</small>'
 $('#hint').innerHTML='<span>ЛКМ</span> Вращение <span>СКМ</span> Сдвиг <span>Колесо</span> Масштаб'
 $('#axis').innerHTML='<svg width="61" height="55" viewBox="0 0 61 55"><g stroke-width="1.5"><path d="M29 32V12" stroke="#75c799"/><path d="M29 32 49 40" stroke="#ef767a"/><path d="M29 32 11 41" stroke="#72acff"/></g><g font-size="10" font-weight="600"><text x="25" y="10" fill="#75c799">Y</text><text x="51" y="46" fill="#ef767a">X</text><text x="2" y="47" fill="#72acff">Z</text></g></svg>'
 show($('#big'),source(),key,get,mode,variant).then(m=>{
  if(rev===revision&&m&&$('#issues'))$('#issues').textContent=m.info.issues.join(' · ')
 })
 $('#qty').textContent=packs.length
 $('#cards').innerHTML=packs.map((p,i)=>{
  const own=get(p,key,false),custom=own||[...resolve(p,key,get,variant).deps].some(k=>get(p,k,false))
  return '<div class="card '+(current===i?'active':'')+'" data-card="'+i+'"><div class="slot"></div><div class="cardname">'+(i?'':icon('Pin',14))+'<div class="space ellipsis" title="'+esc(clean(p.name))+'"><div class="ellipsis">'+esc(clean(p.name))+'</div><small class="ellipsis">'+(custom?(i?(own?'Источник':'Своя текстура'):(own&&own!==p?'Основной · Изменено':'Основной')):get(p,key)?'Из игры':'Отсутствует')+'</small></div>'+(i?btn('quick','ArrowLeftRight','','Перенести в основной','soft',!custom):'')+'</div></div>'
 }).join('')+(packs.length<2?btn('add','Plus','Добавить пак','','soft'):'')
 $('#cards').scrollLeft=scroll
 const active=$('#cards .active')
 if(active)active.scrollIntoView({block:'nearest',inline:'nearest'})
 $$('#cards .slot').forEach((el,i)=>show(el,packs[i],key,get,mode,variant))
}
function commit(changes,keys,label,note,extra={}){
 let patch=[]
 for(const [k,to] of Object.entries(changes)){
  let from=Object.hasOwn(edits,k)?edits[k]:''
  if(from!==to)patch.push([k,from,to])
 }
 if(!patch.length&&!extra.base&&!extra.drafts){toast('Изменений нет');studio.bar();return}
 let action={patch,keys,label,note,...extra};undo.push(action);redo=[];apply(action,2)
}
function apply(action,idx){
 if(!action)return
 if(action.base){
  const pos=packs.findIndex(p=>p.id===action.base[idx-1])
  if(pos<0)throw Error('Не найдена основа для возврата')
  ;[packs[0],packs[pos]]=[packs[pos],packs[0]];current=0
 }
 if(action.drafts)draft=action.drafts[idx-1]
 contentRevision++
 for(let a of action.patch){if(a[idx]==='')delete edits[a[0]];else edits[a[0]]=a[idx]}
 refresh(!!action.base||action.patch.some(([k,from,to])=>!names.has(k)&&edits[k]||!edits[k]&&!packs.some(p=>p.index.has(k))));auto();toast((idx===1?'Отмена — ':'')+action.label)
}
function undoAction(){if(undo.length){redo.push(undo.pop());apply(redo.at(-1),1)}}
function redoAction(){if(redo.length){undo.push(redo.pop());apply(undo.at(-1),2)}}
async function replace(full=false){
 let p=source(),keys=selectedKeys();if(!current||!keys.length)return
 if(!full&&keys.length===1&&!filesFor(p,keys[0],get,false,variant).size)full=true
 let changes={},skipped=0,files=new Set()
 for(const k of keys){
  let group=filesFor(p,k,get,full,k===key?variant:0)
  if(!group.size){skipped++;continue}
  for(const f of group){
   changes[f]=p.id;files.add(f)
   if(f.endsWith('.png')&&!p.index.has(f+'.mcmeta')&&get(main(),f+'.mcmeta',false))changes[f+'.mcmeta']=main().index.has(f+'.mcmeta')?null:''
  }
 }
 if(!files.size){toast('В выбранном паке нет таких файлов. Попробуйте «С моделью и связями».');return}
 // smart transfer: carry the source's model geometry for this texture only, inlined so shared templates stay intact
 let fixes=[]
 for(const f of [...files])if(f.endsWith('.png')&&changes[f]===p.id)for(const fix of geometryFixes(p,main(),f,get)){
  if(changes[fix.model]!==undefined)continue
  if(fix.owner===fix.model&&get(p,fix.model,false)===p){changes[fix.model]=p.id;files.add(fix.model);continue}
  fixes.push(fix);changes[fix.model]='pending'
  for(const t of Object.values(fix.json.textures||{}))if(typeof t==='string'&&!t.startsWith('#')){
   const tk=locate(t,'textures');if(get(p,tk,false)===p&&!get(main(),tk)&&changes[tk]===undefined){changes[tk]=p.id;files.add(tk)}
  }
 }
 let affected=[]
 for(const pack of [main(),game])if(pack)for(const model of Object.keys(pack.data)){
  if(!model.includes('/models/')||files.has(model)||changes[model]!==undefined)continue
  let refs=pack.json(model)?.textures
  if(refs&&Object.values(refs).some(t=>{
   if(typeof t!=='string'||t.startsWith('#'))return false
   let [ns,s]=t.includes(':')?t.split(':'):['minecraft',t]
   return files.has('assets/'+ns+'/textures/'+s+'.png')
  }))affected.push(short(model))
 }
 let message=(fixes.length?'У «'+clean(p.name)+'» своя геометрия для этой текстуры. Packsmith перенесёт её только для '+[...new Set(fixes.map(x=>short(x.model)))].slice(0,4).join(', ')+', другие модели не изменятся.\n':'')+(skipped?'Пропущено ресурсов без файла в этом паке — '+skipped+'.\n':'')+(affected.length>1?'Изменения затронут и другие модели, в том числе '+[...new Set(affected)].slice(0,5).join(', ')+'.\n':'')
 if(full||keys.length>1||message){
  const png=Object.keys(changes).filter(k=>k.endsWith('.png')&&changes[k])
  const before=png.length===1&&get(main(),png[0])?.image(png[0]),after=png.length===1&&p.image(png[0])
  const strip=before&&after?compareStrip(before,after):''
  const question=strip?'Заменить текстуру?':Object.keys(changes).length===1?'Перенести файл?':'Перенести выбранные файлы?'
  if(!await modal(question,strip+'<p>'+esc(clean(p.name)+' → '+clean(main().name))+'</p><p class="warn">'+esc(message)+'</p><pre>'+esc(Object.keys(changes).map(f=>(changes[f]?'＋ ':'− ')+f).join('\n'))+'</pre>','Применить'))return
 }
 if(fixes.length&&!await wait('Переношу геометрию…',async()=>{
  for(const fix of fixes){
   const text=JSON.stringify(fix.json,null,2),id=await rpc('paint',{json:text})
   generated.set(id,JSON.parse(text));changes[fix.model]='paint:'+id;files.add(fix.model)
  }
  return true
 }))return
 commit(changes,keys,keys.length===1?name(keys[0]):'Выбрано ресурсов — '+keys.length,clean(p.name)+' · Файлов '+files.size)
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
 commit(changes,keys,'Возврат оригинала',name(key))
}
async function downloadPack(action){
 const n=await online(({curse:'curse',downloads:'saved'})[action]||'mod',info,game)
 if(!n)return
 await wait('Открываю '+n+'…',()=>importPacks('fromDownloads',[n]))
 toast('Добавлен '+n)
}
function exportMetadata(d){
 const m=main().json('pack.mcmeta'),missing=!main().index.has('pack.mcmeta')
 if(!missing&&d.description===undefined&&!d.format)return null
 if(!m?.pack&&!missing)throw Error('Не удалось прочитать pack.mcmeta')
 return JSON.stringify(metadata(m,d.description,d.format||(missing?game?.format||15:0),missing),null,2)
}
async function exportPack(){
 if(!main())return
 if(studio.dirty&&!await confirmBox('Есть черновики','Неприменённые правки останутся во вкладках и не попадут в экспорт.','Продолжить'))return
 if(!await studio.tools.preflight())return
 const previous=draft
 draft={...draft}
 const mixed=packs.some(p=>p.format!==main().format)
 let ok=await modal('Экспорт ресурс-пака',buildExport(main(),draft,info,game,icon,esc,options,dirtyCount(),mixed),'Экспорт','Отмена',()=>{
  editor=mountEditor(dlg,main(),draft,info,esc,mixed)
 })
 editor=null
 if(dlg.returnValue==='online'){
  auto()
  try{await downloadPack('online')}catch(e){toast(e.message)}
  return exportPack()
 }
 if(!ok){draft=previous;return}
 auto()
 const meta=exportMetadata(draft)
 let path=await wait('Собираю ресурс-пак…',()=>rpc('export',{name:draft.name,mode:draft.mode,main:main().id,changes:edits,icon:draft.icon,meta}))
 if(path)toast('Готово — '+path,9500)
}

function packMenu(el,i){
 menu(el,[['primary','Star','Сделать основным','',i===0],['rebase','RefreshCw','Обновить основу…','',i===0],['revealpack','FolderOpen','Показать в проводнике'],null,['remove','Trash2',i===0?'Основной пак нельзя удалить':'Удалить из проекта','',i===0,'danger']],{i})
}
function context(e){
 if(!key)return
 let off=!current,card=e.target?.closest?.('[data-card]'),ci=card?+card.dataset.card:0
 menu(e,[['openview','Plus','В новой вкладке','Alt+клик'],['origin','Network','Откуда это взялось?'],['json','FileJson','Редактировать JSON'],['split','Columns2','Разделить просмотр'],null,['replace','ArrowLeftRight','Перенести текстуру','Enter',off],['fullreplace','Layers','С моделью и связями','',off],['restore','RotateCcw','Вернуть оригинал'],['paint','Brush','Рисовать'],null,['mode-3d','Box','Открыть в 3D'],['mode-2d','Image','Посмотреть PNG'],['fav','Star',favorites.has(key)?'Убрать из избранного':'В избранное'],null,['copy','Copy','Скопировать путь'],['reveal','FolderOpen','Показать в проводнике'],...(ci>0?[null,['remove','Trash2','Убрать пак из сравнения','Del',false,'danger']]:[])],{i:ci})
}
const addActions=[['online','modrinth','Найти на Modrinth'],['curse','curseforge','Скачать с CurseForge'],['downloads','Download','Мои загрузки'],null,['zip','FileArchive','Добавить ZIP','Ctrl+O'],['folder','FolderPlus','Добавить папку'],['local','Package','Из .minecraft']]
async function act(a,b){
 let off=!packs.length
 if(a==='rebase'&&b?.closest('#menu')&&menuContext.i>0){studio.open('rebase',{target:packs[menuContext.i].id});return}
 if(studio.action(a,b))return
 if(!off&&studio.atHome&&['local','folder','zip','online','curse','downloads','import','export','save','undo','redo','left','right'].includes(a))studio.resume()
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
 case 'file':menu(b,[...addActions,null,['home','House','Главная'],['template','FilePlus','Новый из шаблона'],['new','FilePlus','Новый проект','',off],['load','FolderOpen','Открыть проект'],['save','Save','Сохранить проект','Ctrl+S',off],['export','Download','Экспорт','Ctrl+E',off],null,['recipeSave','Save','Сохранить рецепт','',off],['recipeRead','FolderOpen','Применить рецепт','',off],null,['help','Info','Справка']]);break
 case 'add':menu(b,addActions);break
 case 'edit':menu(b,[['undo','Undo2','Отменить','Ctrl+Z',!undo.length],['redo','Redo2','Повторить','Ctrl+Y',!redo.length],null,['replace','ArrowLeftRight','Перенести текстуру','Enter',!current],['fullreplace','Layers','С моделью и связями','',!current],['restore','RotateCcw','Вернуть оригинал','',off]]);break
 case 'view':menu(b,[['home','House','Главная'],['commands','Search','Все команды','Ctrl+Shift+P'],['changes','History','Журнал изменений'],null,['left','PanelLeft','Каталог'],['right','PanelRight','Свойства'],['grid','Grid3X3','Сетка'],['reset','Focus','Сбросить камеру','F'],['full','Expand','Полный экран','F11'],null,['settings','Palette','Тема и шрифт…'],['credits','BookOpen','Лицензии']]);break
 case 'zip':case 'folder':case 'import':await wait('Читаю ресурсы…',()=>importPacks(a==='import'?'local':a));break
 case 'local':
  if(!packs.length){$('.welcome').hidden=true;$('.nav .on')?.classList.remove('on');$('.nav [data-a=local]').classList.add('on');$('#localq').value='';localOptions();$('#localq').focus();return}
  if(await modal('Ресурс-паки Minecraft',library(),'Добавить','Отмена',initLibrary))await wait('Читаю ресурсы…',()=>importPacks('local'))
  dlg.innerHTML='';break
 case 'changes':await modal('Журнал изменений',changelog(esc,info,icon),null);break
 case 'new':case 'template':{
  let kind='all'
  if(a==='template'){
   if(!await modal('Новый ресурс-пак','<p>Пустая основа с форматом выбранного клиента. Его ресурсы доступны для просмотра. В экспорт попадут только ваши правки.</p><select id="starter">'+options({all:'Все ресурсы',block:'Блоки',item:'Предметы',model:'Модели JSON'},'all')+'</select><p>'+(game?'Java '+esc(game.name):info.versions.length?'Будет выбран установленный клиент Java.':'Клиент не найден. Добавьте исходники из ZIP или папки.')+'</p>','Создать'))return
   kind=$('#starter').value
  }
  if(!off&&!await confirmBox('Закрыть проект?','Новый проект займёт место автосохранения. Сначала сохраните нужные изменения через Ctrl+S.','Закрыть'))return
  for(let p of packs)release(p.id)
  studio.reset();mode='3d';variant=0;templateCategory='';draft={};packs=[];key='';current=0;edits={};undo=[];redo=[];favorites.clear();selected.clear();resolution=0;query.value='';filter.value=category.value='all';refresh()
  if(a==='template')await wait('Создаю проект…',async()=>{
   if(!game&&info.versions.length)await setGame(info.versions[0])
   await importPacks('template',kind)
  })
  break
 }
 case 'load':case 'resume':case 'recent':
  if(!off&&!await confirmBox('Открыть другой проект?','Автосохранение будет заменено. Сохраните текущий проект через Ctrl+S, чтобы вернуться к нему.','Открыть'))return
  await wait('Открываю проект…',()=>loadProject(a,a==='recent'?info.recent[+b.dataset.n]:undefined));break
 case 'save':if(!off&&await rpc('save',{project:project()}))toast('Проект сохранён');break
 case 'export':await exportPack();break
 case 'icon':{
  let image=await rpc('icon');if(image&&editor){draft.icon=image;editor.showIcon()}break
 }
 case 'undo':undoAction();break
 case 'redo':redoAction();break
 case 'replace':await replace();break
 case 'fullreplace':await replace(true);break
 case 'restore':restore();break
 case 'quick':{
  selectPack(+b.closest('[data-card]').dataset.card);await replace(!key.endsWith('.png'));break
 }
 case 'packmenu':packMenu(b,+b.closest('[data-pack]').dataset.pack);break
 case 'group':{const h=b.dataset.k;if(openGroups.has(h))openGroups.delete(h);else openGroups.add(h);applyFilter(false);break}
 case 'allres':filter.value='all';applyFilter(false);studio.schedule();break
 case 'newtab':{
  const pref=localStorage.getItem('newTab')||'ask'
  if(pref==='copy'&&!off)return act('duplicate')
  if(pref==='project')return act('newproject')
  menu(b,[['duplicate','Copy','Копия этой вкладки','Ctrl+T',off],null,['newproject','FilePlus','Новый проект'],['openproject','FolderOpen','Открыть проект…']]);break
 }
 case 'newproject':addProject();break
 case 'openproject':addProject();await act('load');break
 case 'switchproject':switchProject(+b.dataset.n);break
 case 'closeproject':await closeProject(+b.dataset.n);break
 case 'primary':{
  let i=menuContext.i
  if(undo.length&&!await confirmBox('Сменить основной пак?','При смене основы история и замены будут сброшены.','Сменить'))return
  draft={};packs.unshift(...packs.splice(i,1));current=0;undo=[];redo=[];edits={};refresh(true);auto();break
 }
 case 'remove':{
  let i=menuContext.i;if(!(i>0)||!packs[i])break
  let id=packs[i].id
  if(studio.hasPack(id)||[...undo,...redo].some(step=>step.base?.includes(id)||step.patch.some(x=>x.includes(id)))){toast('Этот пак используется в истории или открытых черновиках.');return}
  const gone=clean(packs[i].name);packs.splice(i,1);current=0;refresh(true);auto();release(id);toast('Пак «'+gone+'» убран из проекта');break
 }
 case 'revealpack':rpc('reveal',{id:packs[menuContext.i].id});break
 case 'reveal':rpc('reveal',{id:(get(source(),key,false)||source()).id,key});break
 case 'fav':if(key){if(favorites.has(key))favorites.delete(key);else favorites.add(key);refresh();auto()}break
 case 'copy':await rpc('copy',{text:key});toast('Путь скопирован');break
 case 'history':await modal('История проекта','<pre>'+esc(undo.map(x=>x.label+' — '+x.note+'\n'+x.patch.map(s=>s[0]).join('\n')).join('\n\n')||'Пока без изменений')+'</pre>','Закрыть','');break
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
 case 'credits':await modal('Компоненты','<pre>'+esc(await rpc('credits'))+'</pre>','Закрыть','');break
 case 'settings':
  await modal('Настройки','<div class="settings">'+settingsSheet()+'</div>',null,'',()=>skinPreviews(dlg))
  if(dlg.returnValue==='changes')act('changes')
  break
 case 'versionLog':dlg.close('changes');break
 case 'theme':case 'font':case 'skin':{
  localStorage.setItem(a,b.dataset.v);applyLook()
  if(a==='font'){categoryLabel();adaptSearch()}
  if(needMc())loadMcFont()
  const redraw=()=>{
   const sheet=dlg.querySelector('.settings')
   if(!sheet||!dlg.open)return
   const top=sheet.scrollTop
   sheet.innerHTML=settingsSheet();skinPreviews(sheet)
   sheet.scrollTop=top
   sheet.querySelector('[data-a='+a+'][aria-pressed=true]')?.focus({preventScroll:true})
  }
  redraw();if(a==='font'&&mcFont)mcFont.then(redraw)
  if(a==='skin'&&mode==='hand'&&packs.length)renderScene()
  break
 }
 case 'pref':case 'prefReset':{
  if(a==='prefReset'){if(!await confirmBox('Сбросить настройки?','Тема, шрифт, иконки и остальные настройки вернутся к значениям по умолчанию.','Сбросить'))return;for(const k of [...Object.keys(prefs),'theme','font','skin'])localStorage.removeItem(k)}
  else localStorage.setItem(b.dataset.k,b.dataset.v)
  applyLook()
  const k=a==='pref'?b.dataset.k:''
  if(needMc())loadMcFont()
  if(!k||['icons','packOnly','groups','subcats'].includes(k))rerender()
  if(!k||k==='spin'){view.spin=pref('spin')==='on';tools()}
  if(!k||k==='grid3d')$('#grid').hidden=pref('grid3d')==='off'
  invalidate()
  if(!k)return act('settings')
  const sheet=dlg.querySelector('.settings');if(sheet){const top=sheet.scrollTop;sheet.innerHTML=settingsSheet();skinPreviews(sheet);sheet.scrollTop=top}
  break
 }
 case 'updCheck':checkUpdate(true);break
 case 'updInstall':$('#update').hidden=false;dlg.close();installUpdate();break
 case 'updLater':if(upd.state!=='loading'&&upd.state!=='restart'){$('#update').hidden=true;if(upd.version)localStorage.setItem('skipUpdate',upd.version)}break
 case 'help':await modal('Packsmith · Java Edition','<p>Создайте проект из ZIP или папок. Через «Загрузить» доступны Modrinth, CurseForge и ранее скачанные архивы. Добавьте основной пак, а затем источники. Выберите ресурс слева и вариант внизу. ПКМ открывает действия. Для нескольких файлов используйте Ctrl или Shift.</p><p>Раздел «Состояния блоков» показывает формы из локального клиента с текстурами паков. Для переноса всех связанных ресурсов используйте «С моделью и связями».</p><p>Ctrl+T дублирует вид, Alt+клик открывает ресурс во вкладке, Ctrl+W её закрывает. В JSON и рисовании Ctrl+Enter применяет правки к сборке. Все команды доступны через Ctrl+Shift+P.</p><p>Проект хранит пути к исходникам. Не перемещайте их до экспорта. Ctrl+S сохраняет проект, Ctrl+E собирает готовый пак. Автосохранение доступно на стартовом экране.</p><p>Вид в игре может отличаться. Динамические модели, правила модов, шейдеры и смена формата версии не эмулируются.</p>','Закрыть','');break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');$('#menu').hidden=true
 if(!b?.closest('#menu'))faceHit=null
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
 e.preventDefault();if(dlg.open||$('#online').open||!packs.length)return
 let row=e.target.closest('[data-index]'),pack=e.target.closest('[data-pack]'),card=e.target.closest('[data-card]')
 if(pack){packMenu(e,+pack.dataset.pack);return}
 if(card)selectPack(+card.dataset.card)
 if(row&&!selected.has(filtered[+row.dataset.index]))selectKey(+row.dataset.index)
 faceHit=e.target.closest('#big')?pickFace($('#big'),e.clientX,e.clientY):null
 if(row||card||e.target.closest('#big,#details'))context(e)
})
let drag=null,dragged=false
document.addEventListener('pointerdown',e=>{
 dragged=false
 if(e.button===2)return
 const h=e.target.closest('.handle'),slot=e.target.closest('#scene .slot,#cards .slot,#bench .slot');if(!h&&!slot)return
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
document.addEventListener('pointerup',()=>{if(drag)studio.schedule();drag=null})
document.addEventListener('pointercancel',()=>drag=null)
document.addEventListener('wheel',e=>{
 if(!e.target.closest('#scene .slot,#cards .slot,#bench .slot'))return
 if(e.shiftKey)return
 studio.schedule();e.preventDefault();view.zoom=Math.max(.2,Math.min(14,view.zoom*Math.exp(-e.deltaY*.001)));invalidate()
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
document.addEventListener('dragover',e=>{e.preventDefault();if(!busy&&!dlg.open&&!$('#online').open)$('#drop').hidden=false})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true})
document.addEventListener('drop',e=>{
 e.preventDefault();$('#drop').hidden=true;if(busy||dlg.open||$('#online').open)return
 const files=Array.from(e.dataTransfer.files)
 if(!files.length)return
 if(studio.atHome)studio.resume()
 wait('Добавляю паки…',()=>importPacks('drop',files))
})
let debounce
function searchCatalog(){if(studio.special)studio.open('view');applyFilter();studio.schedule()}
query.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(searchCatalog,140)}
category.innerHTML=options(categories,'all');filter.innerHTML=options(filters,'all')
category.onchange=filter.onchange=searchCatalog
// Ctrl+wheel and Ctrl +/−/0 zoom the code editor only
document.addEventListener('wheel',e=>{if(e.ctrlKey&&e.target.closest?.('.codepane')){e.preventDefault();zoomCode(e.deltaY<0?1:-1)}},{passive:false})
document.addEventListener('keydown',e=>{if(e.ctrlKey&&!e.altKey&&document.activeElement?.closest?.('.codepane')&&['=','+','-','0'].includes(e.key)){e.preventDefault();e.stopPropagation();zoomCode(e.key==='0'?0:e.key==='-'?-1:1)}},true)
$('#subcat').onchange=e=>{sub=e.target.value;applyFilter();studio.schedule()}
$('#list').onscroll=renderList
document.addEventListener('auxclick',e=>{const el=e.target.closest('[data-index]');if(el&&e.button===1)selectKey(+el.dataset.index,e)})
document.addEventListener('pointerdown',e=>{if(e.button===1&&e.target.closest('[data-tab],[data-index]'))e.preventDefault()})
new ResizeObserver(()=>{invalidate();renderList()}).observe($('#list'))
function adaptSearch(){
 const input=$('#home #localq')
 if(input)input.placeholder=innerWidth<1100&&look('font')==='all'?'Поиск':'Поиск по пакам'
}
addEventListener('resize',adaptSearch)
$('#searchbar').insertAdjacentHTML('afterbegin',icon('Search',15))
for(let [id,ic,title] of [['add','Plus','Добавить пак'],['filter','SlidersHorizontal','Ширина текстуры'],['history','History','Вся история']]){
 let b=$('[data-a='+id+']');b.innerHTML=icon(ic);b.title=title
}
async function boot(){
 chromeIcons();view.spin=pref('spin')==='on';$('#grid').hidden=pref('grid3d')==='off'
 info=await rpc('init');home();loadCovers()
 if(needMc())loadMcFont().then(()=>{if(dlg.open&&dlg.querySelector('.fontSample'))dlg.querySelector('.fontSample').textContent=fontNote(look('font'))})
 if(info.updated)act('changes')
 setTimeout(()=>checkUpdate(false),4000)
 rpc('remoteVersions').then(r=>{info.remote=r;if($('#versions'))header()}).catch(()=>{})
}
// updates: one GitHub request per launch; the card appears only when a newer release exists
let upd={state:'idle'}
async function checkUpdate(manual){
 if(upd.state==='checking'||upd.state==='loading')return
 upd={state:'checking'};paintUpdate()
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
 return {checking:'Проверяю обновления…',none:'Установлена последняя версия',error:'Не удалось проверить: '+esc(upd.error||''),ready:'Доступна версия '+esc(upd.version||''),loading:'Загрузка '+Math.round((upd.done||0)*100)+'%',restart:'Перезапуск…'}[upd.state]||''
}
function paintUpdate(){
 const card=$('#update'),row=document.querySelector('.updateRow')
 if(row)row.outerHTML=updateRow()
 if(card.hidden||!upd.version)return
 const notes=(upd.notes||'').split(/\r?\n/).filter(s=>!/^\s*#/.test(s)).map(s=>s.replace(/^[-*\s]+/,'').trim()).filter(Boolean).slice(0,4)
 card.innerHTML='<div class="updHead">'+icon('Sparkles',16)+'<b>Packsmith '+esc(upd.version)+'</b><span>сейчас '+esc(upd.current)+'</span><button data-a="updLater" aria-label="Позже">'+icon('X',15)+'</button></div>'+
  (notes.length?'<ul>'+notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'')+
  (upd.error?'<p class="updErr">'+esc(upd.error)+'</p>':'')+
  (upd.state==='loading'||upd.state==='restart'?'<div class="updBar"><i style="--p:'+(upd.state==='restart'?1:upd.done||0)+'"></i></div><p class="updNote">'+updateStatus()+'</p>':
  '<div class="updActions"><span>'+(upd.size?(upd.size/1048576).toFixed(0)+' МБ, ':'')+'проверка SHA-256</span><button data-a="updLater" class="soft">Позже</button><button data-a="updInstall" class="primary">Обновить</button></div>')
}
function updateRow(){
 return '<div class="updateRow"><span>Packsmith <b class="releaseVersion">'+esc(info?.app||'')+'</b><small class="'+(upd.state==='none'?'upToDate':'')+'">'+updateStatus()+'</small></span>'+btn('versionLog','History','Журнал изменений')+(upd.state==='ready'?'<button data-a="updInstall" class="primary">Обновить</button>':'<button data-a="updCheck" class="soft"'+(upd.state==='checking'||upd.state==='loading'?' disabled':'')+'>'+icon('RefreshCw',14)+'Проверить</button>')+'</div>'
}
boot()









