global using System.IO;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Security.Cryptography;

namespace Packsmith;

sealed class Pack : IDisposable {
 public string path, id, name;
 public bool vanilla;
 public int format;
 public string revision;
 static readonly uint[] Table=Enumerable.Range(0,256).Select(i=>{
  uint v=(uint)i;for(int j=0;j<8;j++)v=(v&1)==1?0xedb88320^(v>>1):v>>1;return v;
 }).ToArray();
 static uint Checksum(Entry e){
  if(e.archive!=null)return e.archive.Crc32;
  uint hash=uint.MaxValue;
  using var stream=e.Open();Span<byte> buffer=stackalloc byte[8192];
  int n;while((n=stream.Read(buffer))>0)for(int j=0;j<n;j++)hash=Table[(hash^buffer[j])&255]^(hash>>8);
  return ~hash;
 }
 public List<uint> crc=new();
 public Dictionary<string,Entry> files = new(StringComparer.Ordinal);
 public Dictionary<string,string> data = new();
 public List<Entry> ordered = new();
 ZipArchive zip;
 public record Entry(string key, int index, long length, ZipArchiveEntry archive, string disk){
  public Stream Open()=>archive!=null?archive.Open():File.OpenRead(disk);
 }
 public static string Hash(string s)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s)))[..20];
 public static bool Safe(string key)=>key.Length>0 && key.Length<1024 && key.Split('/').All(t=>t.Length>0 && t!="." && t!=".." && !t.EndsWith(' ') && !t.EndsWith('.') && t.IndexOfAny(Path.GetInvalidFileNameChars())<0 && !Regex.IsMatch(t,@"^(CON|PRN|AUX|NUL|COM\d|LPT\d)(\.|$)",RegexOptions.IgnoreCase));
 public void Dispose()=>zip?.Dispose();
 public byte[] Read(Entry e,int limit=33554432){
  if(e.length>limit)throw new IOException(Ui.T("Слишком большой файл для просмотра.","File too large to preview."));
  lock(this){
   using var input=e.Open();
   var bytes=new byte[(int)e.length]; input.ReadExactly(bytes); return bytes;
  }
 }
 public void Copy(string key,Stream dest){
  lock(this){
   var f=files[key];using var input=f.Open();
   byte[] buf=System.Buffers.ArrayPool<byte>.Shared.Rent(65536);
   try{long n=f.length;while(n>0){int k=input.Read(buf,0,(int)Math.Min(n,buf.Length)); if(k==0) throw new EndOfStreamException(); dest.Write(buf,0,k); n-=k;}}
   finally{System.Buffers.ArrayPool<byte>.Shared.Return(buf);}
  }
 }
 public Pack(string source,bool game=false){
  path=Path.GetFullPath(source); id=Hash(path);vanilla=game;
  bool dir=Directory.Exists(path);name=dir?new DirectoryInfo(path).Name:Path.GetFileNameWithoutExtension(path);
  try{
   var raw=new List<Entry>();
   if(dir){
    var opts=new EnumerationOptions{RecurseSubdirectories=true,AttributesToSkip=FileAttributes.ReparsePoint,IgnoreInaccessible=false,MaxRecursionDepth=48};
    foreach(var f in new DirectoryInfo(path).EnumerateFiles("*",opts)){
     raw.Add(new(Path.GetRelativePath(path,f.FullName).Replace('\\','/'),0,f.Length,null,f.FullName));
     if(raw.Count>150000)throw new IOException(Ui.T("Слишком много файлов.","Too many files."));
    }
   }else{
    zip=new ZipArchive(new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete),ZipArchiveMode.Read);
    if(zip.Entries.Count>150000)throw new IOException(Ui.T("Слишком много файлов.","Too many files."));
    foreach(var e in zip.Entries)if(e.Name!="")raw.Add(new(e.FullName.Replace('\\','/'),0,e.Length,e,null));
   }
   string root="";
   if(!game){
    var meta=raw.Where(e=>e.key=="pack.mcmeta" || e.key.EndsWith("/pack.mcmeta")).OrderBy(e=>e.key.Length).FirstOrDefault();
    if(meta!=null)root=meta.key[..^11];
    else if(!raw.Any(e=>e.key.StartsWith("assets/")))throw new InvalidDataException(Ui.T("Нет pack.mcmeta или assets — выберите корень пакета.","Missing pack.mcmeta or assets. Select the pack root folder."));
   }
   long total=0,json=0;
   var sig=new StringBuilder();
   foreach(var f in raw){
    if(!f.key.StartsWith(root,StringComparison.Ordinal))continue;
    var k=f.key[root.Length..];
    if(k.StartsWith("__MACOSX/") || (game && !k.StartsWith("assets/") && k!="version.json"))continue;
    if(!Safe(k))throw new InvalidDataException(Ui.T("Недопустимый путь в паке: ","Invalid pack path: ")+k);
    if(f.length<0 || f.length>1073741824 || (total+=f.length)>8589934592L)throw new InvalidDataException(Ui.T("Слишком большой пакет.","The pack is too large."));
    var e=f with{key=k,index=ordered.Count};
    if(!files.TryAdd(k,e))throw new InvalidDataException(Ui.T("Повторяющийся файл: ","Duplicate file: ")+k);
    ordered.Add(e);crc.Add(Checksum(e));
    sig.Append(k).Append(crc[^1]).Append(f.length).Append(dir?File.GetLastWriteTimeUtc(f.disk).Ticks:0);
    if(e.length<=4194304 && (k.EndsWith(".mcmeta") || k=="version.json" || k.EndsWith(".properties") || k.EndsWith(".json") && (k.Contains("/models/") || k.Contains("/blockstates/") || k.Contains("/items/") || k.EndsWith("/lang/en_us.json") || k.EndsWith("/lang/ru_ru.json")))){
     if((json+=e.length)>100663296)throw new InvalidDataException(Ui.T("Превышен лимит данных моделей.","Model data limit exceeded."));
     data[k]=Encoding.UTF8.GetString(Read(e)).TrimStart('\uFEFF');
    }
   }
   if(!files.Keys.Any(k=>k.StartsWith("assets/")) && !files.ContainsKey("pack.mcmeta"))throw new InvalidDataException(Ui.T("Не найден ресурс-пак.","Resource pack not found."));
   revision=Hash(sig.Append(dir?0:File.GetLastWriteTimeUtc(path).Ticks).ToString());
   try{
    if(game){
     var p=JsonDocument.Parse(data["version.json"]).RootElement.GetProperty("pack_version");
     format=p.TryGetProperty("resource",out var a)?a.GetInt32():p.GetProperty("resource_major").GetInt32();
    }else{
     var p=JsonDocument.Parse(data["pack.mcmeta"]).RootElement.GetProperty("pack");
     var v=p.TryGetProperty("pack_format",out var a)?a:p.GetProperty("min_format");
     format=v.ValueKind==JsonValueKind.Array?v[0].GetInt32():v.GetInt32();
    }
   }catch{}
  }catch{Dispose();throw;}
 }
 public string Fingerprint=>Hash(string.Join("\n",ordered.OrderBy(e=>e.key,StringComparer.Ordinal).Select(e=>e.key+"|"+e.length+"|"+crc[e.index])));
 public object Info()=>new{id,path,name,format,revision,vanilla,keys=ordered.Select(e=>e.key),sizes=ordered.Select(e=>e.length),crc,data};
}

static class Writer{
 public static void Export(string dest,Pack main,Dictionary<string,Pack> packs,Dictionary<string,string> changes,string paintDir,bool folder,string meta,string icon,bool backup,bool overwrite=true,string[] folders=null){
  folders??=[];
  if(folders.Any(d=>d==null||!d.StartsWith("assets/")||!d.EndsWith('/')||!Pack.Safe(d[..^1])))throw new IOException(Ui.T("Недопустимый путь папки","Invalid folder path"));
  var sources=main.files.Keys.ToDictionary(k=>k,k=>main);
  var painted=new Dictionary<string,string>();
  foreach(var (k,id) in changes){
   if(id==null)sources.Remove(k);
   else if(id.StartsWith("paint:")){
    var file=Path.Combine(paintDir,id[6..]+(Recipe.Extension(k)));
    if(!Regex.IsMatch(id[6..],"^[a-f0-9]{32}$")||!File.Exists(file))throw new InvalidDataException(Ui.T("Не найден рисунок для ","No drawing found for ")+k);
    if(!Pack.Safe(k)||!k.StartsWith("assets/"))throw new InvalidDataException(Ui.T("Недопустимый путь: ","Invalid path: ")+k);
    sources[k]=null;painted[k]=file;
   }
   else{
    var p=packs[id];
    if(p.vanilla || !p.files.ContainsKey(k))throw new InvalidDataException(Ui.T("Не найден файл замены ","Missing replacement file ")+k);
    sources[k]=p;
   }
  }
  if(folder && sources.Keys.Distinct(StringComparer.OrdinalIgnoreCase).Count()!=sources.Count)throw new IOException(Ui.T("Имена различаются только регистром. Используйте ZIP.","Some names differ only in case. Export a ZIP instead."));
  if(folder && (Directory.Exists(dest)||File.Exists(dest)))throw new IOException(Ui.T("Укажите новое имя папки.","Choose a new folder name."));
  if(meta!=null)sources["pack.mcmeta"]=null;
  if(icon!=null)sources["pack.png"]=null;
  string tmp=dest+".tmp-"+Guid.NewGuid().ToString("N");
  void Write(string k,Stream output){
   if(sources[k]!=null)sources[k].Copy(k,output);
   else if(painted.TryGetValue(k,out var file)){using var input=File.OpenRead(file);input.CopyTo(output);}
   else if(k=="pack.mcmeta")output.Write(Encoding.UTF8.GetBytes(meta));
   else output.Write(Convert.FromBase64String(icon));
  }
  try{
   if(folder){
    Directory.CreateDirectory(tmp);
    foreach(var dir in folders)Directory.CreateDirectory(Path.Combine(tmp,dir));
    foreach(var k in sources.Keys){
     var f=Path.Combine(tmp,k);Directory.CreateDirectory(Path.GetDirectoryName(f));
     using var output=new FileStream(f,FileMode.CreateNew);
     Write(k,output);
    }
    Directory.Move(tmp,dest);
   }else{
    using(var z=ZipFile.Open(tmp,ZipArchiveMode.Create)){
     foreach(var dir in folders.Distinct())z.CreateEntry(dir);
     foreach(var k in sources.Keys){
      using var output=z.CreateEntry(k,CompressionLevel.Fastest).Open();Write(k,output);
     }
    }
    if(backup)File.Replace(tmp,dest,dest+"."+DateTime.Now.ToString("yyyyMMdd-HHmmssfff")+".bak");
    else File.Move(tmp,dest,overwrite);
   }
  }finally{if(File.Exists(tmp))File.Delete(tmp);if(Directory.Exists(tmp))Directory.Delete(tmp,true);}
 }
}




