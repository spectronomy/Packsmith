import {tr} from './i18n.js'
// A single keyboard-friendly popover shared by all dropdowns, including dialogs.
export function setupPickers(){
 const nav='<svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg>'
 let active=null
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function label(s){
  const b=s.nextElementSibling
  if(!b?.classList.contains('picker'))return
  const txt=s.selectedOptions[0]?.textContent||tr("Выберите…")
  b.firstElementChild.textContent=txt;b.disabled=s.disabled
  b.title=(s.title||s.getAttribute('aria-label')||tr("Выбор"))+' · '+txt
  b.setAttribute('aria-label',b.title)
 }
 function bind(s){
  if(s.classList.contains('bound'))return
  const b=document.createElement('button')
  b.type='button';b.className='picker p-'+s.id
  b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false')
  b.innerHTML='<span class="ellipsis"></span>'+nav
  s.classList.add('bound');s.after(b);label(s)
  s.addEventListener('change',()=>label(s))
  b.onclick=e=>{e.preventDefault();e.stopPropagation();if(active?.b===b)close();else open(s,b)}
  b.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();open(s,b)}}
 }
 function close(focus=false){
  if(!active)return
  const {b,panel}=active;active=null
  panel.remove();b.setAttribute('aria-expanded','false')
  if(focus&&b.isConnected)b.focus({preventScroll:true})
 }
 function open(s,b){
  close()
  const panel=document.createElement('div')
  panel.className='choices';panel.popover='manual';panel.setAttribute('role','listbox')
  const rows=Array.from(s.options),searchable=rows.length>=9
  panel.innerHTML=(searchable?('<input type="search" placeholder="'+tr("Найти…")+'" autocomplete="off" aria-label="'+tr("Поиск по списку")+'">'):'')+'<div class="choiceList">'+rows.map((o,i)=>'<button role="option" tabindex="-1" aria-selected="'+o.selected+'" data-choice="'+i+'" '+(o.disabled?'disabled':'')+'><span>'+esc(o.textContent)+'</span><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 3 3 7-7"/></svg></button>').join('')+('<div class="nothing" hidden>'+tr("Нет совпадений")+'</div></div>')
  b.setAttribute('aria-expanded','true')
  ;(s.closest('dialog')||document.body).append(panel)
  panel.showPopover();active={b,panel}
  const r=b.getBoundingClientRect(),above=r.top>innerHeight-r.bottom&&innerHeight-r.bottom<320
  const height=Math.min(355,Math.max(100,above?r.top-14:innerHeight-r.bottom-14))
  panel.style.maxHeight=height+'px';panel.style.minWidth=Math.min(innerWidth-16,Math.max(186,r.width))+'px'
  panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-9,r.left))+'px'
  if(above)panel.style.bottom=(innerHeight-r.top+6)+'px';else panel.style.top=(r.bottom+6)+'px'
  const input=panel.querySelector('input'),buttons=[...panel.querySelectorAll('button')]
  let focus
  function move(btn,scroll=true){
   focus?.classList.remove('hot');focus=btn;focus?.classList.add('hot')
   if(scroll)focus?.scrollIntoView({block:'nearest'})
  }
  function choose(el){
   if(!el||el.disabled)return
   const i=+el.dataset.choice;close(true)
   if(i!==s.selectedIndex){s.selectedIndex=i;label(s);s.dispatchEvent(new Event('change',{bubbles:true}))}
  }
  const visible=()=>buttons.filter(el=>!el.hidden&&!el.disabled)
  panel.tabIndex=-1
  if(input)input.oninput=()=>{
   for(const button of buttons)button.hidden=!button.textContent.toLowerCase().includes(input.value.toLowerCase().trim())
   const list=visible();panel.querySelector('.nothing').hidden=!!list.length;move(list[0])
  }
  panel.onpointermove=e=>{let t=e.target.closest('button');if(t)move(t,false)}
  panel.onclick=e=>{e.stopPropagation();choose(e.target.closest('button'))}
  panel.onkeydown=e=>{
   e.stopPropagation()
   const list=visible(),i=list.indexOf(focus)
   if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();close(true)}
   if(e.key==='Enter'||!input&&e.key===' '){e.preventDefault();choose(focus)}
   if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();move(list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length])}
   if(!input&&e.key.length===1&&e.key!==' ')move(list.find(el=>el.textContent.toLowerCase().startsWith(e.key.toLowerCase()))||focus)
  }
  ;(input||panel).focus({preventScroll:true})
  move(buttons[s.selectedIndex])
 }
 document.addEventListener('pointerdown',e=>{if(active&&!active.panel.contains(e.target)&&!active.b.contains(e.target))close()},true)
 document.addEventListener('scroll',e=>{if(active&&!active.panel.contains(e.target))close()},true)
 document.addEventListener('close',()=>close(),true)
 window.addEventListener('resize',()=>close())
 const sync=()=>{
  if(active&&!active.b.isConnected)close()
  for(let s of document.querySelectorAll('select:not(.bound)'))bind(s)
 }
 new MutationObserver(list=>{
  sync()
  for(const entry of list){
   let s=entry.target.closest?.('select')
   if(s)label(s)
  }
 }).observe(document.body,{subtree:true,childList:true})
 sync()
 return label
}
