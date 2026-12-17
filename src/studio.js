import {tr,onLanguage} from './i18n.js'
import {editors} from './editors.js'
import {projectTools} from './tools.js'
import {cameraState,setCamera,clear,show} from './render.js'
import {resolve,short} from './models.js'
import {isCode} from './audit.js'

let kinds
onLanguage(()=>{kinds={view:['Box',tr("Сборка")],json:['FileJson','JSON'],paint:['Brush',tr("Рисование")],check:['CheckCircle2',tr("Проверка")],origin:['Network',tr("Связи")],stack:['Layers',tr("Слои")],rebase:['RefreshCw',tr("Обновить основу")]}})
let commands
onLanguage(()=>{commands=[
 ['home','House',tr("Главная")],['load','FolderOpen',tr("Открыть проект")],['zip','FileArchive',tr("Добавить ZIP"),'Ctrl+O'],['folder','Folder',tr("Добавить папку")],['online','Globe','Modrinth'],['curse','CloudDownload','CurseForge'],['downloads','Download',tr("Загрузки")],['settings','Settings',tr("Настройки")],['changes','History',tr("Журнал изменений")],
 ['duplicate','Plus',tr("Новая вкладка"),'Ctrl+T'],['split','Columns2',tr("Разделить просмотр")],['json','FileJson',tr("Редактировать JSON")],['paint','Brush',tr("Рисовать")],['origin','Network',tr("Откуда это взялось?")],['stack','Layers',tr("Слои и приоритет")],['rebase','RefreshCw',tr("Обновить основу")],['check','CheckCircle2',tr("Проверить сборку")],['history','History',tr("История проекта")],['recipeSave','Save',tr("Сохранить рецепт")],['recipeRead','FolderOpen',tr("Применить рецепт")],['saveLayout','PanelLeft',tr("Сохранить раскладку")],['resetLayout','PanelRight',tr("Сбросить раскладку")],['save','Save',tr("Сохранить проект"),'Ctrl+S'],['export','Download',tr("Экспорт"),'Ctrl+E']
]})
export function createStudio(api){
 const {$,icon,esc,btn,state,restore,modal,act,menu,toast,auto,confirmBox}=api
 let tabs=[],active,home=false,timer,layouts=JSON.parse(localStorage.getItem('layouts')||'{}')
 const desk=$('#desk'),host=$('#bench')
 const workspace=t=>['json','paint'].includes(t?.type)?'edit':['check','rebase'].includes(t?.type)?'check':'build'
 function schedule(){clearTimeout(timer);timer=setTimeout(()=>{timer=null;if(!home)auto()},600)}
 function snapshot(){
  const s=state()
  return {...s.browser,key:s.key,id:s.packs[s.current]?.id,mode:s.mode,variant:s.variant,resolution:s.resolution,cam:s.previewCamera||cameraState(),q:$('#query').value,cat:$('#category').value,filter:$('#filter').value,scroll:$('#list').scrollTop,gallery:$('#gallery').scrollTop,grid:$('#grid').hidden}
 }
 function capture(){if(active&&!home)active.snap=snapshot()}
 const tools=projectTools({...api,open,go,isDirty:()=>tabs.some(t=>t.dirty)})
 const docs=editors({...api,active:()=>active,mark(t){if(!t.dirty){t.dirty=true;bar()}schedule()}})
 function bar(){
  const projects=api.projectTabs()
  desk.hidden=!tabs.length&&!projects
  if(desk.hidden)return
  const label=t=>t.file?.split('/').pop()||(t.type==='view'?short(t.snap.key)||tr("Сборка"):kinds[t.type][1])
  desk.innerHTML=projects+btn('home','House','',tr("Главная"),home||!active?'on':'')+'<div class="strip">'+tabs.map((t,i)=>
   '<div class="docTab '+(t===active&&!home?'active':'')+'" title="'+esc(t.file||t.snap.key||label(t))+'"><button data-a="switchtab" data-tab="'+i+'">'+icon(kinds[t.type][0],14)+'<span class="ellipsis">'+esc(label(t))+'</span>'+(t.dirty?'<i class="dot"></i>':'')+'</button><button data-a="closetab" data-tab="'+i+('" aria-label="'+tr("Закрыть вкладку")+'">')+icon('X',13)+'</button></div>').join('')+'</div>'+
   btn('newtab','Plus','',tr("Новая вкладка"))+'<div class="space"></div><div class="spaces">'+
   [['build','Box',tr("Сборка")],['editspace','FileJson',tr("Правка")],['check','CheckCircle2',tr("Проверка")]].map(([a,i,l])=>btn(a,i,l,l,!home&&workspace(active)===a.replace('editspace','edit')?'on':'')).join('')+'</div>'+
   btn('workspace','MoreHorizontal','',tr("Инструменты проекта"))
  desk.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function layout(reset=false){
  const area=workspace(active),l=reset?{}:layouts[area]||{}
  $('#left').hidden=l.leftHidden??(area==='check')
  $('#right').hidden=l.rightHidden??(area==='edit')
  for(const k of ['left','right','bottom'])document.documentElement.style.setProperty('--'+k,l[k]||'')
  api.columns()
 }
 function stash(){
  const saved={leftHidden:$('#left').hidden,rightHidden:$('#right').hidden}
  for(const k of ['left','right','bottom'])saved[k]=document.documentElement.style.getPropertyValue('--'+k)
  layouts[workspace(active)]=saved;localStorage.setItem('layouts',JSON.stringify(layouts))
  toast(tr("Раскладка сохранена для этой рабочей среды"))
 }
 function switchTo(t){
  if(!t)return
  capture();home=false;active=t
  layout();setCamera(t.snap.cam);$('#grid').hidden=!!t.snap.grid
  restore(t.snap);schedule()
 }
 function open(type,opts={}){
  if(!state().packs.length)return
  const snap={...(home&&active?active.snap:snapshot())}
  if(opts.key){snap.key=opts.key;snap.q='';snap.folder='';snap.sub='all';snap.scopeId='';snap.resolution=0;snap.cat=snap.filter='all';snap.scroll=undefined;snap.mode='3d';snap.variant=0}
  if(opts.id)snap.id=opts.id
  let t=tabs.find(x=>x.type===type&&(type==='check'||type==='stack'||type==='rebase'||opts.file&&opts.file===x.file&&snap.id===x.snap.id))
  if(!t){
   if(tabs.length>=100){toast(tr("Закройте одну из 100 открытых вкладок"));return}
   t={type,snap,file:opts.file,face:opts.face};tabs.push(t)
  }
  if(opts.target)t.target=opts.target
  switchTo(t)
 }
 function go(k,p){open('view',{key:k,id:p.id})}
 function homeScreen(){
  capture();if(!home&&active)auto();home=!!active;clear();api.landing();bar()
 }
 async function close(t){
  if(!t)return
  if(t.dirty&&!await confirmBox(tr("Закрыть вкладку?"),(tr("Правки в")+' ')+t.file+(' '+tr("ещё не применены к сборке.")),tr("Отбросить")))return
  const i=tabs.indexOf(t)
  tabs.splice(i,1);t.closed=true;t.destroy?.()
  if(active===t){
   if(!tabs.length&&localStorage.getItem('lastTab')!=='keep'){active=null;home=false;clear();api.landing();bar();schedule();return}
   if(!tabs.length)tabs.push({type:'view',snap:t.snap})
   switchTo(tabs[Math.max(0,i-1)])
  }else bar()
  schedule()
 }
 function reset(session){
  clearTimeout(timer);timer=null;tools.reset()
  tabs.forEach(t=>{t.closed=true;t.destroy?.()});tabs=[];active=null;home=false
  if(Array.isArray(session?.tabs)){
   for(const t of session.tabs.slice(0,100)){
    if(!t?.snap||!Object.hasOwn(kinds,t.type)||typeof t.snap.key!=='string')continue
    if(['json','paint'].includes(t.type)&&(!/^assets\/.+\.(json|png|mcmeta)$/.test(t.file)||typeof t.file!=='string'))continue
    tabs.push({type:t.type,snap:{...t.snap},file:t.file,dirty:!!t.dirty,buffer:typeof t.buffer==='string'?t.buffer:undefined,face:t.face,order:Array.isArray(t.order)?t.order:undefined,keep:t.keep,split:t.split,target:t.target})
   }
   active=tabs[session.active]||tabs[0];home=!!active
  }
  layout();bar();host.replaceChildren()
 }
 function session(){
  capture()
  return {active:tabs.indexOf(active),tabs:tabs.map(t=>({type:t.type,snap:t.snap,file:t.file,face:t.face,dirty:t.dirty,buffer:t.dirty?t.cm?.state.doc.toString()??(t.buffer??=t.paint?.data()):undefined,order:t.order,keep:t.keep,split:t.split,target:t.target}))}
 }
 function draw(){
  if(!active){active={type:'view',snap:snapshot()};tabs.push(active)}
  home=false;capture();bar()
  const view=active.type==='view'
  $('#center').classList.toggle('special',!view);host.hidden=view
  if(!view){
   if(['json','paint'].includes(active.type))docs.draw(active,host)
   else tools.draw(active,host)
   return true
  }
  host.replaceChildren()
  const pin=active.split,s=state(),p=s.packs.find(p=>p.id===pin?.id)
  const split=!!p&&typeof pin?.key==='string'&&s.mode!=='gallery'
  $('#split').hidden=!split;$('#scene').classList.toggle('divided',split)
  if(split){
   $('#split .splitLabel').innerHTML='<span class="ellipsis">'+esc(short(pin.key))+' · '+esc(p.name)+'</span>'+btn('split','X','',tr("Закрыть второй вид"))
   show($('#split .slot'),p,pin.key,s.get,pin.mode,pin.variant)
  }
  return false
 }
 function documentFor(type){
  const {packs,current,key,get,variant}=state(),p=packs[current]
  if(!key){toast(tr("Выберите ресурс в каталоге"));return}
  const model=resolve(p,key,get,variant)
  const file=type==='paint'?model.primary:isCode(key)?key:model.pieces[0]?.key||[...model.deps].find(isCode)
  if(!file||!get(p,file)||type==='paint'&&!file.endsWith('.png')){toast(type==='paint'?tr("У ресурса нет доступной текстуры"):tr("Нет JSON для этого варианта. Выберите модель или подключите клиент."));return}
  open(type,{file})
 }
 async function palette(){
  const list=state().packs.length?[...commands,['properties','Settings',tr("Свойства проекта")],['texture','Brush',tr("Новая текстура")],['model','FileJson',tr("Новая модель")],['dir','FolderPlus',tr("Новая папка")],['importPNG','Image',tr("Импорт PNG")]]:commands.slice(0,9)
  list.push(['template','FilePlus',tr("Создать ресурс-пак")])
  if(state().current>0)list.push(['mergeCurrent','Layers',tr("Перенести пак в основной…")])
  let result
  await modal(tr("Команды"),('<div class="palette"><input id="commandQuery" autofocus placeholder="'+tr("Найти команду…")+'"><div></div></div>'),tr("Закрыть"),'',()=>{
   const q=$('#commandQuery'),inner=$('.palette div')
   let found=[],i=0
   function draw(){
    found=list.filter(x=>x[2].toLowerCase().includes(q.value.toLowerCase()))
    inner.innerHTML=found.map((x,j)=>'<button data-cmd="'+j+'" class="'+(i===j?'on':'')+'">'+icon(x[1])+'<span class="space">'+esc(x[2])+'</span><small>'+esc(x[3])+'</small></button>').join('')||('<p>'+tr("Команда не найдена")+'</p>')
    inner.querySelector('.on')?.scrollIntoView({block:'nearest'})
   }
   const choose=j=>{if(found[j]){result=found[j][0];$('dialog').close()}}
   inner.onclick=e=>choose(e.target.closest('[data-cmd]')?.dataset.cmd)
   q.oninput=()=>{i=0;draw()}
   q.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();choose(i)}
    if(['ArrowUp','ArrowDown'].includes(e.key)&&found.length){e.preventDefault();i=(i+found.length+(e.key==='ArrowDown'?1:-1))%found.length;draw()}
   }
   draw();q.focus()
  })
  if(result)act(result)
 }
 function action(a,b){
  const run={
   home:homeScreen,commands:palette,switchtab:()=>switchTo(tabs[b.dataset.tab]),closetab:()=>close(b?tabs[b.dataset.tab]:active),
   duplicate:()=>open('view'),nexttab:()=>switchTo(tabs[(tabs.indexOf(active)+1)%tabs.length]),
   build:()=>{const t=home?active:tabs.find(t=>t.type==='view');if(t)switchTo(t);else open('view')},
   backview:()=>{const t=tabs.find(t=>t.type==='view'&&t.snap.key===active.snap.key&&t.snap.id===active.snap.id);if(t)switchTo(t);else open('view')},
   openview:()=>open('view'),
   editspace:()=>{const t=tabs.find(x=>workspace(x)==='edit');if(t)switchTo(t);else documentFor(state().key.endsWith('.png')?'paint':'json')},
   json:()=>documentFor('json'),paint:()=>documentFor('paint'),pretty:()=>active.pretty?.(),
   applydoc:()=>api.wait(tr("Применяю правки…"),()=>docs.apply(active)),
   check:()=>open('check'),refreshCheck:api.redraw,stack:()=>open('stack'),rebase:()=>open('rebase'),
   origin:()=>open('origin',{face:api.face()}),
   recipeSave:tools.recipeSave,recipeRead:tools.recipeRead,
   saveLayout:stash,resetLayout:()=>{delete layouts[workspace(active)];localStorage.setItem('layouts',JSON.stringify(layouts));layout()},
   split:()=>{
    if(home)run.build()
    if(active.type!=='view')run.backview()
    if(!state().key)return
    active.split=active.split?null:{...snapshot(),mode:state().mode==='gallery'?'3d':state().mode}
    if(active.split)toast(tr("Справа закреплён текущий вариант. Слева выберите другой ресурс или пак."))
    api.redraw();schedule()
   },
   workspace:()=>menu(b,[...commands.slice(10,16),null,...commands.slice(17,21),null,['commands','Search',tr("Все команды"),'Ctrl+Shift+P']]),
  }
  if(!Object.hasOwn(run,a))return false
  if(!active&&!['home','commands','build','duplicate','openview'].includes(a))return true
  if(home&&!['home','commands','workspace','switchtab','closetab','nexttab','duplicate','build'].includes(a))switchTo(active)
  run[a]();return true
 }
 desk.onauxclick=e=>{const el=e.target.closest('[data-tab]');if(e.button===1&&el)close(tabs[el.dataset.tab])}
 desk.onwheel=e=>{if(e.deltaY)desk.querySelector('.strip').scrollLeft+=e.deltaY}
 return {action,draw,reset,session,schedule,bar,capture,go,open,tools,homeScreen,
  resume(){if(active)switchTo(active)},
  get atHome(){return home},get special(){return active&&active.type!=='view'},
  get dirty(){return tabs.some(x=>x.dirty)},get document(){return !!active?.file},
  get pending(){return !!timer},get active(){return active},hasPack:id=>tabs.some(t=>t.dirty&&t.snap.id===id)}
}
