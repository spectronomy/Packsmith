import {tr,onLanguage} from './i18n.js'
let updates
onLanguage(()=>{updates=[
 ['0.7.2',tr("Мягче чёрная тема"),[
  ['Palette',tr("Чёрная тема стала мягче"),tr("Фон чуть светлее и ближе к серому, но темнее, чем в Тёмной теме.")]
 ]],
 ['0.7.1',tr("Простые превью тем"),[
  ['Palette',tr("Выбор темы"),tr("Миниатюры тем снова простые: боковая полоса, строка текста и цветная кнопка. Выбранная тема отмечена галочкой.")]
 ]],
 ['0.7.0',tr("Свои паки и перенос"),[
  ['Layers',tr("Перенос целого пака"),tr("Нажмите ПКМ на источник или перетащите его на основной пак. Выберите категории и проверьте замены перед переносом.")],
  ['FilePlus',tr("Пак с нуля"),tr("Задайте версию, папку, описание и иконку. Новый пак откроется отдельно, а настройки останутся в свойствах проекта.")],
  ['Brush',tr("Свои ресурсы"),tr("Создавайте текстуры, модели и папки или добавляйте PNG через «+» над списком паков.")],
  ['Copy',tr("Меню для текста"),tr("Копируйте и вставляйте текст по правому клику.")],
  ['Download',tr("Обновления"),tr("Список изменений теперь виден прямо в настройках.")]
 ]],
 ['0.6.2',tr("Меню для текста"),[
  ['ClipboardPaste',tr("Правка"),tr("Нажмите правой кнопкой в поле поиска, описании пака или редакторе JSON, чтобы скопировать, вырезать или вставить текст. Здесь же можно отменить правку и выделить всё.")]
 ]],
 ['0.6.1',tr("Английский язык"),[
  ['Globe',tr("Язык интерфейса"),tr("Язык можно изменить в настройках внешнего вида. Выбор сохраняется между запусками.")]
 ]],
 ['0.6.0',tr("Папки и проверка переноса"),[
  ['Folder',tr("Папки и фильтры"),tr("Просматривайте папки всех паков вместе. Комбинируйте выбор пака с фильтрами и снимайте их по одному.")],
  ['Columns2',tr("Было и станет"),tr("Сравнивайте модели до и после замены с одного ракурса. Проверьте файлы, общие зависимости и связанные модели до применения.")],
  ['CheckCircle2',tr("Выбор файлов"),tr("Отметьте файлы галочками или выберите весь список. Перенос можно отменить одним Ctrl+Z.")],
  ['History',tr("Продолжить работу"),tr("Автосохранение восстанавливает все открытые проекты, вкладки и черновики.")],
  ['Palette',tr("Чёрная тема"),tr("На месте «Призмарина» появилась почти чёрная тема. Миниатюры показывают цвета интерфейса. В настройках можно сразу открыть нужный раздел.")],
 ]],
 ['0.5.4',tr("Надёжное обновление"),[
  ['Download',tr("Обновление без ошибки прав"),tr("Если рядом остался занятый файл прошлой версии, обновление больше не останавливается с сообщением «Нет прав на запись», а старые копии удаляются после перезапуска.")],
 ]],
 ['0.5.3',tr("Чёткие пиксельные иконки"),[
  ['Image',tr("Ровные пиксели"),tr("Пиксель иконки теперь равен пикселю шрифта Minecraft и ложится на целые пиксели экрана, поэтому иконки не рвутся при масштабе Windows 125% и других.")],
 ]],
 ['0.5.2',tr("Редактор кода"),[
  ['FileJson',tr("Шрифт Minecraft в коде"),tr("Код в редакторе JSON набран шрифтом Minecraft. В настройках можно вернуть моноширинный.")],
  ['ZoomIn',tr("Масштаб кода"),tr("Ctrl + колесо или Ctrl +/− в редакторе меняют размер текста, Ctrl+0 возвращает обычный. Масштаб сохраняется и есть в настройках.")],
 ]],
 ['0.5.1',tr("Каталог"),[
  ['Boxes',tr("Подкатегории списком"),tr("Подкатегории предметов и блоков выбираются в выпадающем списке на всю ширину панели, он помещается при любой ширине.")],
  ['Package',tr("Только ресурсы пака"),tr("Клик по паку-источнику оставляет в каталоге только его файлы. «Показать всё» возвращает весь список.")],
 ]],
 ['0.5.0',tr("Рабочие среды"),[
  ['Columns2',tr("Вкладки и сравнение"),tr("Открывайте ресурсы во вкладках с отдельными ракурсами и фильтрами. Закрепите второй вид рядом, чтобы сравнить модели.")],
  ['FileJson',tr("Правка JSON и PNG"),tr("Редактируйте код рядом с 3D-моделью или рисуйте в отдельной вкладке. Ctrl+Enter применяет правки к основному паку.")],
  ['Network',tr("Связи файлов"),tr("Нажмите правой кнопкой на грань и выберите «Откуда это взялось?». Здесь можно проследить ссылки или выделить текстуру для одной модели.")],
  ['Layers',tr("Сборка и проверка"),tr("Меняйте приоритет источников, переносите замены на новую основу и проверяйте сборку перед экспортом.")],
  ['Save',tr("Рецепты и команды"),tr("Сохраняйте рецепты для повторной сборки. Ctrl+Shift+P открывает поиск команд.")],
  ['Palette',tr("Оформление"),tr("Обновлены все семь тем. По умолчанию включён режим «Пиксельный везде». Сменить шрифт можно в настройках.")]
 ]],
 ['0.4.5',tr("Плавный просмотр"),[['RotateCcw',tr("Вращение модели"),tr("Вращение учитывает частоту монитора. Неподвижные модели больше не требуют постоянной перерисовки.")]]],
 ['0.4.4',tr("Управление источниками"),[['Package',tr("Удаление из сравнения"),tr("Чтобы убрать пак из сравнения, нажмите на него правой кнопкой мыши и выберите «Убрать пак из сравнения».")]]],
 ['0.4.3',tr("Умная замена"),[['Box',tr("Перенос геометрии"),tr("При переносе текстуры Packsmith учитывает отличия геометрии и развёртки модели.")]]],
 ['0.4.2',tr("Версии Java"),[['CloudDownload',tr("Загрузка клиента"),tr("Клиенты Minecraft можно скачивать из списка версий.")]]],
 ['0.4.1',tr("Темы"),[['Palette',tr("Выбор оформления"),tr("В настройках появились обновлённые образцы тем.")]]]
]})
// Release notes may contain bilingual Markdown from GitHub. Render text only.
export function releaseLines(notes,lang){
 const lines=(notes||'').split(/\r?\n/)
 let section=''
 const result=[]
 for(const raw of lines){
  if(/^#/.test(raw)){
   section=/что нового|изменения|русский/i.test(raw)?'ru':/what.s new|english/i.test(raw)?'en':/^#+\s*(windows|downloads|скачать)/i.test(raw)?'skip':''
   continue
  }
  if(section&&section!==lang)continue
  const line=raw.replace(/^[-*\s]+/,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*|\x60/g,'').trim()
  if(line)result.push(line)
 }
 return result
}
export function latestNotes(esc,icon,version,notes,lang){
 const items=updates.find(row=>row[0]===version)?.[2]
 const rows=items||releaseLines(notes,lang).map(line=>['Check',line,''])
 if(!rows.length)return ''
 return '<ul class="releaseNotes">'+rows.map(([ic,label,desc])=>'<li>'+icon(ic,17)+'<div><strong>'+esc(label)+'</strong>'+(desc?'<p>'+esc(desc)+'</p>':'')+'</div></li>').join('')+'</ul>'
}
export function changelog(esc,info,icon){
 return '<div class="changes">'+updates.map(([version,title,items])=>{
  const installed=info.app===version
  const badge=installed?'<span class="installed">'+icon('CheckCircle2',15)+(tr("Установлена")+'</span>'):''
  const notes=items.map(([symbol,name,description])=>'<li>'+icon(symbol,16)+'<div><strong>'+esc(name)+'</strong><p>'+esc(description)+'</p></div></li>').join('')
  return '<details'+(installed?' class="currentRelease"':'')+'><summary><span class="releaseVersion">'+esc(version)+'</span><span class="releaseName">'+esc(title)+'</span>'+badge+icon('ChevronRight',16)+'</summary><ul>'+notes+'</ul></details>'
 }).join('')+'</div>'
}
export function welcome({esc,btn,icon,info,p}){
 const recent=(info.recent||[]).map((path,i)=>'<button data-a="recent" data-n="'+i+'">'+icon('FolderOpen',18)+'<span class="space ellipsis">'+esc(path.split('\\').pop().replace(/\.packsmith$/i,''))+'<small class="ellipsis">'+esc(path)+'</small></span>'+icon('ChevronRight',14)+'</button>').join('')
 const resume=p||info.last?'<button data-a="'+(p?'build':'resume')+'" class="continue">'+icon('History',19)+'<span class="space ellipsis">'+(p?tr("Вернуться в проект"):tr("Продолжить работу"))+'<small class="ellipsis">'+esc(p?.name||info.lastName||tr("Последнее автосохранение"))+'</small></span>'+icon('ArrowRight')+'</button>':''
 return ('<div class="welcome"><div><h2>'+tr("Проекты")+'</h2>')+resume+'<div class="recents">'+recent+'</div><div class="welcomeLinks">'+btn('load','FolderOpen',tr("Открыть проект"),'','soft')+btn('template','FilePlus',tr("Создать ресурс-пак"))+'</div></div>'+
 '<div class="releaseLink"><div class="flex">'+icon('BookOpen')+'<b>Packsmith <span class="releaseVersion">'+esc(info.app)+'</span></b></div><h2>'+updates[0][1]+('</h2><p>'+tr("Создайте свой пак или перенесите в него целый источник.")+'</p>')+btn('changes','History',tr("Журнал изменений"))+'</div></div>'
}
