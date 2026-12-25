import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {locale,tr,setLanguage} from './i18n.js'
import english from './english.json' with {type:'json'}
import {themes,themeOptions} from './appearance.js'
import {subcategories} from './models.js'
import {changelog} from './welcome.js'
import {buildExport} from './description.js'

const icon=()=>''
assert.equal(locale,'en') // what a new user sees
setLanguage('ru')
test('English UI, unknown keys and round trip',()=>{
 const old=themeOptions('dark',icon),wood=subcategories.block.map(r=>r[1])
 try{
  setLanguage('en')
  assert.equal(tr('Настройки'),'Settings')
  assert.equal(tr('Unlisted key'),'Unlisted key')
  assert.equal(themes.dark.label,'Dark')
  assert.notDeepEqual(subcategories.block.map(r=>r[1]),wood)
  assert.doesNotMatch(themeOptions('dark',icon),/[а-яё]/i)
  const log=changelog(String,{app:'0.8.3'},icon)
  assert.match(log,/English support/)
  assert.match(log,/Installed/)
  assert.doesNotMatch(log,/[а-яё]/i)
  setLanguage('missing')
  assert.equal(locale,'en')
 }finally{setLanguage('ru')}
 assert.equal(tr('Настройки'),'Настройки')
 assert.equal(themeOptions('dark',icon),old)
 assert.deepEqual(subcategories.block.map(r=>r[1]),wood)
})

test('translated export form leaves pack names and Minecraft text intact',()=>{
 const pack={path:'a.zip',json:()=>({pack:{description:'Настройки'}})}
 const draft={name:'Мой пак'}
 try{
  setLanguage('en')
  const result=buildExport(pack,draft,{versions:[]},null,icon,String,null,0,false)
  assert.match(result,/Pack name/)
  assert.match(result,/value="Мой пак"/)
  assert.match(result,/>Настройки</)
  assert.doesNotMatch(result,/Описание пака/)
 }finally{setLanguage('ru')}
})

test('all literal translation keys and static shell labels have English text',()=>{
 const check=key=>{
  assert.ok(Object.hasOwn(english,key),key)
  assert.ok(english[key].trim(),key)
  assert.doesNotMatch(english[key],/[а-яё]/i)
 }
 for(const file of readdirSync('.').filter(f=>f.endsWith('.js')&&f!=='bundle.js'&&!f.endsWith('.test.js'))){
  const source=readFileSync(file,'utf8')
  for(const [,literal] of source.matchAll(/\btr\(("(?:[^"\\]|\\.)*")\)/g))check(JSON.parse(literal))
 }
 const shell=readFileSync('index.html','utf8')
 for(const [,text,attr] of shell.matchAll(/>([^<>]+)<|(?:title|aria-label|placeholder)="([^"]+)"/g)){
  const key=(text||attr).trim()
  if(/[а-яё]/i.test(key))check(key)
 }
})
