import {tr,onLanguage} from './i18n.js'
// Pixel editor for one texture. Works on a plain canvas; the caller saves the PNG.
export let tools
onLanguage(()=>{tools={pencil:['Pencil',tr("Карандаш"),'B'],eraser:['Eraser',tr("Ластик"),'E'],fill:['PaintBucket',tr("Заливка"),'G'],pick:['Pipette',tr("Пипетка"),'I']}})

export function flood(data,w,h,x,y,rgba){
 const at=(x,y)=>(y*w+x)*4,start=at(x,y),target=data.slice(start,start+4)
 if(target.every((v,i)=>v===rgba[i]))return 0
 const same=i=>data[i]===target[0]&&data[i+1]===target[1]&&data[i+2]===target[2]&&data[i+3]===target[3]
 const stack=[[x,y]];let n=0
 while(stack.length){
  const [px,py]=stack.pop(),i=at(px,py)
  if(px<0||py<0||px>=w||py>=h||!same(i))continue
  data.set(rgba,i);n++
  stack.push([px+1,py],[px-1,py],[px,py+1],[px,py-1])
 }
 return n
}

export function mountPaint(root,img,{icon,esc,changed=()=>{}}){
 const w=img.width,h=img.height
 let zoom=Math.max(1,Math.min(32,Math.floor(Math.min(560/w,380/h)))),tool='pencil',color='#ffffff',alpha=255,dirty=false
 const hex=([r,g,b])=>'#'+[r,g,b].map(n=>n.toString(16).padStart(2,'0')).join('')
 root.innerHTML='<div class="paintBar">'+Object.entries(tools).map(([k,[ic,label,key]])=>'<button type="button" class="icon" data-tool="'+k+'" title="'+label+' • '+key+'" aria-label="'+label+'">'+icon(ic,16)+'</button>').join('')+
  ('<i></i><input type="color" id="paintColor" title="'+tr("Цвет")+'" value="#ffffff"><label class="paintAlpha" title="'+tr("Непрозрачность")+'"><input type="range" id="paintAlpha" min="0" max="255" value="255"><span>100%</span></label>')+
  ('<i></i><button type="button" class="icon" data-paint="undo" title="'+tr("Отменить • Ctrl+Z")+'" aria-label="'+tr("Отменить")+'">')+icon('Undo2',16)+('</button><button type="button" class="icon" data-paint="redo" title="'+tr("Повторить • Ctrl+Y")+'" aria-label="'+tr("Повторить")+'">')+icon('Redo2',16)+'</button>'+
  ('<button type="button" class="icon on" data-paint="grid" title="'+tr("Сетка")+'" aria-label="'+tr("Сетка")+'">')+icon('Grid3X3',16)+('</button><span class="space"></span><button type="button" class="icon" data-paint="out" title="'+tr("Уменьшить")+'" aria-label="'+tr("Уменьшить")+'">')+icon('ZoomOut',16)+('</button><span id="paintZoom"></span><button type="button" class="icon" data-paint="in" title="'+tr("Увеличить")+'" aria-label="'+tr("Увеличить")+'">')+icon('ZoomIn',16)+'</button></div>'+
  '<div class="paintStage"><div class="paintCanvas grid"><canvas></canvas></div></div><div class="paintFoot"><div class="paintSwatches"></div><small id="paintInfo">'+w+' × '+h+'</small></div>'
 const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),wrap=root.querySelector('.paintCanvas')
 canvas.width=w;canvas.height=h;ctx.drawImage(img,0,0)
 const undo=[],redo=[]
 const snap=()=>{undo.push(ctx.getImageData(0,0,w,h));if(undo.length>Math.min(60,Math.max(3,Math.floor(33554432/(w*h*4)))))undo.shift();redo.length=0}
 function layout(){
  wrap.style.width=w*zoom+'px';wrap.style.height=h*zoom+'px';wrap.style.setProperty('--z',zoom+'px')
  wrap.classList.toggle('fine',zoom<6);root.querySelector('#paintZoom').textContent=zoom*100+'%'
 }
 function setTool(t){tool=t;root.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));wrap.dataset.tool=t}
 function setColor(c,a=alpha){color=c;alpha=a;root.querySelector('#paintColor').value=c;root.querySelector('#paintAlpha').value=a;root.querySelector('.paintAlpha span').textContent=Math.round(a/2.55)+'%'}
 function swatches(){
  const d=ctx.getImageData(0,0,w,h).data,count=new Map()
  for(let i=0;i<d.length;i+=4)if(d[i+3]){const k=hex(d.subarray(i,i+3))+'|'+d[i+3];count.set(k,(count.get(k)||0)+1)}
  root.querySelector('.paintSwatches').innerHTML=[...count].sort((a,b)=>b[1]-a[1]).slice(0,18).map(([k])=>{const [c,a]=k.split('|');return '<button type="button" data-swatch="'+k+'" title="'+c+'" style="--c:'+c+';opacity:'+Math.max(.25,a/255)+'"></button>'}).join('')
 }
 const rgba=()=>[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16),alpha]
 function plot(x,y){
  if(x<0||y<0||x>=w||y>=h)return
  if(tool==='eraser')ctx.clearRect(x,y,1,1)
  else{const px=ctx.createImageData(1,1);px.data.set(rgba());ctx.putImageData(px,x,y)}
 }
 const cell=e=>{const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*w),Math.floor((e.clientY-r.top)/r.height*h)]}
 let last=null
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  const [x,y]=cell(e)
  if(tool==='pick'||e.altKey){const d=ctx.getImageData(x,y,1,1).data;if(d[3])setColor(hex(d),d[3]);if(tool==='pick')setTool('pencil');return}
  snap();dirty=true
  if(tool==='fill'){const img=ctx.getImageData(0,0,w,h);flood(img.data,w,h,x,y,rgba());ctx.putImageData(img,0,0);swatches();changed();return}
  canvas.setPointerCapture(e.pointerId);last=[x,y];plot(x,y)
 }
 canvas.onpointermove=e=>{
  const [x,y]=cell(e);root.querySelector('#paintInfo').textContent=w+' × '+h+(x>=0&&y>=0&&x<w&&y<h?'  ·  '+x+', '+y:'')
  if(!last)return
  let [x0,y0]=last;const dx=Math.abs(x-x0),dy=-Math.abs(y-y0),sx=x0<x?1:-1,sy=y0<y?1:-1;let err=dx+dy
  while(true){plot(x0,y0);if(x0===x&&y0===y)break;const e2=2*err;if(e2>=dy){err+=dy;x0+=sx}if(e2<=dx){err+=dx;y0+=sy}}
  last=[x,y]
 }
 canvas.onpointerup=canvas.onpointercancel=()=>{if(last){last=null;swatches();changed()}}
 function step(from,to){if(!from.length)return;to.push(ctx.getImageData(0,0,w,h));ctx.putImageData(from.pop(),0,0);dirty=true;swatches();changed()}
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.tool)setTool(b.dataset.tool)
  else if(b.dataset.swatch){const [c,a]=b.dataset.swatch.split('|');setColor(c,+a);if(tool==='eraser'||tool==='pick')setTool('pencil')}
  else switch(b.dataset.paint){
   case 'undo':step(undo,redo);break
   case 'redo':step(redo,undo);break
   case 'grid':b.classList.toggle('on',wrap.classList.toggle('grid'));break
   case 'in':zoom=Math.min(64,zoom*2);layout();break
   case 'out':zoom=Math.max(1,zoom>>1);layout();break
  }
 }
 root.querySelector('#paintColor').oninput=e=>setColor(e.target.value)
 root.querySelector('#paintAlpha').oninput=e=>setColor(color,+e.target.value)
 root.querySelector('.paintStage').onwheel=e=>{if(!e.ctrlKey&&!e.altKey)return;e.preventDefault();zoom=e.deltaY<0?Math.min(64,zoom*2):Math.max(1,zoom>>1);layout()}
 const keys=e=>{
  if(!root.isConnected||root.closest('[hidden]')||document.querySelector('dialog[open]'))return
  if(e.target.matches('input')&&e.target.type!=='range')return
  const k=e.code.replace('Key','').toLowerCase()
  if(e.ctrlKey&&(k==='z'||k==='y')){e.preventDefault();e.stopPropagation();(k==='z')!==e.shiftKey?step(undo,redo):step(redo,undo);return}
  const t=Object.keys(tools).find(t=>tools[t][2].toLowerCase()===k)
  if(t&&!e.ctrlKey){e.preventDefault();e.stopPropagation();setTool(t)}
 }
 document.addEventListener('keydown',keys,true)
 setTool('pencil');layout();swatches()
 const top=root.querySelector('[data-swatch]');if(top){const [c,a]=top.dataset.swatch.split('|');setColor(c,+a)}
 return {
  relabel(){
   for(const b of root.querySelectorAll('[data-tool]')){
    const [,label,key]=tools[b.dataset.tool]
    b.title=label+' • '+key
    b.setAttribute('aria-label',label)
   }
   const labels={undo:tr("Отменить • Ctrl+Z"),redo:tr("Повторить • Ctrl+Y"),grid:tr("Сетка"),out:tr("Уменьшить"),in:tr("Увеличить")}
   for(const b of root.querySelectorAll('[data-paint]')){
    b.title=labels[b.dataset.paint]
    b.setAttribute('aria-label',b.title.split(' • ')[0])
   }
   root.querySelector('#paintColor').title=tr("Цвет")
   root.querySelector('.paintAlpha').title=tr("Непрозрачность")
  },
  get dirty(){return dirty},
  destroy:()=>document.removeEventListener('keydown',keys,true),
  data:()=>canvas.toDataURL().split(',')[1],
  png:()=>new Promise(ok=>canvas.toBlob(b=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.readAsDataURL(b)},'image/png'))
 }
}
