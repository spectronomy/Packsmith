import english from './english.json' with {type:'json'}

// Only interface literals go through this dictionary. Resource text is always displayed as supplied.
export let locale='en'
const listeners=new Set()
export function tr(key){
 return locale==='en'&&Object.hasOwn(english,key)?english[key]:key
}
export function onLanguage(fn){
 listeners.add(fn)
 fn()
}
export function setLanguage(next){
 if(next!=='ru'&&next!=='en'||next===locale)return
 locale=next
 for(const refresh of listeners)refresh()
}

// Capture the original shell once, before any project, editor, or user content is mounted.
export function bindShell(root){
 const entries=[]
 for(const el of root.querySelectorAll('*')){
  for(const node of el.childNodes){
   if(node.nodeType!==3)continue
   const raw=node.data,key=raw.trim()
   if(Object.hasOwn(english,key))entries.push(()=>{node.data=raw.replace(key,tr(key))})
  }
  for(const attr of ['title','placeholder','aria-label']){
   const key=el.getAttribute(attr)
   if(key&&Object.hasOwn(english,key))entries.push(()=>el.setAttribute(attr,tr(key)))
  }
 }
 onLanguage(()=>{
  document.documentElement.lang=locale
  for(const update of entries)update()
 })
}
