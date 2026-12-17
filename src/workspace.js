// Every node counts files recursively. A path always ends in "/" so e.g. block/ never matches blocks/.
export function folderIndex(keys,folders=[]){
 const root={path:'assets/',name:'assets',count:0,children:new Map()}
 function insert(k,n){
  let node=root
  node.count+=n
  for(const name of k.split('/').slice(1,-1)){
   if(!node.children.has(name))node.children.set(name,{name,path:node.path+name+'/',count:0,children:new Map()})
   node=node.children.get(name);node.count+=n
  }
 }
 for(const k of keys)insert(k,1)
 for(const path of folders)insert(path,0)
 return root
}

export function visibleGroup(k,groups,open){
 return !open.has(k)&&groups.get(k)||[k]
}

// Snapshot the live and parked workspaces using the same single-project file format.
export function serializeProject(w){
 return {schema:1,folders:w.folders||[],session:w.session,templateCategory:w.templateCategory,draft:w.draft,
  paths:w.packs.map(p=>p.path),revisions:w.packs.map(p=>p.revision),edits:w.edits,undo:w.undo,redo:w.redo,
  current:w.current,key:w.key,version:w.game?.name||'',favorites:[...w.favorites]}
}

export function sessionSave(spaces,active){
 const projects=spaces.map(serializeProject)
 const i=projects[active]?.paths.length?active:projects.findIndex(s=>s.paths.length)
 if(i<0)return null
 // Keep a valid single project at the root for older clients and command-line export.
 const primary=projects.splice(i,1)[0]
 return projects.length?{...primary,workspace:{index:i,active,others:projects}}:primary
}
