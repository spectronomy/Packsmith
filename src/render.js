import {tr} from './i18n.js'
import * as T from 'three'
import {resolve} from './models'
const rad=Math.PI/180
const canvas=document.getElementById('viewport')
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:false})}catch{renderer=null}
renderer?.setPixelRatio(Math.min(1.6,devicePixelRatio))
if(renderer)renderer.autoClear=false
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,500)
camera.position.z=120
const images=new Map()
export function bitmap(url){
 if(!url)return Promise.resolve(null)
 if(!images.has(url)){
  if(images.size>340)images.delete(images.keys().next().value)
  images.set(url,new Promise(ok=>{let img=new Image();img.onload=()=>ok(img);img.onerror=()=>ok(null);img.src=url}))
 }
 return images.get(url)
}
function face(dir,a,b){
 let [x,y,z]=a,[X,Y,Z]=b
 switch(dir){
 case 'south':return [[[x,Y,Z],[X,Y,Z],[X,y,Z],[x,y,Z]],[x,16-Y,X,16-y]]
 case 'north':return [[[X,Y,z],[x,Y,z],[x,y,z],[X,y,z]],[16-X,16-Y,16-x,16-y]]
 case 'east':return [[[X,Y,Z],[X,Y,z],[X,y,z],[X,y,Z]],[16-Z,16-Y,16-z,16-y]]
 case 'west':return [[[x,Y,z],[x,Y,Z],[x,y,Z],[x,y,z]],[z,16-Y,Z,16-y]]
 case 'up':return [[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],[x,z,X,Z]]
 case 'down':return [[[x,y,Z],[X,y,Z],[X,y,z],[x,y,z]],[x,16-Z,X,16-z]]
 }
}
function quad(g,mat,points,uv,turn=0){
 const [x,y,X,Y]=uv,coords=[[x,16-y],[X,16-y],[X,16-Y],[x,16-Y]]
 for(let i=0;i<turn%360;i+=90)coords.push(coords.shift())
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords.flat().map(n=>n/16),2))
 geo.setIndex([0,2,1,0,3,2]);geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,mat);g.add(mesh);return mesh
}
function texture(img,anim,ticks){
 const map=new T.Texture(img); map.colorSpace=T.SRGBColorSpace
 map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false
 map.needsUpdate=true
 if(anim){
  let w=anim.width||Math.min(img.width,img.height),h=anim.height||w,cols=Math.max(1,Math.floor(img.width/w)),rows=Math.max(1,Math.floor(img.height/h))
  let frames=Array.isArray(anim.frames)&&anim.frames.length?anim.frames:Array.from({length:Math.min(cols*rows,4096)},(_,i)=>i)
  // Merge consecutive entries that display the same tile, including held frames.
  const sequence=[]
  let total=0
  for(const entry of frames){
   const index=entry?.index??entry??0
   total+=Math.max(1,entry?.time||anim.frametime||1)*50
   const previous=sequence.at(-1)
   if(previous?.index===index)previous.end=total
   else sequence.push({index,end:total})
  }
  map.repeat.set(w/img.width,h/img.height)
  let current
  const animation={next:0,update(time){
   const phase=time%total
   let lo=0,hi=sequence.length-1
   while(lo<hi){
    const mid=(lo+hi)>>1
    if(phase<sequence[mid].end)hi=mid;else lo=mid+1
   }
   const frame=sequence[lo]
   // At the loop boundary the first tile can match the last.
   const wrap=lo===sequence.length-1&&sequence[0].index===frame.index
   animation.next=time-phase+frame.end+(wrap?sequence[0].end:0)
   if(current===frame.index)return false
   current=frame.index
   map.offset.set(current%cols*w/img.width,1-(1+Math.floor(current/cols))*h/img.height)
   return true
  }}
  animation.update(0)
  if(sequence.length>1)ticks.push(animation)
 }
 return map
}
function sprite(group,img,material,z){
 const w=img.width,h=img.height*material.map.repeat.y,scale=Math.min(1,256/Math.max(w,h))
 const c=document.createElement('canvas');c.width=Math.max(1,w*scale);c.height=Math.max(1,h*scale)
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,w,h,0,0,c.width,c.height)
 const pix=ctx.getImageData(0,0,c.width,c.height).data
 const visible=(x,y)=>x>=0&&y>=0&&x<c.width&&y<c.height&&pix[(y*c.width+x)*4+3]>16
 const W=16,H=16*h/w
 let [p]=face('south',[0,0,z],[W,H,z+1]);quad(group,material,p,[0,0,16,16])
 ;[p]=face('north',[0,0,z],[W,H,z+1]);quad(group,material,p,[16,0,0,16])
 const positions=[],uv=[],indices=[];
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(visible(x,y)){
  let a=[x*W/c.width,H-(y+1)*H/c.height,z],b=[(x+1)*W/c.width,H-y*H/c.height,z+1]
  for(let [dir,dx,dy] of [['up',0,-1],['down',0,1],['east',1,0],['west',-1,0]])if(!visible(x+dx,y+dy)){
   const i=positions.length/3;positions.push(...face(dir,a,b)[0].flat())
   for(let j=0;j<4;j++)uv.push((x+.5)/c.width,1-(y+.5)/c.height)
   indices.push(i,i+2,i+1,i,i+3,i+2)
  }
 }
 if(indices.length){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals();group.add(new T.Mesh(geo,material))
 }
}
function pose(obj,tr){
 if(!tr)return
 const [x,y,z]=Array.isArray(tr.rotation)?tr.rotation:[0,0,0]
 obj.rotation.set(x*rad,y*rad,z*rad,'XYZ');obj.position.fromArray(tr.translation||[0,0,0]);obj.scale.fromArray(tr.scale||[1,1,1])
}
// Held-item figure: a Minecraft 64×64 skin when one is chosen, else the plain mannequin
export const player={skin:''}
function skinMesh(map,boxes,slim){
 const pos=[],uv=[],idx=[]
 for(const [from,size,[u,v],grow] of boxes){
  const [w,h,d]=size,[x0,y0,z0]=from.map(n=>n-grow),[x1,y1,z1]=from.map((n,i)=>n+size[i]+grow)
  for(const [pts,fu,fv,fw,fh,flip] of [
   [[[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],[x0,y0,z1]],u+d,v+d,w,h],
   [[[x1,y1,z0],[x0,y1,z0],[x0,y0,z0],[x1,y0,z0]],u+2*d+w,v+d,w,h],
   [[[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[x0,y0,z0]],u,v+d,d,h],
   [[[x1,y1,z1],[x1,y1,z0],[x1,y0,z0],[x1,y0,z1]],u+d+w,v+d,d,h],
   [[[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],u+d,v,w,d],
   [[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],u+d+w,v,w,d,true]]){
   const i=pos.length/3;pos.push(...pts.flat())
   uv.push(fu/64,1-fv/64,(fu+fw)/64,1-fv/64,(fu+fw)/64,1-(fv+fh)/64,fu/64,1-(fv+fh)/64)
   idx.push(...(flip?[i,i+1,i+2,i,i+2,i+3]:[i,i+2,i+1,i,i+3,i+2]))
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 return new T.Mesh(geo,new T.MeshLambertMaterial({map,alphaTest:.1,side:T.DoubleSide}))
}
function hand(obj,tr,skin){
 const g=new T.Group()
 function box(x,y,z,w,h,d,color,angle=0){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}))
  m.position.set(x,y,z);m.rotation.x=angle;g.add(m)
 }
 if(skin){
  const map=new T.Texture(skin);map.colorSpace=T.SRGBColorSpace;map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;map.needsUpdate=true
  const pix=document.createElement('canvas').getContext('2d',{willReadFrequently:true});pix.canvas.width=pix.canvas.height=64;pix.drawImage(skin,0,0)
  const slim=!pix.getImageData(54,20,2,12).data.some((a,i)=>i%4===3&&a),w=slim?3:4
  g.add(skinMesh(map,[
   [[-4,13,0],[8,8,8],[0,0],0],[[-4,13,0],[8,8,8],[32,0],.5],
   [[-4,1,2],[8,12,4],[16,16],0],[[-4,1,2],[8,12,4],[16,32],.25],
   [[4,1,2],[w,12,4],[32,48],0],[[4,1,2],[w,12,4],[48,48],.25],
   [[-4,-11,2],[4,12,4],[0,16],0],[[-4,-11,2],[4,12,4],[0,32],.25],
   [[0,-11,2],[4,12,4],[16,48],0],[[0,-11,2],[4,12,4],[0,48],.25]]))
  const arm=skinMesh(map,[[[-4-w,1,2],[w,12,4],[40,16],0],[[-4-w,1,2],[w,12,4],[40,32],.25]])
  arm.geometry.translate(0,-11,-4)
  const shoulder=new T.Group();shoulder.position.set(0,11,4);shoulder.rotation.x=-1.39;shoulder.add(arm);g.add(shoulder)
 }else{
  box(0,17,4,8,8,8,0x8995a8);box(0,17,8.05,6,2,.2,0x394659)
  box(0,7,4,8,12,4,0x536d8f);box(6,7,4,4,12,4,0x75849a)
  box(-6,10,8,4,4,12,0x75849a,.18);box(-6,9,13,4.1,4.1,3,0xaab5c5,.18)
  for(const x of [-2,2])box(x,-5,4,3.98,12,4,0x445165)
 }
 const pivot=new T.Group();pose(obj,tr||{rotation:[0,0,-38],scale:[.85,.85,.85]})
 pivot.position.set(-6,10.6,16.3);pivot.rotation.set(-.12,.1,0);pivot.add(obj);g.add(pivot);return g
}
async function build(pack,key,get,mode,variant){
 const info=resolve(pack,key,get,variant)
 const ticks=[],maps=new Map(),mats=new Map(),flat=mode==='2d'||!info.pieces.length
 const src=k=>get(pack,k)
 const list=flat?[info.primary]:[...info.textures]
 await Promise.all(list.map(async k=>{
  let p=src(k),img=await bitmap(k.endsWith('.png')&&p?.image(k))
  if(!img)return
  const anim=src(k+'.mcmeta')?.json(k+'.mcmeta')?.animation
  maps.set(k,texture(img,anim,ticks))
 }))
 let object=new T.Group(),drawn=false
 function mat(k,tint=false){
  const id=k+'|'+tint
  if(!mats.has(id)){
   const map=maps.get(k)
   if(!map&&!info.issues.includes(tr("Не хватает текстур")))info.issues.push(tr("Не хватает текстур"))
   let color=map?tint?(/water/.test(k)?0x477fe6:0x91bd59):0xffffff:0xcb42b5
   const cfg={color,map:map||null,side:T.DoubleSide,transparent:true,alphaTest:.03}
   mats.set(id,flat?new T.MeshBasicMaterial(cfg):new T.MeshLambertMaterial(cfg))
  }
  return mats.get(id)
 }
 if(flat){
  let tex=maps.get(info.primary)
  if(tex){
   let ratio=tex.image.height*tex.repeat.y/(tex.image.width*tex.repeat.x)
   quad(object,mat(info.primary),face('south',[0,0,0],[16,16*ratio,0])[0],[0,0,16,16]);drawn=true
  }
 }else for(const part of info.pieces){
  const group=new T.Group()
  if(part.layers){
   part.layers.forEach((k,i)=>{
    const tex=maps.get(k)
    if(tex){sprite(group,tex.image,mat(k),7.5+i*.025);drawn=true}
   })
  }else for(const el of part.m.elements.slice(0,2048)){
   if(!Array.isArray(el?.from)||!Array.isArray(el.to))continue
   const pivot=new T.Group(),box=new T.Group(),r=el.rotation
   if(r){
    pivot.position.fromArray(r.origin||[8,8,8]);box.position.copy(pivot.position).negate()
    if(['x','y','z'].includes(r.axis)){
     pivot.rotation[r.axis]=r.angle*rad
     if(r.rescale)for(const axis of ['x','y','z'])if(axis!==r.axis)pivot.scale[axis]=1/Math.max(.1,Math.cos(r.angle*rad))
    }else pivot.rotation.set((r.x||0)*rad,(r.y||0)*rad,(r.z||0)*rad)
   }
   for(const [dir,f] of Object.entries(el.faces||{})){
    let pair=face(dir,el.from,el.to);if(!pair||!f?.texture)continue
    let k=part.tex(f.texture)
    const mesh=quad(box,mat(k,f.tintindex>=0),pair[0],Array.isArray(f.uv)?f.uv:pair[1],Number(f.rotation)||0)
    mesh.userData.origin={model:part.key,texture:k,dir,ref:f.texture};drawn=true
   }
   pivot.add(box);group.add(pivot)
  }
  const pivot=new T.Group();group.position.set(-8,-8,-8);pivot.add(group)
  pivot.rotation.set(-(part.target?.x||0)*rad,-(part.target?.y||0)*rad,0,'YXZ')
  object.add(pivot)
 }
 const display=info.pieces[0]?.m?.display
 let locked=flat
 if(!flat&&mode==='hand')object=hand(object,display?.thirdperson_righthand,await bitmap(player.skin))
 if(!flat&&mode==='gui'&&display?.gui){pose(object,display.gui);locked=true}
 const bbox=new T.Box3().setFromObject(object),size=bbox.getSize(new T.Vector3())
 object.position.sub(bbox.getCenter(new T.Vector3()))
 let root=new T.Group();root.add(object)
 const scene=new T.Scene();scene.add(root)
 const ambient=new T.AmbientLight(0xffffff,1.58),sun=new T.DirectionalLight(0xffffff,2.1)
 sun.position.set(-.42,1,.65);scene.add(ambient,sun)
 return {scene,root,flat,locked,drawn,info,ticks,sun,ambient,maps,item:info.d.item,size,
 dispose(){
  scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})
  for(const tex of maps.values())tex.dispose()
 }}
}
const slots=new Map()
export function pickFace(el,x,y){
 const m=slots.get(el)?.model
 if(!m?.camera)return null
 const r=el.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},m.camera)
 return ray.intersectObject(m.root,true).find(hit=>hit.object.userData.origin)?.object.userData.origin
}
export function cameraState(){return {...view,y:view.y+turn}}
export function setCamera(state){
 reset()
 for(const k of Object.keys(view))if(typeof view[k]==='boolean'?typeof state?.[k]==='boolean':Number.isFinite(state?.[k]))view[k]=state[k]
}
let dirty=true,turn=0,lastSpin=null,frameRequest=null,animationTimer=null
let visibleAnimations=[],canSpin=false
export const view={x:.48,y:-.68,zoom:1,dx:0,dy:0,spin:false,light:1}
function queueFrame(){
 if(!renderer||frameRequest!==null)return
 if(animationTimer!==null){clearTimeout(animationTimer);animationTimer=null}
 frameRequest=requestAnimationFrame(draw)
}
export function invalidate(){
 dirty=true
 queueFrame()
}
function schedule(){
 if(view.spin&&canSpin){queueFrame();return}
 lastSpin=null
 let next=Infinity
 for(const animation of visibleAnimations)next=Math.min(next,animation.next)
 if(Number.isFinite(next)){
  // Wait for the next visible texture change, then present on the display refresh.
  animationTimer=setTimeout(()=>{
   animationTimer=null
   queueFrame()
  },Math.max(0,next-performance.now()))
 }
}
export function reset(item=false){
 Object.assign(view,{x:item?.12:.49,y:item?-.30:-.7,zoom:1,dx:0,dy:0});turn=0;invalidate()
}
export function clear(){
 for(let [el,o] of slots){o.gone=true;o.model?.dispose()}
 slots.clear();invalidate()
}
export function remove(el){const o=slots.get(el);if(o){o.gone=true;o.model?.dispose();slots.delete(el);invalidate()}}
export async function show(el,pack,key,get,mode='3d',variant=0,small=false){
 remove(el)
 if(!renderer){
  let k=resolve(pack,key,get,variant).primary,url=k.endsWith('.png')&&get(pack,k)?.image(k)
  el.style.background=url?'url('+url+') no-repeat center / contain':''
  el.title=tr("WebGL недоступен. Режим 2D");return
 }
 const o={small};slots.set(el,o)
 try{
  let model=await build(pack,key,get,mode,variant)
  if(o.gone){model.dispose();return}
  o.model=model
  el.classList.toggle('empty',!model.drawn)
  invalidate()
  return model
 }catch(e){if(!o.gone)el.classList.add('empty');console.error(e)}
}
function draw(time){
 frameRequest=null
 const spinning=view.spin&&canSpin
 let repaint=dirty||spinning
 if(!repaint){
  for(const animation of visibleAnimations){
   if(time>=animation.next&&animation.update(time))repaint=true
  }
  if(!repaint){schedule();return}
 }
 if(spinning&&lastSpin!==null)turn=(turn+Math.min(50,time-lastSpin)*.00075)%(2*Math.PI)
 dirty=false;canSpin=false;visibleAnimations.length=0
 renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
 const overlay=canvas.closest('dialog')
 for(const [el,o] of slots){
  if(overlay&&!overlay.contains(el))continue
  const m=o.model;if(!m?.drawn||!el.isConnected)continue
  let {left:x,top:y,width:w,height:h}=el.getBoundingClientRect()
  if(w<1||h<1||x+w<0||x>innerWidth||y+h<0||y>innerHeight)continue
  let clip=el.closest('.clip')?.getBoundingClientRect()
  let l=Math.max(x,clip?.left||0),r=Math.min(x+w,clip?.right||innerWidth),t=Math.max(y,clip?.top||0),b=Math.min(y+h,clip?.bottom||innerHeight)
  if(r<=l||b<=t)continue
  renderer.setViewport(x,innerHeight-y-h,w,h);renderer.setScissor(l,innerHeight-b,r-l,b-t)
  let {root,scene,size,locked}=m
  let base=locked?Math.max(size.x/ (w/h),size.y)*1.23:Math.max(size.x,size.y,size.z)*(m.item?1.38:1.93)*Math.max(1,h/w)
  const span=base/(o.small?1:view.zoom)
  if(!isFinite(span)||span<=0)continue
  root.rotation.set(locked?0:o.small?(m.item?.1:.49):view.x,locked?0:o.small?(m.item?-.26:-.7):view.y+turn,0,'XYZ')
  m.sun.intensity=2.1*view.light;m.ambient.intensity=1.58*view.light
  root.position.set(o.small?0:view.dx*span/h,o.small?0:-view.dy*span/h,0)
  camera.top=span/2;camera.bottom=-span/2;camera.left=-span*w/h/2;camera.right=-camera.left;camera.updateProjectionMatrix()
  if(!locked&&!o.small)canSpin=true
  for(const animation of m.ticks){
   if(time>=animation.next)animation.update(time)
   visibleAnimations.push(animation)
  }
  renderer.render(scene,camera)
  if(el.id==='big')(m.camera??=new T.OrthographicCamera()).copy(camera)
 }
 lastSpin=view.spin&&canSpin?time:null
 schedule()
}
window.addEventListener('resize',()=>{
 if(!renderer)return
 renderer.setSize(innerWidth,innerHeight)
 invalidate()
})
document.addEventListener('scroll',invalidate,true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastSpin=null;invalidate()}})
if(renderer){
 renderer.setSize(innerWidth,innerHeight)
 renderer.setClearColor(0x000000,0)
 canvas.addEventListener('webglcontextrestored',()=>{
  renderer.setClearColor(0x000000,0)
  invalidate()
 })
 invalidate()
}


