import {tr,onLanguage} from './i18n.js'
// The native caption, editor surfaces and picker use the same palette.
export let themes
onLanguage(()=>{themes={
 dark:      {label:tr("Тёмная"),    bg:'#121315',rail:'#151619',panel:'#191a1d',stage:'#202226',ink:'#f2f3f5',accent:'#ededf0',link:'#89baff',detail:'#d2abff'},
 light:     {label:tr("Светлая"),   bg:'#f5f5f2',rail:'#fafaf8',panel:'#ffffff',stage:'#e8edf3',ink:'#21252d',accent:'#294c94',link:'#2853a6',detail:'#77449f'},
 deepslate: {label:tr("Сланец"),    bg:'#101623',rail:'#131c2c',panel:'#182437',stage:'#1e3049',ink:'#e3eeff',accent:'#8cbaff',link:'#93c5ff',detail:'#bdb2ff'},
 forest:    {label:tr("Лес"),       bg:'#0d1915',rail:'#10201b',panel:'#152820',stage:'#20372b',ink:'#e4f2e5',accent:'#9bdb91',link:'#a4e5ac',detail:'#f5c780'},
 nether:    {label:tr("Незер"),     bg:'#1d1017',rail:'#23131b',panel:'#2d1920',stage:'#402128',ink:'#ffece5',accent:'#ff8e72',link:'#ff9c83',detail:'#ffcb7c'},
 end:       {label:tr("Энд"),       bg:'#161126',rail:'#1d1530',panel:'#241c38',stage:'#30244c',ink:'#f1eaff',accent:'#c1a0ff',link:'#caafff',detail:'#f5abd9'},
 black:     {label:tr("Чёрная"),    bg:'#040405',rail:'#080809',panel:'#101011',stage:'#0a0a0c',ink:'#f3f3f4',accent:'#dedee1',link:'#b7caff',detail:'#d7bdfc'}
}})
export let fonts
onLanguage(()=>{fonts={all:tr("Пиксельный везде"),head:tr("Пиксельные заголовки"),sans:'Geist'}})
export const defaults={theme:'dark',font:'all',skin:'s1'}
export const preference=(set,stored,fallback)=>Object.hasOwn(set,stored??'')?stored:fallback

export function applyPalette(root,key){
 const p=themes[key]
 root.dataset.theme=key
 for(const name of ['bg','rail','panel','ink','accent','link','detail'])root.style.setProperty('--'+name,p[name])
 root.style.setProperty('--scene-bg',p.stage)
 root.style.setProperty('--fg',p.ink.slice(1).match(/../g).map(s=>parseInt(s,16)).join(' '))
}

// Small working-area mockups use the exact same swatches as the live window.
function miniature(p){
 const vars=Object.entries(p).filter(([k])=>k!=='label').map(([k,v])=>'--sample-'+k+':'+v).join(';')
 return '<span class="miniUI" aria-hidden="true" style="'+vars+'"><i></i><i></i><i></i><i></i></span>'
}

export function themeOptions(selected,icon){
 return ['dark','black','light','deepslate','forest','nether','end'].map(k=>[k,themes[k]]).map(([k,p])=>'<button data-a="theme" data-v="'+k+'" class="theme" aria-pressed="'+(k===selected)+'">'+miniature(p)+'<span class="themeTick">'+icon('Check',13)+'</span><span class="label">'+p.label+'</span></button>').join('')
}
