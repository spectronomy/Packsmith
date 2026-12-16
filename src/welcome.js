const updates=[
 ['0.5.4','Надёжное обновление',[
  ['Download','Обновление без ошибки прав','Если рядом остался занятый файл прошлой версии, обновление больше не останавливается с сообщением «Нет прав на запись», а старые копии удаляются после перезапуска.'],
 ]],
 ['0.5.3','Чёткие пиксельные иконки',[
  ['Image','Ровные пиксели','Пиксель иконки теперь равен пикселю шрифта Minecraft и ложится на целые пиксели экрана, поэтому иконки не рвутся при масштабе Windows 125% и других.'],
 ]],
 ['0.5.2','Редактор кода',[
  ['FileJson','Шрифт Minecraft в коде','Код в редакторе JSON набран шрифтом Minecraft. В настройках можно вернуть моноширинный.'],
  ['ZoomIn','Масштаб кода','Ctrl + колесо или Ctrl +/− в редакторе меняют размер текста, Ctrl+0 возвращает обычный. Масштаб сохраняется и есть в настройках.'],
 ]],
 ['0.5.1','Каталог',[
  ['Boxes','Подкатегории списком','Подкатегории предметов и блоков выбираются в выпадающем списке на всю ширину панели, он помещается при любой ширине.'],
  ['Package','Только ресурсы пака','Клик по паку-источнику оставляет в каталоге только его файлы. «Показать всё» возвращает весь список.'],
 ]],
 ['0.5.0','Рабочие среды',[
  ['Columns2','Вкладки и сравнение','Открывайте ресурсы во вкладках с отдельными ракурсами и фильтрами. Закрепите второй вид рядом, чтобы сравнить модели.'],
  ['FileJson','Правка JSON и PNG','Редактируйте код рядом с 3D-моделью или рисуйте в отдельной вкладке. Ctrl+Enter применяет правки к основному паку.'],
  ['Network','Связи файлов','Нажмите правой кнопкой на грань и выберите «Откуда это взялось?». Здесь можно проследить ссылки или выделить текстуру для одной модели.'],
  ['Layers','Сборка и проверка','Меняйте приоритет источников, переносите замены на новую основу и проверяйте сборку перед экспортом.'],
  ['Save','Рецепты и команды','Сохраняйте рецепты для повторной сборки. Ctrl+Shift+P открывает поиск команд.'],
  ['Palette','Оформление','Обновлены все семь тем. По умолчанию включён режим «Пиксельный везде». Сменить шрифт можно в настройках.']
 ]],
 ['0.4.5','Плавный просмотр',[['RotateCcw','Вращение модели','Вращение учитывает частоту монитора. Неподвижные модели больше не требуют постоянной перерисовки.']]],
 ['0.4.4','Управление источниками',[['Package','Удаление из сравнения','Чтобы убрать пак из сравнения, нажмите на него правой кнопкой мыши и выберите «Убрать пак из сравнения».']]],
 ['0.4.3','Умная замена',[['Box','Перенос геометрии','При переносе текстуры Packsmith учитывает отличия геометрии и развёртки модели.']]],
 ['0.4.2','Версии Java',[['CloudDownload','Загрузка клиента','Клиенты Minecraft можно скачивать из списка версий.']]],
 ['0.4.1','Темы',[['Palette','Выбор оформления','В настройках появились обновлённые образцы тем.']]]
]
export function changelog(esc,info,icon){
 return '<div class="changes">'+updates.map(([version,title,items])=>{
  const installed=info.app===version
  const badge=installed?'<span class="installed">'+icon('CheckCircle2',15)+'Установлена</span>':''
  const notes=items.map(([symbol,name,description])=>'<li>'+icon(symbol,16)+'<div><strong>'+esc(name)+'</strong><p>'+esc(description)+'</p></div></li>').join('')
  return '<details'+(installed?' class="currentRelease"':'')+'><summary><span class="releaseVersion">'+esc(version)+'</span><span class="releaseName">'+esc(title)+'</span>'+badge+icon('ChevronRight',16)+'</summary><ul>'+notes+'</ul></details>'
 }).join('')+'</div>'
}
export function welcome({esc,btn,icon,info,p}){
 const recent=(info.recent||[]).map((path,i)=>'<button data-a="recent" data-n="'+i+'">'+icon('FolderOpen',18)+'<span class="space ellipsis">'+esc(path.split('\\').pop().replace(/\.packsmith$/i,''))+'<small class="ellipsis">'+esc(path)+'</small></span>'+icon('ChevronRight',14)+'</button>').join('')
 const resume=p||info.last?'<button data-a="'+(p?'build':'resume')+'" class="continue">'+icon('History',19)+'<span class="space ellipsis">'+(p?'Вернуться в проект':'Продолжить работу')+'<small class="ellipsis">'+esc(p?.name||info.lastName||'Последнее автосохранение')+'</small></span>'+icon('ArrowRight')+'</button>':''
 return '<div class="welcome"><div><h2>Проекты</h2>'+resume+'<div class="recents">'+recent+'</div><div class="welcomeLinks">'+btn('load','FolderOpen','Открыть проект','','soft')+btn('template','FilePlus','Новый из шаблона')+'</div></div>'+
 '<div class="releaseLink"><div class="flex">'+icon('BookOpen')+'<b>Packsmith <span class="releaseVersion">'+esc(info.app)+'</span></b></div><h2>'+updates[0][1]+'</h2><p>Сборка, редактор и проверка в одном проекте. Откройте палитру команд через Ctrl+Shift+P.</p>'+btn('changes','History','Журнал изменений')+'</div></div>'
}
