import {tr} from './i18n.js'

export function packSection(path){
 const k=path.toLowerCase().replace(/\.mcmeta$/,'')
 if(/\/(sounds\/|sounds\.json$)/.test(k))return 'sound'
 if(k.includes('/lang/'))return 'lang'
 if(/\/(gui|font)\/|\/textures\/misc\//.test(k))return 'gui'
 if(/\/(blockstates|blocks?|block_entity)\//.test(k))return 'blocks'
 if(/(?:^|[/_.-])(sword|bow|crossbow|arrow|trident|mace|spear|shield|dagger|weapon|weapons|saber|katana|gun|rifle|pistol|axe)(?:[/_.-]|$)/.test(k))return 'weapon'
 if(/\/(armor|armour|equipment)\/|(?:^|[/_])(helmet|chestplate|leggings|boots|armor)(?:[/_.]|$)/.test(k))return 'armor'
 if(/\/items?\//.test(k))return 'items'
 if(k.includes('/entity/'))return 'entity'
 return 'other'
}
function equal(a,b,k){
 if(!a||!b)return a===b
 if(a.id===b.id)return true
 const i=a.index.get(k),j=b.index.get(k)
 return a.crc[i]!=null&&a.crc[i]===b.crc[j]&&a.sizes[i]===b.sizes[j]
}

// Group animations with their texture. A static replacement must not inherit stale frame data.
export function comparePack(source,base,get,edits){
 const groups=[]
 for(const k of source.keys){
  if(!k.startsWith('assets/')||k.endsWith('.png.mcmeta')&&source.index.has(k.slice(0,-7)))continue
  const files=[k],meta=k+'.mcmeta'
  if(k.endsWith('.png')&&(source.index.has(meta)||get(base,meta,false)||Object.hasOwn(edits,meta)))files.push(meta)
  const before=get(base,k,false)
  const diff=files.filter(path=>!equal(get(base,path,false),source.index.has(path)?source:null,path))
  groups.push({k,before,section:packSection(k),diff,kind:!diff.length?'same':before?'replace':'add',
   edited:files.some(path=>Object.hasOwn(edits,path)),count:files.length-(files.length>1&&!source.index.has(meta)?1:0)})
 }
 return groups
}
export function mergePlan(groups,source,{mode='both',keep=true,sections,excluded=new Set()}={}){
 const changes={},rows=[]
 let add=0,replace=0,same=0,protectedCount=0,selected=0
 for(const g of groups){
  if(sections&&!sections.has(g.section))continue
  if(g.kind==='same'){same+=g.count;continue}
  if(mode!=='both'&&mode!==g.kind)continue
  if(keep&&g.edited){protectedCount+=g.count;continue}
  rows.push(g)
  if(excluded.has(g.k))continue
  ++selected
  for(const path of g.diff)changes[path]=source.index.has(path)?source.id:null
  if(g.kind==='add')add+=g.count
  else replace+=g.count
 }
 return {changes,rows,add,replace,same,protectedCount,selected}
}

export async function mergeDialog({source,base,baseName,get,edits,dlg,modal,esc,icon,options,mode,keep}){
 const groups=comparePack(source,base,get,edits)
 const labels={weapon:tr("Оружие"),armor:tr("Броня"),items:tr("Предметы"),blocks:tr("Блоки"),gui:tr("Интерфейс"),entity:tr("Сущности"),sound:tr("Звуки"),lang:tr("Переводы"),other:tr("Прочее")}
 const counts=new Map()
 for(const g of groups)counts.set(g.section,(counts.get(g.section)||0)+g.count)
 const sections=new Set(counts.keys()),excluded=new Set()
 const checks=[...counts].map(([s,n])=>'<label><input type="checkbox" checked data-section="'+s+'">'+labels[s]+' <small>'+n+'</small></label>').join('')
 const body='<div class="mergeBody"><div class="mergeNames">'+icon('Package')+'<b class="ellipsis">'+esc(source.name)+'</b>'+icon('ArrowRight')+'<span class="ellipsis">'+esc(baseName)+'</span></div>'+
  '<select id="mergeMode" aria-label="'+tr("Режим переноса")+'">'+options({both:tr("Добавить и заменить"),add:tr("Только добавить новые"),replace:tr("Только заменить существующие")},mode)+'</select>'+
  '<label class="keep"><input type="checkbox" id="mergeKeep" '+(keep?'checked':'')+'>'+tr("Сохранить мои правки")+'</label>'+
  '<details class="mergeSections"><summary>'+tr("Категории")+' <span id="sectionCount"></span></summary><label><input type="checkbox" id="allSections" checked>'+tr("Все категории")+'</label><div>'+checks+'</div><p>'+tr("Категории определяются по пути и имени файла. Проверьте связанные модели при частичном переносе.")+'</p></details>'+
  '<div class="mergeStats"></div><div class="mergeControls"><label><input type="checkbox" id="mergeAll">'+tr("Выделить всё")+'</label><input id="mergeQuery" placeholder="'+tr("Поиск по файлам")+'"></div>'+
  '<div class="mergeList"></div><div class="mergeFoot">'+tr("Переносится содержимое assets. Название, описание и иконка основного пака сохранятся.")+'</div></div>'
 let plan
 const ok=await modal(tr("Перенести пак"),body,tr("Применить"),tr("Отмена"),()=>{
  const $=q=>dlg.querySelector(q),list=$('.mergeList'),all=$('#mergeAll'),button=$('[data-a=ok]')
  let shown=[],limit=60
  function update(){
   plan=mergePlan(groups,source,{mode:$('#mergeMode').value,keep:$('#mergeKeep').checked,sections,excluded})
   const terms=$('#mergeQuery').value.toLowerCase().trim()
   shown=terms?plan.rows.filter(r=>r.k.toLowerCase().includes(terms)):plan.rows
   const n=shown.reduce((sum,r)=>sum+Number(!excluded.has(r.k)),0)
   all.checked=!!n&&n===shown.length;all.indeterminate=!!n&&n<shown.length;all.disabled=!shown.length
   $('#allSections').checked=sections.size===counts.size;$('#allSections').indeterminate=sections.size>0&&sections.size<counts.size
   $('#sectionCount').textContent=sections.size+' / '+counts.size
   $('.mergeStats').innerHTML=[[tr("Добавится"),plan.add],[tr("Заменится"),plan.replace],[tr("Совпадают"),plan.same],[tr("Защищено"),plan.protectedCount]].map(([l,v])=>'<div><strong>'+v+'</strong>'+l+'</div>').join('')
   button.disabled=!plan.selected;button.textContent=tr("Перенести")+' · '+(plan.add+plan.replace)
  }
  function preview(pack,k){
   if(!pack)return '—'
   if(k.endsWith('.png'))return '<img loading="lazy" src="'+esc(pack.image(k))+'" alt="">'
   const doc=pack.data?.[k]??(pack.id.startsWith('paint:')&&k.endsWith('.json')?JSON.stringify(pack.json(k),null,2):null)
   return doc!=null?'<pre>'+esc(doc.slice(0,6000))+(doc.length>6000?'…':'')+'</pre>':esc(pack.name)+' · '+pack.sizes[pack.index.get(k)]+' B'
  }
  function draw(reset=true){
   if(reset){limit=60;list.scrollTop=0}
   update()
   list.innerHTML=shown.slice(0,limit).map((g,i)=>'<div class="mergeFile"><input type="checkbox" data-row="'+i+'" aria-label="'+esc(g.k)+'" '+(excluded.has(g.k)?'':'checked')+'><details><summary title="'+esc(g.k)+'"><span class="ellipsis">'+esc(g.k.slice(7))+'</span><small>'+(g.kind==='add'?tr("Добавить"):tr("Заменить"))+'</small></summary><div data-preview="'+i+'"></div></details></div>').join('')||
    '<p class="emptyNote">'+tr("Нет файлов для переноса")+'</p>'
   if(shown.length>limit)list.insertAdjacentHTML('beforeend','<button class="moreRows">'+tr("Показать ещё ·")+' '+(shown.length-limit)+'</button>')
  }
  list.addEventListener('toggle',e=>{
   const box=e.target.querySelector('[data-preview]')
   if(!box||!e.target.open||box.childNodes.length)return
   const g=shown[+box.dataset.preview]
   box.innerHTML='<div class="mergeCompare"><div>'+tr("Было") +preview(g.before,g.k)+'</div><div>'+tr("Станет")+preview(source,g.k)+'</div></div>'+
    g.diff.map(path=>'<code>'+esc(path)+(source.index.has(path)?'':' · '+tr("Удалить"))+'</code>').join('')
  },true)
  list.onclick=e=>{if(e.target.closest('.moreRows')){limit+=100;draw(false)}}
  list.onchange=e=>{const row=shown[+e.target.dataset.row];if(row){excluded[e.target.checked?'delete':'add'](row.k);update()}}
  all.onchange=()=>{for(const r of shown)excluded[all.checked?'delete':'add'](r.k);draw(false)}
  $('.mergeSections').onchange=e=>{
   for(const input of dlg.querySelectorAll('[data-section]')){
    if(e.target.id==='allSections')input.checked=e.target.checked
    sections[input.checked?'add':'delete'](input.dataset.section)
   }
   draw()
  }
  $('#mergeQuery').oninput=$('#mergeMode').onchange=$('#mergeKeep').onchange=()=>draw()
  draw()
 })
 return ok?plan.changes:null
}
