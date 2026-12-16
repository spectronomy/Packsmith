export function createCatalog({rpc,esc,icon,options,channel}){
 const win=document.createElement('dialog')
 win.id='online'
 win.setAttribute('aria-label','Загрузить ресурс-пак')
 document.body.append(win)
 const q=s=>win.querySelector(s)
 const size=n=>n<1048576?Math.ceil(n/1024)+' КБ':(n/1048576).toFixed(1)+' МБ'
 const count=new Intl.NumberFormat('ru',{notation:'compact',maximumFractionDigits:1})
 const thumbCache=new Map()
 const prefs={query:'',sort:'relevance',tag:'',offset:0}
 let state='mod',generation=0,files=[],result=null,installing=false,chosenRow,localGames
 let gamesRequest=null
 const action=(a,ic,t,cls='')=>'<button data-online="'+a+'" class="'+cls+'" title="'+esc(t)+'">'+icon(ic,16)+'<span>'+esc(t)+'</span></button>'
 const message=t=>'<div class="emptyNote">'+esc(t)+'</div>'
 const waiting=t=>'<div class="emptyNote working">'+esc(t)+'</div>'
 const body=html=>q('.marketBody').innerHTML=html
 const foot=html=>q('.marketFoot').innerHTML=html
 const select=(id,label,o,v)=>'<select id="'+id+'" aria-label="'+label+'">'+options(o,v)+'</select>'
 const retry=err=>{body(message(err.message||'Нет подключения к сервису.'));foot(action('retry','RotateCcw','Повторить','soft'))}
 function setTab(t){
  state=t;generation++
  for(const el of win.querySelectorAll('nav button'))el.classList.toggle('on',el.dataset.online===t)
  q('.marketFind').hidden=t!=='mod'
 }
 async function saved(){
  setTab('saved');let gen=generation
  body(waiting('Читаю загрузки…'));foot(action('folder','FolderOpen','Папка загрузок'))
  try{
   const names=await rpc('saved')
   if(!win.open||generation!==gen)return
   body(names.map((n,i)=>'<div class="savedrow">'+icon('FileArchive',19)+'<div class="ellipsis space" title="'+esc(n)+'">'+esc(n)+'</div><button class="soft" data-saved="'+i+'">Добавить</button></div>').join('')||message('Здесь будут ZIP, скачанные через Packsmith.'))
   for(const b of win.querySelectorAll('[data-saved]'))b.onclick=()=>done(names[b.dataset.saved])
  }catch(e){retry(e)}
 }
 function curse(){
  setTab('curse')
  body('<div class="cfIntro">'+icon('curseforge',30)+'<h3>Ресурс-паки CurseForge</h3><p>Официальная страница откроется в отдельном окне Packsmith. Выберите пак, откройте нужную версию и нажмите Download.</p><p>После проверки ZIP появится в загрузках и откроется в редакторе.</p>'+action('browse','ArrowRight','Открыть CurseForge','primary')+'</div>')
  foot('<span>Поддерживаются ZIP для Java до 512 МБ</span>')
 }
 async function icons(rows,gen){
  let index=0
  await Promise.all(Array.from({length:4},async()=>{
   while(index<rows.length&&gen===generation&&win.open){
    let idx=index++,url=rows[idx].image
    if(!url)continue
    try{
     if(!thumbCache.has(url)){
      if(thumbCache.size>100)thumbCache.delete(thumbCache.keys().next().value)
      thumbCache.set(url,await rpc('remoteIcon',{url}))
     }
     let img=thumbCache.get(url),slot=q('[data-project="'+idx+'"] .cover')
     if(img&&gen===generation&&slot)slot.innerHTML='<img alt="" src="'+img+'">'
    }catch{}
   }
  }))
 }
 let typing,lastSearch=0
 async function search(refresh=true){
  clearTimeout(typing);setTab('mod')
  const gen=generation,mine=++lastSearch
  if(refresh)prefs.offset=0
  prefs.query=q('#term').value.trim();prefs.game=q('#gameFilter').value;prefs.sort=q('#sorting').value;prefs.tag=q('#tags').value
  body(waiting('Поиск на Modrinth…'));foot('')
  try{
   const {rows,total}=await rpc('onlineSearch',prefs)
   if(gen!==generation||mine!==lastSearch||!win.open)return
   body(rows.map((p,i)=>'<button data-project="'+i+'" class="marketRow"><div class="cover">'+icon('Package',24)+'</div><div class="space ellipsis"><div class="title ellipsis">'+esc(p.title)+'<span>'+esc(p.author)+'</span></div><div class="synopsis">'+esc(p.desc)+'</div></div><small>'+icon('Download',13)+' '+count.format(p.downloads)+'</small>'+icon('ChevronRight',16)+'</button>').join('')||message('Ничего не найдено. Измените запрос или версию Java.'))
   q('.marketBody').scrollTop=0
   win.querySelectorAll('[data-project]').forEach(b=>b.onclick=()=>releases(rows[+b.dataset.project]))
   foot('<span>'+(total?(prefs.offset+1)+'–'+(prefs.offset+rows.length)+' из '+total.toLocaleString('ru'):'Нет результатов')+'</span><span class="space"></span>'+action('prev','ChevronLeft','Назад')+action('next','ChevronRight','Далее'))
   q('[data-online=prev]').disabled=!prefs.offset;q('[data-online=next]').disabled=prefs.offset+rows.length>=total
   icons(rows,gen)
  }catch(e){if(gen===generation&&mine===lastSearch)retry(e)}
 }
 async function releases(p){
  chosenRow=p;let gen=++generation
  state='files';q('.marketFind').hidden=true
  body(waiting('Ищу версии с ZIP…'));foot(action('back','ChevronLeft','К результатам'))
  try{
   files=await rpc('onlineFiles',{project:p.id,game:prefs.game})
   if(gen!==generation||!win.open)return
   let img=thumbCache.get(p.image)
   body('<div class="projectHead"><div class="cover">'+(img?'<img alt="" src="'+img+'">':icon('Package',24))+'</div><div class="space"><h3>'+esc(p.title)+'</h3><small>'+esc(p.author)+' · '+esc(p.license)+'</small></div></div><p>'+esc(p.desc)+'</p><div class="fileHead">Версии для '+esc(prefs.game?'Java '+prefs.game:'всех версий Java')+'</div>'+
    (files.map((f,i)=>'<div class="savedrow">'+icon('FileArchive',18)+'<div class="space ellipsis"><div class="ellipsis" title="'+esc(f.name)+'">'+esc(f.name)+'</div><small class="ellipsis" title="'+esc(f.games.join(', '))+'">'+esc(({alpha:'Альфа',beta:'Бета',release:'Релиз'})[f.type]||f.type)+' · '+new Date(f.date).toLocaleDateString('ru')+' · '+size(f.size)+' · '+esc(f.games.join(', '))+'</small></div><button class="'+(i===0?'primary':'soft')+'" data-get="'+i+'" '+(f.size>536870912?'disabled':'')+'>'+icon('Download',15)+' Скачать</button></div>').join('')||message('Нет подходящих ZIP. Выберите другую версию игры.')))
   q('.marketBody').scrollTop=0
   win.querySelectorAll('[data-get]').forEach(b=>b.onclick=()=>download(files[b.dataset.get]))
   foot(action('back','ChevronLeft','К результатам')+'<span class="space"></span>ZIP до 512 МБ · Проверка SHA-512')
  }catch(e){if(gen===generation){body(message(e.message));foot(action('back','ChevronLeft','Назад')+action('retry','RotateCcw','Повторить'))}}
 }
 function done(name){if(!name)return;result=name;win.close()}
 channel.addEventListener('message',({data})=>{
  if(data.transfer&&q('progress')){
   q('progress').value=data.done/Math.max(data.total,1)
   q('.bytes').textContent=size(data.done)+' из '+size(data.total)
  }
 })
 async function download(f){
  installing=true
  win.classList.add('loading')
  body('<div class="cfIntro">'+icon('Download',28)+'<h3>'+esc(f.name)+'</h3><progress max="1" value="0"></progress><p class="bytes">Начинаю загрузку…</p></div>')
  foot(action('stop','X','Отменить','soft'))
  try{const name=await rpc('download',{sha:f.sha});done(name)}
  catch(e){body(message(e.message));foot(action('retry','ChevronLeft','К версиям'))}
  finally{installing=false;win.classList.remove('loading')}
 }
 win.addEventListener('cancel',e=>{if(installing){e.preventDefault();rpc('cancelDownload')}})
 win.addEventListener('click',async e=>{
  const a=e.target.closest('[data-online]')?.dataset.online
  if(!a||installing&&a!=='stop')return
  if(a==='stop'){rpc('cancelDownload');return}
  if(a==='close'){win.close();return}
  if(a==='saved')return saved()
  if(a==='curse')return curse()
  if(a==='folder')return rpc('showDownloads')
  if(a==='browse'){
   try{done(await rpc('curseforge'))}catch(err){body(message(err.message));foot(action('curse','RotateCcw','Назад'))}
   return
  }
  if(a==='retry'&&state==='files')return releases(chosenRow)
  if(a==='retry'&&state==='saved')return saved()
  if(a==='next')prefs.offset+=15
  if(a==='prev')prefs.offset=Math.max(0,prefs.offset-15)
  return search(!['next','prev','back','retry'].includes(a))
 })
 return async function open(provider,info,game){
  if(win.open)return null
  result=null
  let versions=[...new Set([...(game?[game.name]:[]),...(localGames||[]),...info.versions])]
  const versionsOptions=vs=>({'':'Все версии',...Object.fromEntries(vs.map(v=>[v,'Java '+v]))})
  const initial=prefs.game??game?.name??''
  win.innerHTML='<div class="marketTop"><h2>Загрузить пак</h2><nav>'+action('mod','modrinth','Modrinth')+action('curse','curseforge','CurseForge')+action('saved','History','Загрузки')+'</nav><span class="space"></span>'+action('close','X','Закрыть','icon')+'</div><div class="marketFind"><label class="find">'+icon('Search')+'<input id="term" placeholder="Поиск на Modrinth" maxlength="160" value="'+esc(prefs.query)+'"></label>'+
   select('gameFilter','Версия игры',versionsOptions(versions),initial)+select('tags','Направление',{'':'Все стили','vanilla-like':'В стиле игры',realistic:'Реализм',gui:'Интерфейс',models:'Модели',entities:'Мобы',audio:'Звуки',environment:'Окружение',tweaks:'Детали','16x':'16×','32x':'32×','64x':'64×','128x':'128×'},prefs.tag)+select('sorting','Сортировка',{relevance:'По совпадению',downloads:'Популярные',updated:'Обновлённые',newest:'Новые'},prefs.sort)+action('find','Search','Найти','primary')+'</div><div class="marketBody"></div><div class="marketFoot"></div>'
  win.showModal()
  const input=q('#term')
  input.onkeydown=e=>{if(e.key==='Enter')search()}
  // search as you type, like modrinth.com: wait for a short pause so each keystroke is not a request
  input.oninput=()=>{clearTimeout(typing);typing=setTimeout(search,300)}
  for(const el of win.querySelectorAll('select'))el.onchange=()=>search()
  if(provider==='curse')curse();else if(provider==='saved')saved();else {search();input.focus()}
  if(!localGames&&provider==='mod')(gamesRequest??=rpc('onlineGames')).then(v=>{
   localGames=v
   if(!win.open||input!==q('#term'))return
   let sel=q('#gameFilter')
   for(const item of v)if(!versions.includes(item))sel.add(new Option('Java '+item,item))
  }).catch(()=>{gamesRequest=null})
  return new Promise(resolve=>win.onclose=()=>{generation++;win.innerHTML='';resolve(result)})
 }
}

