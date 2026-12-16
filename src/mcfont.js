// Turns Minecraft's bitmap font sheets (read from the user's own client) into a TrueType font.
// One font pixel = 128 units, 1 em = 8 pixels, so a font-size of 8·n px keeps every glyph pixel n px wide.
const U=128,EM=1024,ASC=8*U,DESC=U

export function glyphs(sheets){
 const out=new Map()
 for(const s of sheets){
  const rows=s.chars.map(r=>[...r]),cols=rows[0]?.length||0
  if(!cols)continue
  const cw=s.width/cols,ch=s.heightPx/rows.length
  if(ch!==(s.height??8)||!Number.isInteger(cw)||!Number.isInteger(ch))continue // only 1:1 sheets stay pixel-exact
  rows.forEach((row,ry)=>row.forEach((c,cx)=>{
   const code=c.codePointAt(0)
   if(!code||code>0xffff||out.has(code))return
   const rects=[];let width=0
   for(let y=0;y<ch;y++){
    let run=-1
    for(let x=0;x<=cw;x++){
     const on=x<cw&&s.data[((ry*ch+y)*s.width+cx*cw+x)*4+3]>0
     if(on){width=Math.max(width,x+1);if(run<0)run=x;continue}
     if(run<0)continue
     const r=rects.find(r=>r[0]===run&&r[2]===x&&r[3]===y)
     if(r)r[3]=y+1;else rects.push([run,y,x,y+1])
     run=-1
    }
   }
   out.set(code,{rects,advance:width+1,ascent:s.ascent})
  }))
 }
 out.set(32,{rects:[],advance:4,ascent:7})
 return out
}

function writer(){
 const a=[]
 const w={a,u8:v=>a.push(v&255),u16:v=>a.push(v>>8&255,v&255),i16:v=>w.u16(v<0?v+65536:v),u32:v=>{w.u16(v>>>16&65535);w.u16(v&65535)},
  tag:s=>{for(const c of s)a.push(c.charCodeAt(0))},pad:()=>{while(a.length%4)a.push(0)}}
 return w
}
const sum=bytes=>{let s=0;for(let i=0;i<bytes.length;i+=4)s=s+((bytes[i]<<24)|(bytes[i+1]<<16)|(bytes[i+2]<<8)|(bytes[i+3]|0))>>>0;return s>>>0}

export function ttf(map,family='Packsmith Pixel'){
 const codes=[...map.keys()].sort((a,b)=>a-b),list=[{rects:[],advance:4},...codes.map(c=>map.get(c))]
 const glyf=writer(),loca=[],hmtx=writer()
 let box=[0,0,0,0],maxPoints=0,maxContours=0,advMax=0,total=0
 for(const g of list){
  loca.push(glyf.a.length)
  const pts=g.rects.map(([x0,y0,x1,y1])=>{const t=(g.ascent-y0)*U,b=(g.ascent-y1)*U;return [[x0*U,t],[x1*U,t],[x1*U,b],[x0*U,b]]}).flat()
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),xMin=pts.length?Math.min(...xs):0
  hmtx.u16(g.advance*U);hmtx.i16(xMin);advMax=Math.max(advMax,g.advance*U);total+=g.advance*U
  if(!pts.length)continue
  const b=[xMin,Math.min(...ys),Math.max(...xs),Math.max(...ys)]
  box=[Math.min(box[0],b[0]),Math.min(box[1],b[1]),Math.max(box[2],b[2]),Math.max(box[3],b[3])]
  maxPoints=Math.max(maxPoints,pts.length);maxContours=Math.max(maxContours,g.rects.length)
  glyf.i16(g.rects.length);b.forEach(glyf.i16)
  g.rects.forEach((_,i)=>glyf.u16(i*4+3));glyf.u16(0)
  pts.forEach(()=>glyf.u8(1))
  let px=0,py=0
  for(const [x] of pts){glyf.i16(x-px);px=x}
  for(const [,y] of pts){glyf.i16(y-py);py=y}
  glyf.pad()
 }
 loca.push(glyf.a.length)
 const n=list.length,t={}
 let w=writer();loca.forEach(w.u32);t.loca=w.a
 t.glyf=glyf.a;t.hmtx=hmtx.a
 w=writer();[0x00010000,0x00010000,0,0x5F0F3CF5].forEach(w.u32);w.u16(11);w.u16(EM);for(let i=0;i<4;i++)w.u32(0);box.forEach(w.i16);w.u16(0);w.u16(8);w.i16(2);w.i16(1);w.i16(0);t.head=w.a
 w=writer();w.u32(0x00010000);w.i16(ASC);w.i16(-DESC);w.i16(0);w.u16(advMax);w.i16(0);w.i16(0);w.i16(box[2]);w.i16(1);w.i16(0);w.i16(0);for(let i=0;i<5;i++)w.i16(0);w.u16(n);t.hhea=w.a
 w=writer();w.u32(0x00010000);w.u16(n);w.u16(maxPoints);w.u16(maxContours);w.u16(0);w.u16(0);w.u16(2);for(let i=0;i<8;i++)w.u16(0);t.maxp=w.a
 w=writer();w.u16(4);w.i16(Math.round(total/n));w.u16(400);w.u16(5);w.u16(0);[650,600,0,75,650,600,0,350,U,3*U].forEach(w.i16);w.i16(0);for(let i=0;i<10;i++)w.u8(0)
 w.u32(1|2|1<<9);w.u32(0);w.u32(0);w.u32(0);w.tag('PKSM');w.u16(0xC0);w.u16(codes[0]);w.u16(codes.at(-1));w.i16(ASC);w.i16(-DESC);w.i16(0);w.u16(ASC);w.u16(DESC);w.u32(1|4);w.u32(0);w.i16(5*U);w.i16(7*U);w.u16(0);w.u16(32);w.u16(0);t['OS/2']=w.a
 // cmap format 4: glyph ids follow sorted codes, so each run of consecutive codes is one segment
 const segs=[]
 codes.forEach((c,i)=>{const s=segs.at(-1);if(s&&c===s[1]+1)s[1]=c;else segs.push([c,c,i+1-c])})
 segs.push([0xffff,0xffff,1])
 const sc=segs.length,range=2*2**Math.floor(Math.log2(sc))
 w=writer();w.u16(0);w.u16(1);w.u16(3);w.u16(1);w.u32(12)
 w.u16(4);w.u16(16+sc*8);w.u16(0);w.u16(sc*2);w.u16(range);w.u16(Math.log2(range/2));w.u16(sc*2-range)
 segs.forEach(s=>w.u16(s[1]));w.u16(0);segs.forEach(s=>w.u16(s[0]));segs.forEach(s=>w.u16((s[2]+65536)%65536));segs.forEach(()=>w.u16(0));t.cmap=w.a
 const names=[[1,family],[2,'Regular'],[3,family+' Regular'],[4,family],[5,'Version 1.0'],[6,family.replace(/\s/g,'')]]
 w=writer();w.u16(0);w.u16(names.length);w.u16(6+12*names.length)
 let off=0;for(const [id,s] of names){w.u16(3);w.u16(1);w.u16(0x409);w.u16(id);w.u16(s.length*2);w.u16(off);off+=s.length*2}
 for(const [,s] of names)for(const c of s)w.u16(c.charCodeAt(0))
 t.name=w.a
 w=writer();w.u32(0x00030000);w.u32(0);w.i16(-U);w.i16(U);for(let i=0;i<5;i++)w.u32(0);t.post=w.a
 const tags=Object.keys(t).sort(),font=writer(),k=Math.floor(Math.log2(tags.length))
 font.u32(0x00010000);font.u16(tags.length);font.u16(16*2**k);font.u16(k);font.u16(tags.length*16-16*2**k)
 let at=12+16*tags.length;const body=writer()
 for(const tag of tags){
  const data=t[tag].slice();while(data.length%4)data.push(0)
  font.tag(tag);font.u32(sum(data));font.u32(at+body.a.length);font.u32(t[tag].length)
  for(const b of data)body.a.push(b)
 }
 const bytes=new Uint8Array(font.a.length+body.a.length);bytes.set(font.a);bytes.set(body.a,font.a.length)
 const head=at+tags.slice(0,tags.indexOf('head')).reduce((n,tag)=>n+Math.ceil(t[tag].length/4)*4,0)
 new DataView(bytes.buffer).setUint32(head+8,(0xB1B0AFBA-sum(bytes))>>>0)
 return bytes.buffer
}
