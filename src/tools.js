import {tr} from './i18n.js'
import {resolve,generated,locate,short,lookup} from './models.js'
import {inspect,reverseIndex,stackChanges,rebasePlan,isolate,isCode,textOf} from './audit.js'
import {show} from './render.js'

export function projectTools(api){
 const {state,btn,esc,icon,options,rpc,open,go,confirmBox,modal,toast,commit,wait}=api
 let cache
 const dimensions=files=>rpc('dimensions',{files})
 const audit=()=>inspect(state(),dimensions)
 const msg=p=>'<b>'+esc(p.message)+'</b><small>'+esc(p.k)+'</small>'+(p.target?'<small>→ '+esc(p.target)+'</small>':'')
 function table(host,rows,render,action){
  let limit=60,filtered=rows
  const list=host.querySelector('.resultList'),search=host.querySelector('.toolSearch')
  function paint(){
   list.innerHTML=filtered.slice(0,limit).map((r,i)=>'<div class="result" data-result="'+i+'">'+render(r,i)+'</div>').join('')||
    ('<div class="emptyNote">'+tr("Нет совпадений")+'</div>')
   if(filtered.length>limit)list.insertAdjacentHTML('beforeend',('<button class="moreRows">'+tr("Показать ещё ·")+' ')+(filtered.length-limit)+'</button>')
  }
  search.oninput=()=>{
   const q=search.value.toLowerCase();filtered=rows.filter(r=>[r.k,r.message,r.target,r.name].join(' ').toLowerCase().includes(q))
   limit=60;paint();list.scrollTop=0
  }
  list.onclick=e=>{
   if(e.target.closest('.moreRows')){limit+=100;paint();return}
   const el=e.target.closest('[data-result]')
   if(el)action(filtered[+el.dataset.result],e,el)
  }
  paint()
 }
 const search=()=>('<input class="toolSearch" placeholder="'+tr("Поиск по файлам")+'" aria-label="'+tr("Поиск по файлам")+'"><div class="resultList"></div>')
 const heading=(ic,title,right='')=>'<div class="docbar">'+icon(ic)+'<b class="space ellipsis">'+esc(title)+'</b>'+right+'</div>'
 function jump(k,p){
  if(k==='pack.mcmeta'){toast(tr("Проверьте pack.mcmeta в исходном паке"));return}
  if(isCode(k)&&state().get(p,k))open('json',{file:k,id:p.id,key:k})
  else go(k,p)
 }
 async function check(host){
  const {packs,game,get,edits,undo}=state(),p=packs[0]
  host.innerHTML=heading('CheckCircle2',tr("Проверка сборки"),btn('export','Download',tr("Экспорт"),'','soft'))+('<div class="toolBody">'+tr("Проверяю файлы…")+'</div>')
  const body=host.lastElementChild
  const rows=await audit()
  if(!body.isConnected)return
  const errors=rows.filter(x=>!x.warning).length
  body.innerHTML='<h2>'+(rows.length?(tr("Ошибок")+' ')+errors+(' '+tr("· Предупреждений")+' ')+(rows.length-errors):tr("Проблем не найдено"))+'</h2><p>'+esc(p.name)+' · '+(game?'Java '+esc(game.name):tr("Без клиента. Ссылки на ванильные ресурсы могут быть недоступны."))+'</p>'+
   '<div class="toolRow">'+btn('refreshCheck','RefreshCw',tr("Проверить ещё раз"),'','soft')+btn('history','History',(tr("История ·")+' ')+undo.length)+btn('recipeSave','Save',tr("Сохранить рецепт"))+'</div>'+
   (rows.length?search():('<div class="toolNote">'+tr("Проверены модели, ссылки на файлы и параметры анимаций. Изменено файлов ·")+' ')+Object.keys(edits).length+'</div>')
  if(rows.length)table(body,rows,r=>icon(r.warning?'Info':'AlertCircle')+'<div class="space">'+msg(r)+'</div>'+
   (r.target&&!get(p,r.target)&&packs.slice(1).some(pack=>pack.index.has(r.target))?('<button class="soft" data-fix>'+tr("Добавить")+'</button>'):'')+('<button>'+tr("Открыть")+'</button>'),async(r,e)=>{
    if(e.target.closest('[data-fix]')){
     const candidates=packs.slice(1).filter(pack=>pack.index.has(r.target))
     if(await modal(tr("Добавить отсутствующий файл"),'<p>'+esc(r.target)+'</p><select id="fixSource">'+options(Object.fromEntries(candidates.map(x=>[x.id,x.name])),candidates[0].id)+'</select>',tr("Добавить"))){
      const id=document.querySelector('#fixSource').value,changes={[r.target]:id}
      if(candidates.find(c=>c.id===id).index.has(r.target+'.mcmeta'))changes[r.target+'.mcmeta']=id
      commit(changes,[r.target],"Исправление ссылки",short(r.target))
     }
    }else jump(r.k,p)
   })
 }
 function origin(t,host){
  const {packs,game,get,edits,key,current,variant}=state(),p=packs[current]
  const r=resolve(p,key,get,variant),face=t.face
  const texture=face?.texture||r.primary,model=face?.model||r.pieces[0]?.key
  const rev=api.revision()
  if(cache?.p!==p||cache.rev!==rev||cache.game!==game)cache={p,rev,game,find:reverseIndex(p,get,p===packs[0]?edits:{})}
  const files=[...new Set([model,texture,...r.deps].filter(Boolean))]
  const focus=t.focus||((key.includes('/models/')||key.includes('/blockstates/'))&&!face?key:texture)
  const uses=cache.find(focus)
  const can=model&&texture&&get(p,texture)&&!get(p,texture).vanilla&&get(p,model)
  const dirs={north:tr("Север"),south:tr("Юг"),east:tr("Восток"),west:tr("Запад"),up:tr("Верх"),down:tr("Низ")}
  host.innerHTML=heading('Network',tr("Откуда это взялось?"),btn('backview','Box',tr("К модели"),'','soft'))+
   '<div class="toolBody"><h2>'+esc(short(key))+'</h2><p>'+esc(p.name)+(face?' · '+esc(dirs[face.dir])+' · '+esc(face.ref):(' '+tr("· Выберите файл, чтобы увидеть его связи")))+'</p>'+
   '<div class="trace">'+files.map((k,i)=>{
    const src=get(p,k)
    return '<div class="traceRow '+(k===focus?'current':'')+'"><button data-trace="'+i+'">'+icon(isCode(k)?'FileJson':'Image')+'<span class="space">'+esc(k)+'<small>'+esc(src?.name||tr("Файл не найден"))+'</small></span></button>'+(src?'<button data-jump="'+i+('" title="'+tr("Открыть")+'">')+icon('ArrowRight')+'</button>':'')+'</div>'
   }).join('')+'</div>'+
   (texture?.endsWith('.png')?'<div class="toolRow">'+(can?'<button class="soft" data-isolate>'+icon('Copy')+(tr("Отдельная текстура для модели")+'</button>'):'')+(current&&get(p,texture,false)?'<button data-shared>'+icon('Layers')+(tr("Заменить общую")+'</button>'):'')+'</div>':'')+
   ('<h3>'+tr("Где используется ·")+' ')+uses.length+'</h3><p>'+esc(focus)+'</p>'+(uses.length?search():('<p>'+tr("Прямых и косвенных ссылок в моделях и состояниях нет.")+'</p>'))+'</div>'
  const body=host.lastElementChild
  body.querySelectorAll('[data-trace]').forEach(b=>b.onclick=()=>{t.focus=files[b.dataset.trace];origin(t,host)})
  body.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jump(files[b.dataset.jump],p))
  if(uses.length)table(body,uses.map(k=>({k})),r=>icon('FileJson')+'<div class="space">'+esc(r.k)+'<small>'+esc(get(p,r.k)?.name)+'</small></div>'+icon('ArrowRight'),r=>go(r.k,p))
  const separate=body.querySelector('[data-isolate]')
  if(separate)separate.onclick=()=>separateTexture(p,model,texture)
  const shared=body.querySelector('[data-shared]')
  if(shared)shared.onclick=async()=>{
   if(!await confirmBox(tr("Заменить общую текстуру?"),texture+tr("\nИзменение коснётся всех моделей, которые используют этот PNG."),tr("Заменить")))return
   const mc=texture+'.mcmeta',patch={[texture]:get(p,texture,false).id}
   if(get(p,mc,false))patch[mc]=get(p,mc,false).id
   else if(get(packs[0],mc,false))patch[mc]=null
   commit(patch,[texture],"Общая текстура",short(texture))
  }
 }
 async function separateTexture(p,model,texture){
  const {get,packs}=state(),source=get(p,texture)
  let parent=model,vars={},seen=new Set()
  while(parent&&!seen.has(parent)&&seen.size<40){
   seen.add(parent);const obj=get(p,parent)?.json(parent)
   vars={...obj?.textures,...vars}
   parent=obj?.parent?locate(obj.parent,'models'):''
  }
  const ns=model.split('/')[1],base=ns+':'+(texture.includes('/textures/item/')?'item':'block')+'/packsmith/'+short(model)+'_'+short(texture)
  let ref=base,n=1
  while(get(packs[0],locate(ref,'textures'))||packs.some(x=>x.index.has(locate(ref,'textures'))))ref=base+'_'+n++
  const file=locate(ref,'textures')
  const obj=isolate({...get(p,model).json(model),textures:vars},texture,ref)
  if(!obj)throw Error(tr("Для этой модели нет отдельной ссылки на текстуру"))
  if(!await confirmBox(tr("Создать отдельную текстуру?"),model+tr("\nМодель и её ссылка будут записаны в основной пак. Все варианты, использующие эту модель, получат отдельный PNG.\n")+file,tr("Создать")))return
  const changes=await wait(tr("Копирую текстуру…"),async()=>{
   const blob=await (await fetch(source.image(texture))).blob()
   const png=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=no;reader.readAsDataURL(blob)})
   const patch={[file]:'paint:'+await rpc('paint',{png})}
   const mc=texture+'.mcmeta',anim=get(p,mc,false)?.json(mc)
   for(const [k,json] of [[model,obj],[file+'.mcmeta',anim]])if(json){
    const id=await rpc('paint',{json:JSON.stringify(json,null,2)})
    generated.set(id,json);patch[k]='paint:'+id
   }
   return patch
  })
  if(changes){commit(changes,[model],"Отдельная текстура",short(model));go(model,packs[0])}
 }
 function layers(t,host){
  const {packs,key,game,edits,variant}=state()
  t.order=(t.order||[]).filter(id=>packs.slice(1).some(p=>p.id===id))
  for(const p of packs.slice(1))if(!t.order.includes(p.id))t.order.push(p.id)
  const list=[packs[0],...t.order.map(id=>packs.find(p=>p.id===id))]
  const {changes,owners}=stackChanges(list)
  const keep=t.keep!==false
  if(keep)for(const k of Object.keys(edits))delete changes[k]
  const read=lookup(packs,game,{...edits,...changes})
  const conflicts=[...owners].filter(([,ps])=>ps.length>1).map(([k,ps])=>({k,name:ps.map(p=>p.name).join(' → '),winner:read(packs[0],k,false)?.name||tr("Удалено")}))
  host.innerHTML=heading('Layers',tr("Порядок паков"))+('<div class="toolBody"><div class="layerPreview"><div><h2>'+tr("Приоритет сверху вниз")+'</h2><p>'+tr("Основа всегда внизу. Выше неё можно менять порядок источников.")+'</p>')+
    [...list].reverse().map((p,i)=>'<div class="layerLine"><span class="space ellipsis">'+esc(p.name)+'</span>'+(p===packs[0]?('<small>'+tr("Основной")+'</small>'):('<button title="'+tr("Выше")+'" data-move="')+i+'" data-step="-1" '+(!i?'disabled':'')+'>'+icon('ArrowUp')+('</button><button title="'+tr("Ниже")+'" data-move="')+i+'" data-step="1" '+(i===t.order.length-1?'disabled':'')+'>'+icon('ArrowDown')+'</button>')+'</div>').join('')+
    '</div><div class="sample"><div class="slot"></div><small>'+esc(short(key))+' · '+esc(read(packs[0],key)?.name)+'</small></div></div>'+
    '<label class="keep"><input type="checkbox" '+(keep?'checked':'')+('>'+tr("Сохранить мои замены поверх слоёв")+'</label><div class="toolRow"><button class="primary" data-merge ')+(!Object.keys(changes).length?'disabled':'')+('>'+tr("Применить ·")+' ')+Object.keys(changes).length+'</button>'+btn('add','Plus',tr("Добавить пак"))+('</div><h3>'+tr("Совпадения ·")+' ')+conflicts.length+'</h3>'+(conflicts.length?search():('<p>'+tr("Одинаковых путей нет")+'</p>'))+'</div>'
  if(key)show(host.querySelector('.sample .slot'),packs[0],key,read,'3d',variant)
  host.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{
   const i=t.order.length-1-Number(b.dataset.move)
   t.order.splice(i-Number(b.dataset.step),0,...t.order.splice(i,1));api.redraw();api.auto()
  })
  host.querySelector('.keep input').onchange=e=>{t.keep=e.target.checked;api.redraw();api.auto()}
  host.querySelector('[data-merge]').onclick=async()=>{
   if(await confirmBox(tr("Применить слои?"),tr("В проект попадут файлы из assets всех источников. Порядок сохранится в заменах. Действие можно отменить."),tr("Применить")))
    commit(changes,Object.keys(changes),"Объединение слоёв",list.map(p=>p.name).join(' → '))
  }
  if(conflicts.length)table(host,conflicts,r=>'<div class="space">'+esc(r.k)+'<small>'+esc(r.name)+'</small></div><b>'+esc(r.winner)+'</b>',r=>go(r.k,packs[0]))
 }

 function rebase(t,host){
  const {packs,edits,get}=state(),p=packs[0],next=packs.slice(1).find(x=>x.id===t.target)||packs[1]
  const plan=next?rebasePlan(p,next,edits,packs):[],conflicts=plan.filter(r=>r.conflict)
  host.innerHTML=heading('RefreshCw',tr("Обновить основу"))+'<div class="toolBody"><h2>'+esc(p.name)+('</h2><p>'+tr("Добавьте новую версию как источник, затем выберите её здесь. Предыдущая основа останется в проекте.")+'</p><div class="toolRow">')+
   (next?('<select id="targetPack" aria-label="'+tr("Новая основа")+'">')+options(Object.fromEntries(packs.slice(1).map(x=>[x.id,x.name])),next.id)+'</select>':'')+btn('add','Plus',tr("Добавить пак"),'','soft')+'</div>'+
   (next?('<h3>'+tr("Автоматически ·")+' ')+(plan.length-conflicts.length)+('　'+tr("На проверке ·")+' ')+conflicts.length+('</h3><p>'+tr("Совпадения проверяются по пути и содержимому. Выберите, что оставить там, где изменилась и основа, и ваша версия.")+'</p>')+
    ('<div class="toolRow"><button class="primary" data-rebase>'+tr("Сменить основу")+'</button>')+(conflicts.length?('<button data-all="mine">'+tr("Везде мои")+'</button><button data-all="new">'+tr("Везде новые")+'</button>'):'')+'</div>'+(conflicts.length?search():''):'')+'</div>'
  if(!next)return
  const body=host.lastElementChild
  const stamp=next.id+'-'+api.revision()
  if(t.review!==stamp){t.review=stamp;t.choices=new Map()}
  const choices=t.choices
  function compare(k){
   const panels=[get(p,k,false),get(next,k,false)].map((src,i)=>{
    const text=src&&isCode(k)?textOf(src,k):''
    const content=!src?('<p>'+tr("Файл отсутствует")+'</p>'):k.endsWith('.png')?'<img src="'+esc(src.image(k))+'">':text?'<pre>'+esc(text.slice(0,80000))+(text.length>80000?'…':'')+'</pre>':'<p>'+esc(src.name)+'</p>'
    return '<div><b>'+(i?tr("Новая основа"):tr("Моя версия"))+'</b>'+content+'</div>'
   })
   modal(short(k),'<div class="conflictPair">'+panels.join('')+'</div>',tr("Закрыть"),'')
  }
  body.querySelector('#targetPack').onchange=e=>{t.target=e.target.value;rebase(t,host)}
  const submit=body.querySelector('[data-rebase]')
  function update(){
   submit.disabled=choices.size!==conflicts.length
   submit.textContent=submit.disabled?(tr("Осталось выбрать ·")+' ')+(conflicts.length-choices.size):tr("Сменить основу")
  }
  function render(){
   if(conflicts.length)table(body,conflicts,r=>'<div class="space">'+esc(r.k)+'<small>'+(r.removed?tr("Удалён в новой версии"):tr("Изменён в новой версии"))+('</small></div><button title="'+tr("Сравнить версии")+'">')+icon('Columns2')+'</button>'+['mine','new'].map((v,i)=>'<button class="'+(choices.get(r.k)===v?'on':'soft')+'" data-pick="'+v+'">'+(i?tr("Новая"):tr("Моя"))+'</button>').join(''),(r,e,el)=>{
    const choice=e.target.dataset.pick;if(!choice){compare(r.k);return}
    choices.set(r.k,choice);el.querySelectorAll('[data-pick]').forEach(b=>b.className=b===e.target?'on':'soft');update()
   })
   update()
  }
  render()
  body.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>{for(const r of conflicts)choices.set(r.k,b.dataset.all);body.querySelector('.toolSearch').value='';render()})
  submit.onclick=async()=>{
   if(!await confirmBox(tr("Сменить основу?"),p.name+' → '+next.name+tr("\nПосле переноса откроется проверка. Смену можно отменить через Ctrl+Z."),tr("Перенести")))return
   const changes=Object.fromEntries(plan.filter(r=>choices.get(r.k)==='new'||r.identical).map(r=>[r.k,'']))
   commit(changes,[],"Обновление основы",p.name+' → '+next.name,{base:[p.id,next.id]})
   open('check')
  }
 }
 async function recipeSave(){
  const {packs,edits,draft}=state()
  if(api.isDirty()&&!await confirmBox(tr("Есть черновики"),tr("Рецепт включает только применённые правки."),tr("Продолжить")))return
  const file=await wait(tr("Готовлю рецепт…"),()=>rpc('recipeSave',{ids:packs.map(p=>p.id),changes:edits,meta:api.metadata(draft),icon:draft.icon}))
  if(file)toast((tr("Рецепт сохранён ·")+' ')+file)
 }
 async function recipeRead(){
  const r=await wait(tr("Читаю рецепт…"),()=>rpc('recipeRead'))
  if(!r)return
  const {packs,edits,draft}=state()
  const form=r.sources.map(({name,hash},i)=>{
   const match=packs.find(p=>r.signatures[p.id]===hash)
   const opts=Object.fromEntries((i?packs:[packs[0]]).map(p=>[p.id,p.name+(r.signatures[p.id]===hash?(' '+tr("· совпадает")):(' '+tr("· другая версия")))]))
   return '<label>'+esc(name)+(i?'':(' '+tr("· основа")))+'<select data-recipe>'+options(opts,i?match?.id:packs[0].id)+'</select></label>'
  }).join('')
  if(!await modal(tr("Применить рецепт?"),('<p>'+tr("Файлов в рецепте ·")+' ')+r.count+(tr(". Сопоставьте источники. Список замен будет заменён целиком, действие можно отменить.")+'</p><div class="recipeMap">')+form+'</div>',tr("Применить")))return
  const ids=[...document.querySelectorAll('[data-recipe]')].map(el=>el.value)
  if(ids.some((id,i)=>r.signatures[id]!==r.sources[i].hash)&&!await confirmBox(tr("Версии отличаются"),tr("Содержимое некоторых паков отличается от рецепта. После применения проверьте результат."),tr("Продолжить")))return
  const {changes,meta,icon:cover}=await wait(tr("Применяю рецепт…"),()=>rpc('recipeApply',{ids}))
  await api.loadGenerated(Object.entries(changes))
  const next={name:draft.name,icon:cover}
  if(meta){const {pack}=JSON.parse(meta);next.description=pack.description;const fmt=Number(pack.pack_format??(Array.isArray(pack.min_format)?pack.min_format[0]:pack.min_format));if(Number.isInteger(fmt)&&fmt>0&&fmt!==packs[0].format){next.format=fmt;next.target='manual'}}
  for(const k of Object.keys(edits))if(!Object.hasOwn(changes,k))changes[k]=''
  commit(changes,Object.keys(changes),"Применение рецепта",r.count+(' '+tr("файлов")),{drafts:[draft,next],recipeCount:r.count})
  open('check')
 }
 return {
  recipeSave,recipeRead,reset(){cache=null},
  async preflight(){
   const rows=await wait(tr("Проверяю сборку…"),audit)
   if(!rows)return false
   if(rows.length&&!await modal((tr("Есть замечания ·")+' ')+rows.length,('<p>'+tr("Первые результаты проверки")+'</p><div class="preflight">')+rows.slice(0,4).map(r=>'<div>'+msg(r)+'</div>').join('')+'</div>',tr("Продолжить экспорт"),tr("К проверке"))){open('check');return false}
   return true
  },
  draw(t,host){
   host.replaceChildren()
   if(t.type==='check')return check(host)
   if(t.type==='origin')return origin(t,host)
   if(t.type==='stack')return layers(t,host)
   if(t.type==='rebase')return rebase(t,host)
  }
 }
}
