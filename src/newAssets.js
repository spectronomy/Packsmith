import {tr} from './i18n.js'
import {generated} from './models.js'

export function safeAssetPath(path){
 return path.length<512&&path.startsWith('assets/')&&path.split('/').length>=3&&path.split('/').every(part=>
  /^[a-z0-9_.-]+$/.test(part)&&!part.endsWith('.')&&part.length<=180&&!/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/.test(part))
}
export function modelContent(kind,texture){
 if(kind==='blank')return {textures:{},elements:[]}
 if(kind==='cube')return {parent:'minecraft:block/cube_all',textures:{all:texture}}
 return {parent:'minecraft:item/'+(kind==='hand'?'handheld':'generated'),textures:{layer0:texture}}
}
export async function newAsset({type,size,edits,folder,key,dlg,esc,icon,options,rpc,modal,base,get,folders}){
 const dir=type==='dir',json=type==='model',image=type==='importPNG'
 const ext=dir?'':json?'.json':'.png'
 let picked
 if(image){
  picked=await rpc('importImage')
  if(!picked)return
 }
 if(json)folder=folder.replace('/textures/','/models/')
 else if(!dir)folder=folder.replace('/models/','/textures/')
 const root=folder||('assets/minecraft/'+(dir?'textures/':json?'models/item/':'textures/item/'))
 const seed=image?picked.name.toLowerCase().replace(/[^a-z0-9_.-]+/g,'_'):''
 const title=dir?tr("Новая папка"):image?tr("Импорт PNG"):json?tr("Новая модель"):tr("Новая текстура")
 const tex=key?.match(/^assets\/([^/]+)\/textures\/(.+)\.png$/)
 const related=tex?tex[1]+':'+tex[2]:''
 const body='<div class="newAsset"><label>'+tr("Путь в паке")+'<input autocomplete="off" id="assetPath" value="'+esc(root+seed)+'" placeholder="assets/minecraft/textures/item/example"></label>'+
  (json?'<label>'+tr("Шаблон модели")+'<select id="modelKind">'+options({item:tr("Предмет"),hand:tr("В руке"),cube:tr("Куб"),blank:tr("Пустая модель")},related.includes(':block/')?'cube':'item')+'</select></label><label id="modelRef">'+tr("Текстура")+'<input id="modelTexture" value="'+esc(related)+'" placeholder="minecraft:item/example"></label>':
   dir?'':image?'<div class="assetSample"><img src="/paint/'+picked.id+'.png" alt="">'+picked.width+' × '+picked.height+'</div>':
   '<label>'+tr("Разрешение")+'<select id="texSize">'+options(Object.fromEntries([8,16,32,64,128,256,512,1024].map(n=>[n,n+' × '+n])),size)+'</select></label>')+
  '<p id="assetHint"></p></div>'
 let path,kind,ref
 const occupied=new Set([...base.keys,...Object.keys(edits)].filter(k=>get(base,k,false)))
 const dirs=new Set()
 function rememberParents(k){
  let i=k.lastIndexOf('/')
  while(i>0){
   const parent=k.slice(0,i)
   if(dirs.has(parent))break
   dirs.add(parent)
   i=k.lastIndexOf('/',i-1)
  }
 }
 for(const k of occupied)rememberParents(k)
 for(const d of folders)rememberParents(d)
 const ok=await modal(title,body,tr("Создать"),tr("Отмена"),()=>{
  const $=q=>dlg.querySelector(q),input=$('#assetPath'),hint=$('#assetHint')
  const sync=()=>{
   path=input.value.trim().replaceAll('\\','/')
   if(!dir&&!path.endsWith(ext))path+=ext
   kind=$('#modelKind')?.value
   let error=''
   if(!safeAssetPath(path)||path===root+ext||!dir&&path.endsWith('/'+ext))error=tr("Укажите путь внутри assets. Используйте a–z, цифры, точку, дефис и подчёркивание.")
   else if(dirs.has(path)||path.split('/').some((_,i,parts)=>occupied.has(parts.slice(0,i+1).join('/'))))error=tr("Такой путь уже существует")
   if(json){
    $('#modelRef').hidden=kind==='blank'
    ref=$('#modelTexture').value.trim()||path.replace(/^assets\/([^/]+)\/(?:models\/)?/,'$1:').replace(/\.json$/,'')
    if(kind!=='blank'&&!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(ref))error=tr("Укажите текстуру в формате minecraft:item/example")
   }
   hint.textContent=error||(path+(dir?'/':'')+(json&&kind!=='blank'?' → '+ref:''))
   hint.classList.toggle('warn',!!error)
   $('[data-a=ok]').disabled=!!error
  }
  $('.newAsset').oninput=$('.newAsset').onchange=sync
  input.focus();input.setSelectionRange(root.length,input.value.length);sync()
 })
 if(!ok)return
 if(dir)return {path:path+'/',title}
 let id=picked?.id
 if(json){
  const value=modelContent(kind,ref)
  id=await rpc('paint',{json:JSON.stringify(value,null,2)})
  generated.set(id,value)
 }else if(!image){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=+dlg.querySelector('#texSize').value
  id=await rpc('paint',{png:canvas.toDataURL().split(',')[1]})
 }
 return {path,title,id:'paint:'+id}
}
