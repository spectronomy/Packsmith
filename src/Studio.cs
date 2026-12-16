using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using J=System.Text.Json.JsonElement;

namespace Packsmith;
partial class Window {
 string RecentFile=>Path.Combine(home,"recent.json");
 string[] Recent(){
  try{return JsonSerializer.Deserialize<string[]>(File.ReadAllText(RecentFile))
   .Where(p=>Regex.IsMatch(p,@"^[A-Za-z]:[\\/].+\.packsmith$",RegexOptions.IgnoreCase)&&File.Exists(p)).Take(8).ToArray();}
  catch{return [];}
 }
 void Remember(string path){
  try{Atomic(RecentFile,JsonSerializer.Serialize(Recent().Prepend(path).Distinct(StringComparer.OrdinalIgnoreCase).Take(8)));}catch(IOException){}
 }
 Task<Dictionary<string,int[]>> Dimensions(J q)=>Task.Run(()=>{
  var output=new Dictionary<string,int[]>();
  byte[] bytes=new byte[24];
  foreach(var pair in q.GetProperty("files").EnumerateObject()){
   string k=pair.Name,id=pair.Value.GetString();
   if(!k.EndsWith(".png"))continue;
   try{
    if(packs.TryGetValue(id,out var pack)&&pack.files.TryGetValue(k,out var f)){
     lock(pack){using var input=f.Open();input.ReadExactly(bytes);}
    }else if(Regex.IsMatch(id,@"^paint:[a-f0-9]{32}$")){
     using var input=File.OpenRead(Path.Combine(home,"paint",id[6..]+".png"));input.ReadExactly(bytes);
    }else continue;
    if(BinaryPrimitives.ReadUInt32BigEndian(bytes)==0x89504E47)
     output[k]=[BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(16)),BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(20))];
   }catch(IOException){}
  }
  return output;
 });
 Recipe pendingRecipe;
 async Task<object> RecipeCommand(J q){
  var op=Str(q,"op");
  string dir=Path.Combine(home,"paint");
  if(op=="recipeRead"){
   using var d=new OpenFileDialog{Filter=Ui.T("Рецепт Packsmith|*.packsmith.json;*.json","Packsmith recipe|*.packsmith.json;*.json")};
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   pendingRecipe=await Task.Run(()=>Recipe.Read(d.FileName));
   var signatures=await Task.Run(()=>packs.Values.Where(p=>!p.vanilla).ToDictionary(p=>p.id,p=>p.Fingerprint));
   return new{pendingRecipe.sources,signatures,count=pendingRecipe.files.Count};
  }
  var list=q.GetProperty("ids").Deserialize<string[]>().Select(id=>packs[id]).ToArray();
  if(op=="recipeApply"){
   var r=pendingRecipe??throw new IOException(Ui.T("Откройте рецепт ещё раз.","Reopen the recipe."));
   return await Task.Run(()=>new{changes=r.Resolve(list,dir,false),r.meta,r.icon});
  }
  using var save=new SaveFileDialog{Filter=Ui.T("Рецепт Packsmith|*.packsmith.json","Packsmith recipe|*.packsmith.json"),FileName="recipe.packsmith.json",DefaultExt="packsmith.json"};
  if(save.ShowDialog(this)!=DialogResult.OK)return null;
  if(!save.FileName.EndsWith(".json",StringComparison.OrdinalIgnoreCase))throw new IOException(Ui.T("Выберите файл .json","Choose a .json file."));
  if(list.Any(p=>save.FileName.StartsWith(p.path+"\\",StringComparison.OrdinalIgnoreCase)))throw new IOException(Ui.T("Сохраните рецепт вне исходных паков.","Save the recipe outside the source packs."));
  return await Task.Run(()=>{
   var recipe=Recipe.Create(list,q.GetProperty("changes").Deserialize<Dictionary<string,string>>(),dir,Str(q,"meta"),Str(q,"icon"));
   var text=JsonSerializer.Serialize(recipe,new JsonSerializerOptions{WriteIndented=true,DefaultIgnoreCondition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull,Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping});
   if(Encoding.UTF8.GetByteCount(text)>Recipe.Limit)throw new IOException(Ui.T("Рецепт больше 64 МиБ.","The recipe exceeds 64 MiB."));
   Atomic(save.FileName,text);return save.FileName;
  });
 }
}

// Recipes refer to caller-supplied packs by slot. No local paths, scripts or URLs.
sealed class Recipe {
 public const int Limit=64*1024*1024;
 public record Source(string name,string hash);
 public record Change(int? source=null,bool? remove=null,J? json=null,string png=null);
 public int schema {get;set;}
 public Source[] sources {get;set;}
 public SortedDictionary<string,Change> files {get;set;}
 public string meta {get;set;}
 public string icon {get;set;}
 public static string Extension(string k)=>k.EndsWith(".json")||k.EndsWith(".mcmeta")?".json":k.EndsWith(".png")?".png":throw new IOException(Ui.T("Неподдерживаемый тип файла ","Unsupported file type ")+k);
 public static string Store(string dir,byte[] data,string ext){
  var id=Convert.ToHexString(SHA256.HashData(data))[..32].ToLowerInvariant();
  Directory.CreateDirectory(dir);
  var dest=Path.Combine(dir,id+ext);
  if(!File.Exists(dest)){
   var tmp=dest+Guid.NewGuid().ToString("N");
   try{File.WriteAllBytes(tmp,data);File.Move(tmp,dest,true);}
   finally{if(File.Exists(tmp))File.Delete(tmp);}
  }
  return id;
 }
 public static Recipe Create(Pack[] packs,Dictionary<string,string> edits,string dir,string meta,string icon){
  var r=new Recipe{schema=1,meta=meta,icon=icon,files=new(StringComparer.Ordinal),sources=packs.Select(p=>new Source(p.name,p.Fingerprint)).ToArray()};
  long size=0;
  foreach(var (k,id) in edits){
   if(id==null)r.files[k]=new(remove:true);
   else if(Regex.IsMatch(id,"^paint:[a-f0-9]{32}$")){
    var ext=Extension(k);
    var bytes=File.ReadAllBytes(Path.Combine(dir,id[6..]+ext));
    if((size+=bytes.Length)>Limit)throw new IOException(Ui.T("Слишком много локальных правок для рецепта.","Too many local edits for one recipe."));
    r.files[k]=ext==".png"?new(png:Convert.ToBase64String(bytes)):new(json:JsonSerializer.Deserialize<J>(bytes));
   }else{
    int slot=Array.FindIndex(packs,p=>p.id==id);
    if(slot<0||!packs[slot].files.ContainsKey(k))throw new IOException(Ui.T("Нет источника ","Missing source for ")+k);
    r.files[k]=new(slot);
   }
  }
  return r;
 }
 public static Recipe Read(string filename){
  if(new FileInfo(filename).Length>Limit)throw new IOException(Ui.T("Рецепт больше 64 МиБ.","The recipe exceeds 64 MiB."));
  var r=JsonSerializer.Deserialize<Recipe>(File.ReadAllText(filename));
  if(r?.schema!=1||r.files==null||r.sources is not {Length:>0 and <=256}||r.sources.Any(s=>s?.name==null||s.hash==null))
   throw new IOException(Ui.T("Неверная структура рецепта.","Invalid recipe structure."));
  return r;
 }
 public Dictionary<string,string> Resolve(Pack[] packs,string dir,bool strict){
  if(packs.Length!=sources.Length||packs.Any(p=>p.vanilla))throw new IOException(Ui.T("Укажите основу и источники в порядке из рецепта.","Specify the base and sources in recipe order."));
  if(strict)for(int i=0;i<packs.Length;i++)if(packs[i].Fingerprint!=sources[i].hash)throw new IOException(Ui.T("Другая версия пака ","Different pack version: ")+sources[i].name);
  if(meta!=null)JsonSerializer.Deserialize<J>(meta).GetProperty("pack");
  if(icon!=null)DecodePng(icon);
  var edits=new Dictionary<string,string>();
  foreach(var (k,f) in files){
   if(!Pack.Safe(k)||!k.StartsWith("assets/")||f==null||
    new[]{f.source.HasValue,f.remove==true,f.json.HasValue,f.png!=null}.Count(v=>v)!=1)throw new IOException(Ui.T("Некорректная запись ","Invalid entry: ")+k);
   if(f.remove==true)edits[k]=null;
   else if(f.source is int i){
    if(i<0||i>=packs.Length||!packs[i].files.ContainsKey(k))throw new IOException(Ui.T("Нет файла ","Missing file: ")+k);
    edits[k]=packs[i].id;
   }else{
    var ext=Extension(k);
    if((ext==".png")!=(f.png!=null))throw new IOException(Ui.T("Неверный тип файла ","Invalid file type: ")+k);
    var bytes=f.png!=null?DecodePng(f.png):JsonSerializer.SerializeToUtf8Bytes(f.json.Value);
    edits[k]="paint:"+Store(dir,bytes,ext);
   }
  }
  return edits;
 }
 static byte[] DecodePng(string b64){
  var bytes=Convert.FromBase64String(b64);
  if(bytes.Length>16777216||bytes.Length<24||BinaryPrimitives.ReadUInt64BigEndian(bytes)!=0x89504E470D0A1A0A)throw new IOException(Ui.T("Неверный PNG.","Invalid PNG."));
  return bytes;
 }
 public static bool Run(string[] args){
  if(args.Length==0||args[0] is not ("--check" or "--build" or "--help"))return false;
  AttachConsole(-1);
  var packs=new List<Pack>();
  string temp=Path.Combine(Path.GetTempPath(),"Packsmith-"+Guid.NewGuid().ToString("N"));
  try{
   bool build=args[0]=="--build";
   const string help="Packsmith --check recipe.packsmith.json base.zip [source.zip ...]\nPacksmith --build recipe.packsmith.json output.zip base.zip [source.zip ...]";
   if(args[0]=="--help"){Console.WriteLine(help);return true;}
   if(args.Length<(build?4:3))throw new IOException(help);
   var r=Read(args[1]);
   foreach(var path in args.Skip(build?3:2))packs.Add(new Pack(path));
   var changes=r.Resolve(packs.ToArray(),temp,true);
   if(build){
    var dest=Path.GetFullPath(args[2]);
    if(!dest.EndsWith(".zip",StringComparison.OrdinalIgnoreCase)||File.Exists(dest)||packs.Any(p=>dest.StartsWith(p.path+"\\",StringComparison.OrdinalIgnoreCase)))throw new IOException(Ui.T("Укажите новый ZIP вне исходников.","Choose a new ZIP outside the source packs."));
    Writer.Export(dest,packs[0],packs.DistinctBy(p=>p.id).ToDictionary(p=>p.id),changes,temp,false,r.meta,r.icon,false,false);
   }
   Console.WriteLine("OK "+changes.Count);
  }catch(Exception e){Console.Error.WriteLine(e.Message);Environment.ExitCode=1;}
  finally{
   foreach(var p in packs)p.Dispose();
   if(Directory.Exists(temp)){foreach(var f in Directory.EnumerateFiles(temp))File.Delete(f);Directory.Delete(temp);}
  }
  return true;
 }
 [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern bool AttachConsole(int id);
}
