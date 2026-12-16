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
    '<div class="emptyNote">Нет совпадений</div>'
   if(filtered.length>limit)list.insertAdjacentHTML('beforeend','<button class="moreRows">Показать ещё · '+(filtered.length-limit)+'</button>')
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
 const search='<input class="toolSearch" placeholder="Поиск по файлам" aria-label="Поиск по файлам"><div class="resultList"></div>'
 const heading=(ic,title,right='')=>'<div class="docbar">'+icon(ic)+'<b class="space ellipsis">'+esc(title)+'</b>'+right+'</div>'
 function jump(k,p){
  if(k==='pack.mcmeta'){toast('Проверьте pack.mcmeta в исходном паке');return}
  if(isCode(k)&&state().get(p,k))open('json',{file:k,id:p.id,key:k})
  else go(k,p)
 }
 async function check(host){
  const {packs,game,get,edits,undo}=state(),p=packs[0]
  host.innerHTML=heading('CheckCircle2','Проверка сборки',btn('export','Download','Экспорт','','soft'))+'<div class="toolBody">Проверяю файлы…</div>'
  const body=host.lastElementChild
  const rows=await audit()
  if(!body.isConnected)return
  const errors=rows.filter(x=>!x.warning).length
  body.innerHTML='<h2>'+(rows.length?'Ошибок '+errors+' · Предупреждений '+(rows.length-errors):'Проблем не найдено')+'</h2><p>'+esc(p.name)+' · '+(game?'Java '+esc(game.name):'Без клиента. Ссылки на ванильные ресурсы могут быть недоступны.')+'</p>'+
   '<div class="toolRow">'+btn('refreshCheck','RefreshCw','Проверить ещё раз','','soft')+btn('history','History','История · '+undo.length)+btn('recipeSave','Save','Сохранить рецепт')+'</div>'+
   (rows.length?search:'<div class="toolNote">Проверены модели, ссылки на файлы и параметры анимаций. Изменено файлов · '+Object.keys(edits).length+'</div>')
  if(rows.length)table(body,rows,r=>icon(r.warning?'Info':'AlertCircle')+'<div class="space">'+msg(r)+'</div>'+
   (r.target&&!get(p,r.target)&&packs.slice(1).some(pack=>pack.index.has(r.target))?'<button class="soft" data-fix>Добавить</button>':'')+'<button>Открыть</button>',async(r,e)=>{
    if(e.target.closest('[data-fix]')){
     const candidates=packs.slice(1).filter(pack=>pack.index.has(r.target))
     if(await modal('Добавить отсутствующий файл','<p>'+esc(r.target)+'</p><select id="fixSource">'+options(Object.fromEntries(candidates.map(x=>[x.id,x.name])),candidates[0].id)+'</select>','Добавить')){
      const id=document.querySelector('#fixSource').value,changes={[r.target]:id}
      if(candidates.find(c=>c.id===id).index.has(r.target+'.mcmeta'))changes[r.target+'.mcmeta']=id
      commit(changes,[r.target],'Исправление ссылки',short(r.target))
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
  const dirs={north:'Север',south:'Юг',east:'Восток',west:'Запад',up:'Верх',down:'Низ'}
  host.innerHTML=heading('Network','Откуда это взялось?',btn('backview','Box','К модели','','soft'))+
   '<div class="toolBody"><h2>'+esc(short(key))+'</h2><p>'+esc(p.name)+(face?' · '+esc(dirs[face.dir])+' · '+esc(face.ref):' · Выберите файл, чтобы увидеть его связи')+'</p>'+
   '<div class="trace">'+files.map((k,i)=>{
    const src=get(p,k)
    return '<div class="traceRow '+(k===focus?'current':'')+'"><button data-trace="'+i+'">'+icon(isCode(k)?'FileJson':'Image')+'<span class="space">'+esc(k)+'<small>'+esc(src?.name||'Файл не найден')+'</small></span></button>'+(src?'<button data-jump="'+i+'" title="Открыть">'+icon('ArrowRight')+'</button>':'')+'</div>'
   }).join('')+'</div>'+
   (texture?.endsWith('.png')?'<div class="toolRow">'+(can?'<button class="soft" data-isolate>'+icon('Copy')+'Отдельная текстура для модели</button>':'')+(current&&get(p,texture,false)?'<button data-shared>'+icon('Layers')+'Заменить общую</button>':'')+'</div>':'')+
   '<h3>Где используется · '+uses.length+'</h3><p>'+esc(focus)+'</p>'+(uses.length?search:'<p>Прямых и косвенных ссылок в моделях и состояниях нет.</p>')+'</div>'
  const body=host.lastElementChild
  body.querySelectorAll('[data-trace]').forEach(b=>b.onclick=()=>{t.focus=files[b.dataset.trace];origin(t,host)})
  body.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jump(files[b.dataset.jump],p))
  if(uses.length)table(body,uses.map(k=>({k})),r=>icon('FileJson')+'<div class="space">'+esc(r.k)+'<small>'+esc(get(p,r.k)?.name)+'</small></div>'+icon('ArrowRight'),r=>go(r.k,p))
  const separate=body.querySelector('[data-isolate]')
  if(separate)separate.onclick=()=>separateTexture(p,model,texture)
  const shared=body.querySelector('[data-shared]')
  if(shared)shared.onclick=async()=>{
   if(!await confirmBox('Заменить общую текстуру?',texture+'\nИзменение коснётся всех моделей, которые используют этот PNG.','Заменить'))return
   const mc=texture+'.mcmeta',patch={[texture]:get(p,texture,false).id}
   if(get(p,mc,false))patch[mc]=get(p,mc,false).id
   else if(get(packs[0],mc,false))patch[mc]=null
   commit(patch,[texture],'Общая текстура',short(texture))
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
  if(!obj)throw Error('Для этой модели нет отдельной ссылки на текстуру')
  if(!await confirmBox('Создать отдельную текстуру?',model+'\nМодель и её ссылка будут записаны в основной пак. Все варианты, использующие эту модель, получат отдельный PNG.\n'+file,'Создать'))return
  const changes=await wait('Копирую текстуру…',async()=>{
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
  if(changes){commit(changes,[model],'Отдельная текстура',short(model));go(model,packs[0])}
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
  const conflicts=[...owners].filter(([,ps])=>ps.length>1).map(([k,ps])=>({k,name:ps.map(p=>p.name).join(' → '),winner:read(packs[0],k,false)?.name||'Удалено'}))
  host.innerHTML=heading('Layers','Порядок паков')+'<div class="toolBody"><div class="layerPreview"><div><h2>Приоритет сверху вниз</h2><p>Основа всегда внизу. Выше неё можно менять порядок источников.</p>'+
    [...list].reverse().map((p,i)=>'<div class="layerLine"><span class="space ellipsis">'+esc(p.name)+'</span>'+(p===packs[0]?'<small>Основной</small>':'<button title="Выше" data-move="'+i+'" data-step="-1" '+(!i?'disabled':'')+'>'+icon('ArrowUp')+'</button><button title="Ниже" data-move="'+i+'" data-step="1" '+(i===t.order.length-1?'disabled':'')+'>'+icon('ArrowDown')+'</button>')+'</div>').join('')+
    '</div><div class="sample"><div class="slot"></div><small>'+esc(short(key))+' · '+esc(read(packs[0],key)?.name)+'</small></div></div>'+
    '<label class="keep"><input type="checkbox" '+(keep?'checked':'')+'>Сохранить мои замены поверх слоёв</label><div class="toolRow"><button class="primary" data-merge '+(!Object.keys(changes).length?'disabled':'')+'>Применить · '+Object.keys(changes).length+'</button>'+btn('add','Plus','Добавить пак')+'</div><h3>Совпадения · '+conflicts.length+'</h3>'+(conflicts.length?search:'<p>Одинаковых путей нет</p>')+'</div>'
  if(key)show(host.querySelector('.sample .slot'),packs[0],key,read,'3d',variant)
  host.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{
   const i=t.order.length-1-Number(b.dataset.move)
   t.order.splice(i-Number(b.dataset.step),0,...t.order.splice(i,1));api.redraw();api.auto()
  })
  host.querySelector('.keep input').onchange=e=>{t.keep=e.target.checked;api.redraw();api.auto()}
  host.querySelector('[data-merge]').onclick=async()=>{
   if(await confirmBox('Применить слои?','В проект попадут файлы из assets всех источников. Порядок сохранится в заменах. Действие можно отменить.','Применить'))
    commit(changes,Object.keys(changes),'Объединение слоёв',list.map(p=>p.name).join(' → '))
  }
  if(conflicts.length)table(host,conflicts,r=>'<div class="space">'+esc(r.k)+'<small>'+esc(r.name)+'</small></div><b>'+esc(r.winner)+'</b>',r=>go(r.k,packs[0]))
 }

 function rebase(t,host){
  const {packs,edits,get}=state(),p=packs[0],next=packs.slice(1).find(x=>x.id===t.target)||packs[1]
  const plan=next?rebasePlan(p,next,edits,packs):[],conflicts=plan.filter(r=>r.conflict)
  host.innerHTML=heading('RefreshCw','Обновить основу')+'<div class="toolBody"><h2>'+esc(p.name)+'</h2><p>Добавьте новую версию как источник, затем выберите её здесь. Предыдущая основа останется в проекте.</p><div class="toolRow">'+
   (next?'<select id="targetPack" aria-label="Новая основа">'+options(Object.fromEntries(packs.slice(1).map(x=>[x.id,x.name])),next.id)+'</select>':'')+btn('add','Plus','Добавить пак','','soft')+'</div>'+
   (next?'<h3>Автоматически · '+(plan.length-conflicts.length)+'　На проверке · '+conflicts.length+'</h3><p>Совпадения проверяются по пути и содержимому. Выберите, что оставить там, где изменилась и основа, и ваша версия.</p>'+
    '<div class="toolRow"><button class="primary" data-rebase>Сменить основу</button>'+(conflicts.length?'<button data-all="mine">Везде мои</button><button data-all="new">Везде новые</button>':'')+'</div>'+(conflicts.length?search:''):'')+'</div>'
  if(!next)return
  const body=host.lastElementChild
  const stamp=next.id+'-'+api.revision()
  if(t.review!==stamp){t.review=stamp;t.choices=new Map()}
  const choices=t.choices
  function compare(k){
   const panels=[get(p,k,false),get(next,k,false)].map((src,i)=>{
    const text=src&&isCode(k)?textOf(src,k):''
    const content=!src?'<p>Файл отсутствует</p>':k.endsWith('.png')?'<img src="'+esc(src.image(k))+'">':text?'<pre>'+esc(text.slice(0,80000))+(text.length>80000?'…':'')+'</pre>':'<p>'+esc(src.name)+'</p>'
    return '<div><b>'+(i?'Новая основа':'Моя версия')+'</b>'+content+'</div>'
   })
   modal(short(k),'<div class="conflictPair">'+panels.join('')+'</div>','Закрыть','')
  }
  body.querySelector('#targetPack').onchange=e=>{t.target=e.target.value;rebase(t,host)}
  const submit=body.querySelector('[data-rebase]')
  function update(){
   submit.disabled=choices.size!==conflicts.length
   submit.textContent=submit.disabled?'Осталось выбрать · '+(conflicts.length-choices.size):'Сменить основу'
  }
  function render(){
   if(conflicts.length)table(body,conflicts,r=>'<div class="space">'+esc(r.k)+'<small>'+(r.removed?'Удалён в новой версии':'Изменён в новой версии')+'</small></div><button title="Сравнить версии">'+icon('Columns2')+'</button>'+['mine','new'].map((v,i)=>'<button class="'+(choices.get(r.k)===v?'on':'soft')+'" data-pick="'+v+'">'+(i?'Новая':'Моя')+'</button>').join(''),(r,e,el)=>{
    const choice=e.target.dataset.pick;if(!choice){compare(r.k);return}
    choices.set(r.k,choice);el.querySelectorAll('[data-pick]').forEach(b=>b.className=b===e.target?'on':'soft');update()
   })
   update()
  }
  render()
  body.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>{for(const r of conflicts)choices.set(r.k,b.dataset.all);body.querySelector('.toolSearch').value='';render()})
  submit.onclick=async()=>{
   if(!await confirmBox('Сменить основу?',p.name+' → '+next.name+'\nПосле переноса откроется проверка. Смену можно отменить через Ctrl+Z.','Перенести'))return
   const changes=Object.fromEntries(plan.filter(r=>choices.get(r.k)==='new'||r.identical).map(r=>[r.k,'']))
   commit(changes,[],'Обновление основы',p.name+' → '+next.name,{base:[p.id,next.id]})
   open('check')
  }
 }
 async function recipeSave(){
  const {packs,edits,draft}=state()
  if(api.isDirty()&&!await confirmBox('Есть черновики','Рецепт включает только применённые правки.','Продолжить'))return
  const file=await wait('Готовлю рецепт…',()=>rpc('recipeSave',{ids:packs.map(p=>p.id),changes:edits,meta:api.metadata(draft),icon:draft.icon}))
  if(file)toast('Рецепт сохранён · '+file)
 }
 async function recipeRead(){
  const r=await wait('Читаю рецепт…',()=>rpc('recipeRead'))
  if(!r)return
  const {packs,edits,draft}=state()
  const form=r.sources.map(({name,hash},i)=>{
   const match=packs.find(p=>r.signatures[p.id]===hash)
   const opts=Object.fromEntries((i?packs:[packs[0]]).map(p=>[p.id,p.name+(r.signatures[p.id]===hash?' · совпадает':' · другая версия')]))
   return '<label>'+esc(name)+(i?'':' · основа')+'<select data-recipe>'+options(opts,i?match?.id:packs[0].id)+'</select></label>'
  }).join('')
  if(!await modal('Применить рецепт?','<p>Файлов в рецепте · '+r.count+'. Сопоставьте источники. Список замен будет заменён целиком, действие можно отменить.</p><div class="recipeMap">'+form+'</div>','Применить'))return
  const ids=[...document.querySelectorAll('[data-recipe]')].map(el=>el.value)
  if(ids.some((id,i)=>r.signatures[id]!==r.sources[i].hash)&&!await confirmBox('Версии отличаются','Содержимое некоторых паков отличается от рецепта. После применения проверьте результат.','Продолжить'))return
  const {changes,meta,icon:cover}=await wait('Применяю рецепт…',()=>rpc('recipeApply',{ids}))
  await api.loadGenerated(Object.entries(changes))
  const next={name:draft.name,icon:cover}
  if(meta){const {pack}=JSON.parse(meta);next.description=pack.description;const fmt=Number(pack.pack_format??(Array.isArray(pack.min_format)?pack.min_format[0]:pack.min_format));if(Number.isInteger(fmt)&&fmt>0&&fmt!==packs[0].format){next.format=fmt;next.target='manual'}}
  for(const k of Object.keys(edits))if(!Object.hasOwn(changes,k))changes[k]=''
  commit(changes,Object.keys(changes),'Применение рецепта',r.count+' файлов',{drafts:[draft,next]})
  open('check')
 }
 return {
  recipeSave,recipeRead,reset(){cache=null},
  async preflight(){
   const rows=await wait('Проверяю сборку…',audit)
   if(!rows)return false
   if(rows.length&&!await modal('Есть замечания · '+rows.length,'<p>Первые результаты проверки</p><div class="preflight">'+rows.slice(0,4).map(r=>'<div>'+msg(r)+'</div>').join('')+'</div>','Продолжить экспорт','К проверке')){open('check');return false}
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
