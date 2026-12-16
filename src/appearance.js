// The native caption, editor surfaces and picker use the same palette.
export const themes={
 dark:      {label:'Тёмная',    bg:'#121315',rail:'#151619',panel:'#191a1d',stage:'#202226',ink:'#f2f3f5',accent:'#ededf0',link:'#89baff',detail:'#d2abff'},
 light:     {label:'Светлая',   bg:'#f5f5f2',rail:'#fafaf8',panel:'#ffffff',stage:'#e8edf3',ink:'#21252d',accent:'#294c94',link:'#2853a6',detail:'#77449f'},
 deepslate: {label:'Сланец',    bg:'#101623',rail:'#131c2c',panel:'#182437',stage:'#1e3049',ink:'#e3eeff',accent:'#8cbaff',link:'#93c5ff',detail:'#bdb2ff'},
 forest:    {label:'Лес',       bg:'#0d1915',rail:'#10201b',panel:'#152820',stage:'#20372b',ink:'#e4f2e5',accent:'#9bdb91',link:'#a4e5ac',detail:'#f5c780'},
 nether:    {label:'Незер',     bg:'#1d1017',rail:'#23131b',panel:'#2d1920',stage:'#402128',ink:'#ffece5',accent:'#ff8e72',link:'#ff9c83',detail:'#ffcb7c'},
 end:       {label:'Энд',       bg:'#161126',rail:'#1d1530',panel:'#241c38',stage:'#30244c',ink:'#f1eaff',accent:'#c1a0ff',link:'#caafff',detail:'#f5abd9'},
 prismarine:{label:'Призмарин', bg:'#081a21',rail:'#0b212a',panel:'#0f2a33',stage:'#143b43',ink:'#dff7f5',accent:'#61dec8',link:'#76e7da',detail:'#8bcaff'}
}
export const fonts={all:'Пиксельный везде',head:'Пиксельные заголовки',sans:'Geist'}
export const defaults={theme:'dark',font:'all',skin:'s1'}
export const preference=(set,stored,fallback)=>Object.hasOwn(set,stored??'')?stored:fallback

export function applyPalette(root,key){
 const p=themes[key]
 root.dataset.theme=key
 for(const name of ['bg','rail','panel','ink','accent','link','detail'])root.style.setProperty('--'+name,p[name])
 root.style.setProperty('--scene-bg',p.stage)
 root.style.setProperty('--fg',p.ink.slice(1).match(/../g).map(s=>parseInt(s,16)).join(' '))
}

// Hand-drawn pixel landscapes. Wide thumbnails use a 96 × 20 grid, the rest 36 × 20.
function landscape(k){
 const wide=k==='dark'||k==='light',width=wide?96:36,p=themes[k]
 const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
 const path=(c,d)=>'<path fill="'+c+'" d="'+d+'"/>'
 const stars=(c,items)=>items.map(([x,y])=>rect(x,y,1,1,c)).join('')
 const pine=(x,y,c)=>'<g transform="translate('+x+' '+y+')">'+path(c,'M0 0h1v2h1v2h1v1H2v1h1v1h1v2H1v3H0V9h-3V7h1V6h1V5h-1V4h1V2h1Z')+'</g>'
 let art=''
 if(wide){
  const day=k==='light'
  art=rect(0,0,96,20,day?'#a6d3ff':'#273052')+rect(0,8,96,12,day?'#d8ecff':'#3e4772')+rect(0,12,96,8,day?'#fff1c8':'#605a87')
  art+=day?rect(69,3,7,7,'#fff5bf')+path('#fff','M3 5h8V3h8v2h6v2H3zM38 7h6V5h10v2h4v1H38zM78 4h6V3h10v3H78z'):
   rect(70,3,6,6,'#eff5ff')+rect(72,3,4,4,'#273052')+stars('#b3c8fd',[[5,4],[12,7],[20,3],[31,6],[38,2],[49,5],[58,7],[62,3],[81,6],[88,2],[93,5]])
  art+=path(day?'#8aaccb':'#343859','M0 8h7V6h7v3h5v2h8v2h8v-2h6V9h4V7h4v2h4v2h3v2h7v2h8v-2h6v-2h5V9h6V8h8v12H0Z')
  art+=path(day?'#4e81a0':'#21263f','M0 11h10v2h5v1h6v2h9v-1h6v-2h9v1h4v2h8v2h14v-2h8v-2h6v-1h11v7H0Z')
  const near=day?'#335e77':'#101725'
  art+=path(near,'M0 15h13v1h6v1h7v2h26v1H0ZM75 20v-2h8v-2h7v-1h6v5Z')
  for(const [x,y] of [[2,6],[9,9],[17,11],[86,10],[93,6]])art+=pine(x,y,near)
 }else if(k==='deepslate'){
  art=rect(0,0,36,20,'#587eb8')+rect(0,7,36,8,'#84addb')+rect(26,3,5,5,'#c6e7ff')
   +path('#34517b','M0 11h3V9h4V7h3V5h2V3h4v3h2v2h2v2h3v2h4v-2h3V8h3V6h3v14H0Z')
   +path('#dbeaff','M7 8V7h3V5h2V3h4v3h2v2h2v2h-4V8h-2V6h-2v2h-2v1H7Z')
   +path(p.stage,'M0 8h3v2h3v2h3v3h4v2h5v-2h4v-2h4v-2h4V9h6v11H0Z')
   +path(p.bg,'M0 12h3v1h3v2h3v2h4v2h12v-2h4v-2h3v-3h4v8H0Z')
 }else if(k==='forest'){
  art=rect(0,0,36,20,'#779d7b')+rect(0,7,36,11,'#acc285')+rect(21,3,5,5,p.detail)
   +path('#47735a','M0 5h5v2h5v2h3v2h6v2h6v-2h4V8h7v12H0Z')
  for(const [x,y] of [[2,1],[9,5],[15,9],[25,8],[30,4],[35,2]])art+=pine(x,y,'#27523d')
  art+=path(p.panel,'M0 13h8v2h6v2h9v-1h6v-2h7v6H0Z')+pine(5,3,p.bg)+pine(12,9,p.bg)+pine(32,5,p.bg)+stars(p.detail,[[17,14],[24,12],[9,10],[29,14]])
 }else if(k==='nether'){
  art=rect(0,0,36,20,'#7f2c37')+rect(0,9,36,8,'#ac3a35')+rect(0,13,36,7,'#ed5c39')
   +path('#542133','M0 0h10v3H7v9h3v2h4v3H0ZM21 0h15v16H25v-2h3V4h-5V2h-2Z')
   +rect(8,3,2,12,'#ffb04e')+rect(24,2,1,14,'#ff7b32')+path('#ffcd64','M0 16h15v1H0ZM19 15h14v1H19ZM12 19h8v1h-8Z')
   +path(p.bg,'M0 0h17v1h-4v3h-2V2H7v3H4v7h2v3h3v2h5v3H0ZM20 0h16v20H21v-2h5v-2h4v-5h2V5h-5V2h-7Z')
   +stars('#ffcf89',[[13,9],[17,12],[20,6],[22,10],[7,14]])
 }else if(k==='end'){
  art=rect(0,0,36,20,'#493370')+rect(0,11,36,9,'#694794')+rect(0,16,36,4,'#8158ac')+stars('#dfc7ff',[[2,2],[9,7],[13,3],[16,8],[21,1],[26,5],[31,2],[33,11],[9,17]])
   +rect(4,4,4,4,p.detail)+path(p.bg,'M0 11h12v2H9v2H7v1H3v-2H0ZM14 10h16v2h-2v2h-3v2h-2v2h-2v-3h-3v-2h-2v-1h-2ZM29 16h7v4h-4v-2h-3Z')
   +path('#dfd5a5','M0 10h12v2H0ZM14 9h16v2H14ZM29 15h7v2h-7Z')+path('#24152f','M19 9V3h2v6ZM24 9V6h2v3Z')+rect(19,2,2,1,p.detail)
 }else{
  art=rect(0,0,36,20,'#16798a')+rect(0,0,36,5,'#259eaa')+path('#5cd9cf','M0 0h16v2H9v1H0ZM22 0h14v1H22ZM14 4h7v1h-7Z')
   +path('#115063','M0 12h3V9h5v4h4v2h9v-4h3V8h4V6h3v6h5v8H0Z')+path(p.panel,'M0 13h7v2h4v2h12v-2h6v-2h7v7H0Z')
   +path('#ff9f91','M5 15v-3H3V9h1v2h1V7h1v5h2v-2h1v3H6v2ZM30 14v-2h-2v-2h1v1h1V8h1v6Z')
   +path('#97ffe9','M15 8h4v1h-4ZM19 7h1v3h-1ZM22 5h3v1h-3Z')+stars(p.accent,[[11,5],[13,12],[22,10],[33,5]])
 }
 return '<svg class="landscape" aria-hidden="true" viewBox="0 0 '+width+' 20" preserveAspectRatio="none" shape-rendering="crispEdges">'+art+'</svg>'
}

export function themeOptions(selected,icon){
 return Object.entries(themes).map(([k,p])=>'<button data-a="theme" data-v="'+k+'" class="theme" aria-pressed="'+(k===selected)+'">'+landscape(k)+'<span class="themeTick">'+icon('Check',13)+'</span><span class="label">'+p.label+'</span></button>').join('')
}
