using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Runtime.InteropServices;
using J=System.Text.Json.JsonElement;

namespace Pixlama;
static class Ui{
 public static string Language {get;set;}="en";
 public static void Load(string root){
  // until 0.8.3 Russian was the default and was not written down: whoever has already run the program keeps it
  try{var file=Path.Combine(root,"language.txt");if(File.Exists(file)?File.ReadAllText(file).Trim()=="ru":Directory.Exists(Path.Combine(root,"WebView")))Language="ru";}
  catch(IOException){}catch(UnauthorizedAccessException){}
 }
 public static string T(string ru,string en)=>Language=="en"?en:ru;
}

partial class Window:Form{
 [STAThread] static void Main(string[] args){
  AfterUpdate(args);
  MoveHome();
  Ui.Load(home);
  if(Recipe.Run(args))return;
  ApplicationConfiguration.Initialize();
  Application.Run(new Window());
 }
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int a,ref int v,int l);
 // Pixlama was called Packsmith until 0.8.0, and its data folder until 0.8.4
 static readonly string newHome=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Pixlama"),oldHome=Path.Combine(Path.GetDirectoryName(newHome),"Packsmith");
 static string home=newHome;
 static void MoveHome(){
  // a rename moves everything or nothing. Files stay busy for a moment after an update, or while an old copy is open: then work in the old folder until the next start
  for(int i=0;!Directory.Exists(newHome)&&Directory.Exists(oldHome);i++)
   try{Directory.Move(oldHome,newHome);}
   catch(Exception e) when(e is IOException||e is UnauthorizedAccessException){if(i==25){home=oldHome;return;}Thread.Sleep(200);}
  string last=Path.Combine(newHome,"last.packsmith"),auto=Path.Combine(newHome,"last.pixlama");
  try{if(File.Exists(last)&&!File.Exists(auto))File.Move(last,auto);}catch(Exception e) when(e is IOException||e is UnauthorizedAccessException){}
 }
 static string Moved(string p)=>p.StartsWith(oldHome+"\\",StringComparison.OrdinalIgnoreCase)&&!Path.Exists(p)&&Path.Exists(newHome+p[oldHome.Length..])?newHome+p[oldHome.Length..]:p;
 // projects keep full pack paths, and a pack id is the hash of its path: after the move both change
 static string Relocate(string text){
  var root=JsonNode.Parse(text);var ids=new Dictionary<string,string>();
  foreach(var w in new[]{root}.Concat(root["workspace"]?["others"]?.AsArray()??[]))
   if(w["paths"] is JsonArray paths)for(int i=0;i<paths.Count;i++){
    string p=(string)paths[i],n=Moved(p);
    if(n!=p){paths[i]=n;ids[Pack.Hash(p)]=Pack.Hash(n);}
   }
  if(ids.Count==0)return text;
  text=root.ToJsonString();
  foreach(var (a,b) in ids)text=text.Replace(a,b);
  return text;
 }
 // the page address is never shown and holds the saved settings, so it keeps the old name
 readonly string mc=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),".minecraft");
 const string origin="https://packsmith.local/";
 WebView2 web=new(){Dock=DockStyle.Fill,DefaultBackgroundColor=Color.FromArgb(22,22,22),AllowExternalDrop=true};
 CoreWebView2 core=>web.CoreWebView2;
 ConcurrentDictionary<string,Pack> packs=new();
 Dictionary<string,string> versions=new();
 Dictionary<string,int> formats=new();
 string Auto=>Path.Combine(home,File.Exists(Path.Combine(home,"last.packsmith"))&&!File.Exists(Path.Combine(home,"last.pixlama"))?"last.packsmith":"last.pixlama");
 static string Str(J j,string k)=>j.TryGetProperty(k,out var v)?v.GetString():null;
 static Stream Resource(string file)=>Assembly.GetExecutingAssembly().GetManifestResourceStream("Pixlama."+file);
 public Window(){
  Text="Pixlama"; Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  BackColor=web.DefaultBackgroundColor;MinimumSize=new(930,610); Size=new(1420,910);
  StartPosition=FormStartPosition.CenterScreen;
  WindowState=FormWindowState.Maximized;
  LoadPlace();
  Controls.Add(web);
  Shown+=Init;
  Move+=TrackPlace;Resize+=TrackPlace;
  FormClosing+=SavePlace;
  FormClosing+=FlushOnClose;
  FormClosed+=(_,_)=>{web.Dispose();foreach(var p in packs.Values)p.Dispose();};
 }
 // the window opens on the monitor, in the place and at the size it had when it was closed
 string Place=>Path.Combine(home,"window.txt");
 Rectangle normal=new(-99999,0,1420,910); // off screen until the window has been unmaximized
 bool maximized=true;
 static bool Reachable(Rectangle r,Screen s)=>s.WorkingArea.Contains(r.X+r.Width/2,r.Y+15); // the title bar can be grabbed
 void LoadPlace(){
  try{
   var n=File.ReadAllText(Place).Split(' ').Select(int.Parse).ToArray();
   var r=new Rectangle(n[0],n[1],n[2],n[3]);
   if(!Screen.AllScreens.Any(s=>Reachable(r,s)))return; // that monitor is gone
   StartPosition=FormStartPosition.Manual;Bounds=normal=r;
   if(n[4]==0){maximized=false;WindowState=FormWindowState.Normal;}
  }catch(Exception e) when(e is IOException||e is UnauthorizedAccessException||e is FormatException||e is OverflowException||e is IndexOutOfRangeException){}
 }
 void TrackPlace(object sender,EventArgs e){
  if(WindowState==FormWindowState.Minimized)return;
  maximized=WindowState==FormWindowState.Maximized;
  if(!maximized)normal=Bounds;
 }
 void SavePlace(object sender,FormClosingEventArgs e){
  var s=Screen.FromControl(this);var r=normal;var w=s.WorkingArea;
  // dragged to another monitor and maximized there: the normal place is still on the first one
  if(!Reachable(r,s))r.Location=new(w.X+Math.Max(0,(w.Width-r.Width)/2),w.Y+Math.Max(0,(w.Height-r.Height)/2));
  try{Atomic(Place,$"{r.X} {r.Y} {r.Width} {r.Height} {(maximized?1:0)}");}catch(Exception ex) when(ex is IOException||ex is UnauthorizedAccessException){}
 }
 bool closing,flushed;
 async void FlushOnClose(object sender,FormClosingEventArgs e){
  if(flushed||web.CoreWebView2==null||e.CloseReason!=CloseReason.UserClosing)return;
  e.Cancel=true;
  if(closing)return;
  closing=true;
  try{
   var json=await core.ExecuteScriptAsync("window.pendingWorkspace?.()").WaitAsync(TimeSpan.FromSeconds(4));
   if(json.StartsWith("{"))Atomic(Auto,json);
  }catch(Exception ex){
   if(MessageBox.Show(this,Ui.T("Не удалось обновить автосохранение. Закрыть программу?\n","Could not update the autosave. Close Pixlama?\n")+ex.Message,"Pixlama",MessageBoxButtons.YesNo,MessageBoxIcon.Warning)!=DialogResult.Yes){closing=false;return;}
  }
  flushed=true;BeginInvoke(new Action(Close));
 }
 async void Init(object sender,EventArgs args){
  try{
   int yes=1,caption=0x161616;DwmSetWindowAttribute(Handle,20,ref yes,4);DwmSetWindowAttribute(Handle,35,ref caption,4);
   Directory.CreateDirectory(home);
   if(!File.Exists(Path.Combine(home,"language.txt")))Atomic(Path.Combine(home,"language.txt"),Ui.Language);
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"WebView"));
   await web.EnsureCoreWebView2Async(env);
   core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.IsStatusBarEnabled=false;
   core.Settings.AreBrowserAcceleratorKeysEnabled=false;core.Settings.IsZoomControlEnabled=false;
   core.Settings.AreDevToolsEnabled=false;
   core.NavigationStarting+=(_,e)=>e.Cancel=e.Uri!=origin;
   core.NewWindowRequested+=(_,e)=>e.Handled=true;
   core.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
   core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
   core.WebResourceRequested+=(_,e)=>{
    Stream stream=null;string mime="image/png";
    var url=e.Request.Uri;
    if(url.StartsWith(origin)){
     var f=url.Substring(origin.Length);
     if((f.StartsWith("geist-")||f.StartsWith("pixelify-sans-")||f.StartsWith("unbounded-")) && f.EndsWith(".woff2")){
      stream=Resource(f);mime="font/woff2";
     }else if(Regex.IsMatch(f,@"^skin-\d\.png$")){
      stream=Resource(f);
     }else if(f.StartsWith("paint/")){
      var name=f[6..];if(Regex.IsMatch(name,"^[a-f0-9]{32}\\.(png|json)$")&&File.Exists(Path.Combine(home,"paint",name))){stream=new MemoryStream(File.ReadAllBytes(Path.Combine(home,"paint",name)));if(name.EndsWith(".json"))mime="application/json";}
     }else if(f=="" || f=="bundle.js" || f=="style.css"){
      stream=Resource(f==""?"index.html":f);
      mime=f==""?"text/html; charset=utf-8":f=="style.css"?"text/css":"application/javascript";
     }else{
      var a=f.Split('/');
      if(a.Length==3 && a[0]=="png" && packs.TryGetValue(a[1],out var pack) && int.TryParse(a[2],out int i) && i>=0 && i<pack.ordered.Count){
       var file=pack.ordered[i];
       if(file.key.EndsWith(".png",StringComparison.OrdinalIgnoreCase))try{stream=new MemoryStream(pack.Read(file));}catch{}
      }
     }
    }
    e.Response=env.CreateWebResourceResponse(stream,stream==null?404:200,stream==null?"Missing":"OK","Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
   };
   core.WebMessageReceived+=async (_,e)=>{
    if(e.Source!=origin)return;
    var request=JsonDocument.Parse(e.WebMessageAsJson).RootElement;
    var seq=request.GetProperty("seq").GetInt32();
    try{
     var value=await Command(request,e);
     var result=await Task.Run(()=>JsonSerializer.Serialize(new{seq,value}));
     if(!IsDisposed)core.PostWebMessageAsJson(result);
    }catch(Exception ex){if(!IsDisposed)core.PostWebMessageAsJson(JsonSerializer.Serialize(new{seq,error=ex.Message}));}
   };
   core.Navigate(origin);
  }catch(Exception ex){MessageBox.Show(Ui.T("Ошибка запуска Pixlama. Проверьте Microsoft Edge WebView2 Runtime.\n","Could not start Pixlama. Check the Microsoft Edge WebView2 Runtime.\n")+ex.Message);Close();}
 }
 string Lang(string v){
  try{
   var id=JsonDocument.Parse(File.ReadAllText(Path.Combine(mc,"versions",v,v+".json"))).RootElement.GetProperty("assets").GetString();
   if(!Regex.IsMatch(id,@"^[a-zA-Z0-9._-]+$"))return null;
   var hash=JsonDocument.Parse(File.ReadAllText(Path.Combine(mc,"assets","indexes",id+".json"))).RootElement.GetProperty("objects").GetProperty("minecraft/lang/ru_ru.json").GetProperty("hash").GetString();
   if(Regex.IsMatch(hash,"^[a-f0-9]{40}$"))return File.ReadAllText(Path.Combine(mc,"assets","objects",hash[..2],hash));
  }catch{}return null;
 }
 void GetVersions(){
  var dir=Path.Combine(mc,"versions");
  if(Directory.Exists(dir))foreach(var d in Directory.EnumerateDirectories(dir)){
   string v=Path.GetFileName(d),p=Path.Combine(d,v+".jar");
   if(Regex.IsMatch(v,@"^\d+\.\d+(\.\d+)?$")&&File.Exists(p)){
    versions[v]=p;
    try{
     using var zip=System.IO.Compression.ZipFile.OpenRead(p);
     using var file=zip.GetEntry("version.json").Open();
     var ver=JsonDocument.Parse(file).RootElement.GetProperty("pack_version");
     formats[v]=(ver.TryGetProperty("resource",out var fmt)?fmt:ver.GetProperty("resource_major")).GetInt32();
    }catch{}
   }
  }
 }
 Pack LoadPack(string p,bool game=false){
  var key=Pack.Hash(Path.GetFullPath(p));
  return packs.GetOrAdd(key,_=>new Pack(p,game));
 }
 async Task<object> Import(string[] paths){
  return await Task.Run(()=>{
   var results=new List<object>();var errors=new List<string>();
   foreach(var p in paths)try{
    if(!Directory.Exists(p)&&!p.EndsWith(".zip",StringComparison.OrdinalIgnoreCase))throw new IOException(Ui.T("Выберите ZIP или папку.","Select a ZIP or folder."));
    results.Add(LoadPack(p).Info());
   }catch(Exception ex){errors.Add(Path.GetFileName(p)+" — "+ex.Message);}
   return new{results,errors};
  });
 }
 static void Atomic(string dest,string content){
  var tmp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{File.WriteAllText(tmp,content);File.Move(tmp,dest,true);}finally{if(File.Exists(tmp))File.Delete(tmp);}
 }
 string projectParent;
 async Task<object> Command(J q,CoreWebView2WebMessageReceivedEventArgs ev){
  string op=Str(q,"op"),rp=Path.Combine(mc,"resourcepacks");
  switch(op){
  case "recipeSave":case "recipeRead":case "recipeApply":return await RecipeCommand(q);
  case "dimensions":return await Dimensions(q);
  case "chooseParent":{
   using var d=new FolderBrowserDialog{Description=Ui.T("Где создать папку нового пака?","Where should the new pack folder be created?"),UseDescriptionForTitle=true};
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   return projectParent=d.SelectedPath;
  }
  case "template":{
   var name=Str(q,"name")??"";
   if(!Pack.Safe(name)||name.Contains('/')||name.Length>130)throw new IOException(Ui.T("Укажите допустимое имя.","Enter a valid name."));
   var parent=Str(q,"parent");
   if(!string.IsNullOrEmpty(parent)&&parent!=projectParent)throw new IOException(Ui.T("Выберите папку заново.","Choose the folder again."));
   if(string.IsNullOrEmpty(parent))parent=Path.Combine(home,"Templates",Guid.NewGuid().ToString("N"));
   var dest=Path.Combine(parent,name);
   if(packs.Values.Any(p=>dest.StartsWith(p.path+"\\",StringComparison.OrdinalIgnoreCase)))throw new IOException(Ui.T("Выберите место вне исходных паков.","Choose a location outside the source packs."));
   if(Directory.Exists(dest)||File.Exists(dest))throw new IOException(Ui.T("Такой путь уже существует","This path already exists"));
   var meta=q.GetProperty("meta").GetRawText();
   var icon=Str(q,"icon");
   var stage=Path.Combine(parent,".pixlama-"+Guid.NewGuid().ToString("N"));
   Directory.CreateDirectory(stage);
   try{
    File.WriteAllText(Path.Combine(stage,"pack.mcmeta"),meta);
    if(icon!=null)File.WriteAllBytes(Path.Combine(stage,"pack.png"),Convert.FromBase64String(icon));
    Directory.Move(stage,dest);
   }finally{
    if(Directory.Exists(stage)){
     File.Delete(Path.Combine(stage,"pack.mcmeta"));File.Delete(Path.Combine(stage,"pack.png"));Directory.Delete(stage);
    }
   }
   return await Import([dest]);
  }
  case "importImage":{
   using var d=new OpenFileDialog{Filter="PNG|*.png"};
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   if(new FileInfo(d.FileName).Length>16777216)throw new IOException(Ui.T("PNG больше 16 МБ","PNG exceeds 16 MB"));
   var bytes=await File.ReadAllBytesAsync(d.FileName);
   using var stream=new MemoryStream(bytes);
   using var img=Image.FromStream(stream);
   if(img.RawFormat.Guid!=System.Drawing.Imaging.ImageFormat.Png.Guid||(long)img.Width*img.Height>1048576)
    throw new IOException(Ui.T("Нужен PNG до 1 048 576 пикселей","Choose a PNG with up to 1,048,576 pixels"));
   return new{id=Recipe.Store(Path.Combine(home,"paint"),bytes,".png"),name=Path.GetFileNameWithoutExtension(d.FileName),width=img.Width,height=img.Height};
  }
  case "recents":return Recent();
  case "onlineGames":return (await Api("tag/game_version")).EnumerateArray().Where(o=>Str(o,"version_type")=="release").Select(o=>Str(o,"version")).Take(110).ToArray();
  case "onlineSearch":return await Search(q);
  case "onlineFiles":return await Releases(q);
  case "remoteIcon":return await RemoteIcon(Str(q,"url"));
  case "download":return await Fetch(Str(q,"sha"));
  case "cancelDownload":transfer?.Cancel();return true;
  case "curseforge":return await BrowseCurse();
  case "saved":return Saved();
  case "showDownloads":
   Directory.CreateDirectory(Downloads);Process.Start(new ProcessStartInfo("explorer.exe"){ArgumentList={Downloads}});return true;
  case "fromDownloads":{
   var names=q.GetProperty("names").Deserialize<string[]>();var existing=Saved();
   return await Import(names.Where(n=>existing.Contains(n)).Select(n=>Path.Combine(Downloads,n)).ToArray());
  }
  case "remoteVersions":return await RemoteVersions();
  case "checkUpdate":return await CheckUpdate();
  case "installUpdate":return await InstallUpdate();
  case "language":{
   var language=Str(q,"language");
   if(language is not ("ru" or "en"))throw new ArgumentException(nameof(language));
   Atomic(Path.Combine(home,"language.txt"),language);
   Ui.Language=language;
   return language;
  }
  case "init":
   await Task.Run(()=>{GetVersions();ScanClients();});
   return new{app=Current.ToString(),language=Ui.Language,updated=justUpdated,formats,versions=versions.Keys.OrderByDescending(x=>Version.Parse(x)),last=File.Exists(Auto),local=Directory.Exists(rp)?Directory.EnumerateFileSystemEntries(rp).Where(p=>p.EndsWith(".zip",StringComparison.OrdinalIgnoreCase)||File.Exists(Path.Combine(p,"pack.mcmeta"))).Select(Path.GetFileName).Order().ToArray():[]};
  case "game":{
   string v=Str(q,"version");
   if(!versions.ContainsKey(v)&&IsRelease(v))await DownloadClient(v);
   if(!versions.TryGetValue(v,out var jar))return null;
   return await Task.Run(()=>{
    var g=LoadPack(jar,true);return new{pack=g.Info(),ru=Lang(v)??versions.Keys.OrderByDescending(x=>Version.TryParse(x,out var version)?version:new Version()).Select(Lang).FirstOrDefault(t=>t!=null)};
   });
  }
  case "covers":{
   var names=q.GetProperty("names").Deserialize<string[]>();
   return await Task.Run(()=>names.Select(name=>{
    if(name!=Path.GetFileName(name)||!Pack.Safe(name))return null;
    string path=Path.Combine(rp,name);
    try{
     if(Directory.Exists(path)){
      var icon=new FileInfo(Path.Combine(path,"pack.png"));
      if(icon.Exists && icon.Length<1048576 && !icon.Attributes.HasFlag(FileAttributes.ReparsePoint))
       return Convert.ToBase64String(File.ReadAllBytes(icon.FullName));
     }else if(name.EndsWith(".zip",StringComparison.OrdinalIgnoreCase)){
      using var archive=System.IO.Compression.ZipFile.OpenRead(path);
      var entry=archive.GetEntry("pack.png")??archive.Entries.FirstOrDefault(e=>e.FullName.EndsWith("/pack.png")&&e.FullName.Count(c=>c=='/')==1);
      if(entry!=null && entry.Length>0 && entry.Length<1048576){
       using var input=entry.Open();var b=new byte[(int)entry.Length];input.ReadExactly(b);
       return Convert.ToBase64String(b);
      }
     }
    }catch{}
    return null;
   }).ToArray());
  }
  case "local":{
   var names=q.GetProperty("names").Deserialize<string[]>();
   return await Import(names.Where(n=>n==Path.GetFileName(n)&&Pack.Safe(n)).Select(n=>Path.Combine(rp,n)).ToArray());
  }
  case "drop":return await Import(ev.AdditionalObjects.OfType<CoreWebView2File>().Select(x=>x.Path).ToArray());
  case "folder":{
   using var d=new FolderBrowserDialog{Description=Ui.T("Выберите папки ресурс-паков","Select resource pack folders"),UseDescriptionForTitle=true,InitialDirectory=rp};
   return d.ShowDialog(this)==DialogResult.OK?await Import([d.SelectedPath]):null;
  }
  case "zip":{
   using var d=new OpenFileDialog{Filter=Ui.T("Ресурс-пак (*.zip)|*.zip","Resource pack (*.zip)|*.zip"),InitialDirectory=rp,Multiselect=true};
   return d.ShowDialog(this)==DialogResult.OK?await Import(d.FileNames):null;
  }
  case "jar":{
   using var d=new OpenFileDialog{Filter=Ui.T("Клиент Java (*.jar)|*.jar","Java client (*.jar)|*.jar")};
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   var p=await Task.Run(()=>LoadPack(d.FileName,true));versions[p.name]=p.path;return new{pack=p.Info(),ru=Lang(p.name)};
  }
  case "release":{
   if(packs.TryRemove(Str(q,"id"),out var p))lock(p)p.Dispose();return true;
  }
  case "reveal":{
   var rid=Str(q,"id")??"";
   if(rid.StartsWith("paint:")&&Regex.IsMatch(rid[6..],"^[a-f0-9]{32}$")){var pf=Path.Combine(home,"paint",rid[6..]+".png");if(!File.Exists(pf))pf=Path.ChangeExtension(pf,".json");Process.Start("explorer.exe","/select,\""+pf+"\"");return true;}
   var p=packs[rid];string file=p.path;
   if(p.files.TryGetValue(Str(q,"key")??"",out var f)&&f.disk!=null)file=f.disk;
   Process.Start("explorer.exe","/select,\""+file+"\"");return true;
  }
  case "backupSession":{
   string backup=Path.Combine(home,"recovery-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".pixlama");
   File.Copy(Auto,backup);return backup;
  }
  case "save":case "auto":{
   string dest=Auto;
   if(op=="save"){
    using var d=new SaveFileDialog{Filter="Pixlama|*.pixlama",DefaultExt="pixlama",FileName=Ui.T("Мой проект.pixlama","My project.pixlama")};
    if(d.ShowDialog(this)!=DialogResult.OK)return null;dest=d.FileName;
    if(!dest.EndsWith(".pixlama",StringComparison.OrdinalIgnoreCase))throw new IOException(Ui.T("Нужно расширение .pixlama","The .pixlama extension is required."));
   }
   Atomic(dest,q.GetProperty("project").GetRawText());if(op=="save")Remember(dest);return dest;
  }
  case "load":case "resume":case "recent":{
   string src=Auto;
   if(op=="load"){
    using var d=new OpenFileDialog{Filter="Pixlama|*.pixlama;*.packsmith"};
    if(d.ShowDialog(this)!=DialogResult.OK)return null;src=d.FileName;
   }
   if(op=="recent")src=Recent().First(p=>p==Str(q,"path"));
   var state=JsonDocument.Parse(Relocate(File.ReadAllText(src))).RootElement;
   var paths=state.GetProperty("paths").Deserialize<string[]>();
   bool session=q.TryGetProperty("session",out var restore)&&restore.ValueKind==JsonValueKind.True;
   if(session&&state.TryGetProperty("workspace",out var workspace)){
    paths=paths.Concat(workspace.GetProperty("others").EnumerateArray().SelectMany(w=>w.GetProperty("paths").Deserialize<string[]>())).Distinct().ToArray();
   }
   if(paths.Any(p=>!Regex.IsMatch(p,@"^[a-zA-Z]:[\\/]")))throw new IOException(Ui.T("Проект должен ссылаться на локальные паки.","Projects must reference local packs."));
   var payload=await Import(paths);
   if(op!="resume")Remember(src);
   return new{state,payload,session};
  }
  case "icon":{
   using var d=new OpenFileDialog{Filter="PNG|*.png"};
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   if(new FileInfo(d.FileName).Length>4194304)throw new IOException(Ui.T("Значок больше 4 МБ","The icon exceeds 4 MB."));
   using var img=Image.FromFile(d.FileName);
   if(img.Width!=img.Height)throw new IOException(Ui.T("Нужен квадратный значок.","The icon must be square."));
   using var data=new MemoryStream();img.Save(data,System.Drawing.Imaging.ImageFormat.Png);return Convert.ToBase64String(data.ToArray());
  }
  case "export":{
   var main=packs[Str(q,"main")];if(main.vanilla)throw new IOException();
   string mode=Str(q,"mode"),name=Str(q,"name"),dest;
   bool folder=mode=="folder",backup=mode=="write";
   if(!Pack.Safe(name)||name.Contains('/'))throw new IOException(Ui.T("Укажите допустимое имя.","Enter a valid name."));
   if(backup){
    if(Directory.Exists(main.path)||MessageBox.Show(this,Ui.T("Заменить архив ","Replace archive ")+main.path+Ui.T("?\nРядом будет создана резервная копия .bak. После этого проект закроется.","?\nA .bak backup will be created alongside it. The project will then close."),Ui.T("Запись в основной ZIP","Write to base ZIP"),MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return null;
    dest=main.path;
   }else if(folder){
    using var d=new FolderBrowserDialog{Description=Ui.T("Где создать папку «"+name+"»?","Choose a location for “"+name+"”"),UseDescriptionForTitle=true};
    if(d.ShowDialog(this)!=DialogResult.OK)return null;dest=Path.Combine(d.SelectedPath,name);
   }else{
    using var d=new SaveFileDialog{Filter="ZIP|*.zip",FileName=name+".zip",DefaultExt="zip"};
    if(d.ShowDialog(this)!=DialogResult.OK)return null;dest=d.FileName;
    if(!dest.EndsWith(".zip",StringComparison.OrdinalIgnoreCase))throw new IOException(Ui.T("Нужно расширение .zip","The .zip extension is required."));
   }
   if(!backup && packs.Values.Any(p=>string.Equals(dest,p.path,StringComparison.OrdinalIgnoreCase)||dest.StartsWith(p.path+"\\",StringComparison.OrdinalIgnoreCase)))throw new IOException(Ui.T("Выберите место вне исходных паков.","Choose a location outside the source packs."));
   var changes=q.GetProperty("changes").Deserialize<Dictionary<string,string>>();
   var dirs=q.TryGetProperty("folders",out var folders)?folders.Deserialize<string[]>():null;
   var snapshot=new Dictionary<string,Pack>(packs);
   await Task.Run(()=>Writer.Export(dest,main,snapshot,changes,Path.Combine(home,"paint"),folder,Str(q,"meta"),Str(q,"icon"),backup,folders:dirs));
   if(backup){
    flushed=true;
    if(q.TryGetProperty("remaining",out var rest)&&rest.ValueKind==JsonValueKind.Object)Atomic(Auto,rest.GetRawText());
    else if(File.Exists(Auto))File.Delete(Auto);
    BeginInvoke(()=>Close());
   }
   return dest;
  }
  case "paint":{
   // painted textures are content-addressed files, so undo/redo and saved projects only keep the id
   // generated models (smart texture transfer) share the store as .json
   var json=Str(q,"json");
   if(json!=null){
    if(json.Length>1048576)throw new IOException(Ui.T("Модель слишком большая.","The model is too large."));
    using(JsonDocument.Parse(json)){}
    return await Task.Run(()=>Recipe.Store(Path.Combine(home,"paint"),System.Text.Encoding.UTF8.GetBytes(json),".json"));
   }
   var png=Convert.FromBase64String(Str(q,"png")??"");
   if(png.Length<8||png.Length>16777216||png[0]!=0x89||png[1]!=(byte)'P')throw new IOException(Ui.T("Не удалось сохранить рисунок.","Could not save the image."));
   return await Task.Run(()=>Recipe.Store(Path.Combine(home,"paint"),png,".png"));
  }
  case "mcfont":{
   // the bitmap font sheets of the newest installed client; the page builds the font from them
   var v=versions.Keys.Where(formats.ContainsKey).OrderByDescending(x=>Version.Parse(x)).FirstOrDefault();
   if(v==null)return null;
   return await Task.Run(()=>{
    using var zip=System.IO.Compression.ZipFile.OpenRead(versions[v]);
    string Text(string k){var e=zip.GetEntry(k);if(e==null||e.Length>1048576)return null;using var r=new StreamReader(e.Open());return r.ReadToEnd();}
    var json=Text("assets/minecraft/font/include/default.json")??Text("assets/minecraft/font/default.json");
    if(json==null)return null;
    var list=new List<object>();
    foreach(var p in JsonDocument.Parse(json).RootElement.GetProperty("providers").EnumerateArray()){
     var m=Regex.Match(Str(p,"type")=="bitmap"?Str(p,"file")??"":"",@"^(minecraft:)?(font/[a-z0-9_]+\.png)$");
     var e=m.Success?zip.GetEntry("assets/minecraft/textures/"+m.Groups[2].Value):null;
     if(e==null||e.Length>4194304||list.Count>=8)continue;
     using var data=new MemoryStream();using(var input=e.Open())input.CopyTo(data);
     list.Add(new{chars=p.GetProperty("chars"),ascent=p.GetProperty("ascent").GetInt32(),height=p.TryGetProperty("height",out var h)?h.GetInt32():8,png=Convert.ToBase64String(data.ToArray())});
    }
    return (object)new{version=v,providers=list};
   });
  }
  case "document":{
   var file=Str(q,"key")??"";
   if(!file.StartsWith("assets/")||!(file.EndsWith(".json")||file.EndsWith(".mcmeta")))throw new IOException(Ui.T("Ожидается JSON.","Expected JSON."));
   var pack=packs[Str(q,"id")];
   return await Task.Run(()=>System.Text.Encoding.UTF8.GetString(pack.Read(pack.files[file],4194304)).TrimStart('\uFEFF'));
  }
  case "pasteText":return Clipboard.GetText(TextDataFormat.UnicodeText);
  case "copy":Clipboard.SetText(Str(q,"text"));return true;
  case "chrome":{
   // title bar follows the UI theme; colour comes from the page, so accept only #rrggbb
   var hex=Str(q,"color")??"";if(!Regex.IsMatch(hex,"^#[0-9a-fA-F]{6}$"))return false;
   var c=ColorTranslator.FromHtml(hex);int dark=q.TryGetProperty("dark",out var d)&&d.GetBoolean()?1:0,caption=c.B<<16|c.G<<8|c.R;
   DwmSetWindowAttribute(Handle,20,ref dark,4);DwmSetWindowAttribute(Handle,35,ref caption,4);web.DefaultBackgroundColor=c;return true;
  }
  case "credits":return new StreamReader(Resource("credits.txt")).ReadToEnd();
  case "full":
   if(FormBorderStyle==FormBorderStyle.None){FormBorderStyle=FormBorderStyle.Sizable;WindowState=FormWindowState.Maximized;}
   else{WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;WindowState=FormWindowState.Maximized;}
   return true;

  }
  return null;
 }
}







