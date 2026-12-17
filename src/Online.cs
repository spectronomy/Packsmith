using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using J=System.Text.Json.JsonElement;

namespace Packsmith;
partial class Window {
 const long MaxDownload=512L*1024*1024;
 static readonly HttpClient net=new(new HttpClientHandler{AllowAutoRedirect=false,AutomaticDecompression=DecompressionMethods.All}){
  Timeout=TimeSpan.FromSeconds(35),DefaultRequestHeaders={{"User-Agent","Packsmith/"+Current+" (Windows desktop; Minecraft Java resource pack editor)"}}
 };
 string LibraryPath=>Path.Combine(home,"Downloads");
 string Downloads {get{

 return LibraryPath;

 }}
 record Offer(string filename,string url,string sha,long size);
 readonly Dictionary<string,Offer> offers=new();
 CancellationTokenSource transfer;
 static bool Cdn(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var uri)&&uri.Scheme=="https"&&uri.IsDefaultPort&&uri.Host=="cdn.modrinth.com"&&uri.AbsolutePath.StartsWith("/data/");
 static string Param(string x)=>Uri.EscapeDataString(x??"");
 static async Task<J> Api(string query){
  using var reply=await net.GetAsync("https://api.modrinth.com/v2/"+query);
  if(reply.StatusCode==HttpStatusCode.TooManyRequests)throw new IOException(Ui.T("Слишком много запросов. Повторите через минуту.","Too many requests. Try again in a minute."));
  if(!reply.IsSuccessStatusCode)throw new IOException(Ui.T("Modrinth вернул ошибку ","Modrinth returned error ")+(int)reply.StatusCode+Ui.T(". Повторите позже.",". Try again later."));
  using var stream=await reply.Content.ReadAsStreamAsync();
  using var doc=await JsonDocument.ParseAsync(stream);return doc.RootElement.Clone();
 }
 static async Task<object> Search(J q){
  var filters=new List<string[]>{new[]{"project_type:resourcepack"}};
  string game=Str(q,"game"),tag=Str(q,"tag"),sort=Str(q,"sort");
  if(!string.IsNullOrEmpty(game))filters.Add(["versions:"+game]);
  if(!string.IsNullOrEmpty(tag))filters.Add(["categories:"+tag]);
  var r=await Api("search?limit=15&offset="+Math.Max(0,q.GetProperty("offset").GetInt32())+"&query="+Param(Str(q,"query"))+"&index="+Param(sort)+"&facets="+Param(JsonSerializer.Serialize(filters)));
  return new{total=r.GetProperty("total_hits").GetInt32(),rows=r.GetProperty("hits").EnumerateArray().Select(p=>new{
   id=Str(p,"project_id"),title=Str(p,"title"),author=Str(p,"author"),desc=Str(p,"description"),image=Str(p,"icon_url"),downloads=p.GetProperty("downloads").GetInt64(),license=Str(p,"license")
  }).ToArray()};
 }
 async Task<object> Releases(J q){
  string id=Str(q,"project"),game=Str(q,"game");
  if(!Regex.IsMatch(id,"^[a-zA-Z0-9_-]+$"))throw new IOException(Ui.T("Некорректный проект.","Invalid project."));
  var raw=await Api("project/"+id+"/version"+(string.IsNullOrEmpty(game)?"":"?game_versions="+Param(JsonSerializer.Serialize(new[]{game}))));
  var files=new List<object>();
  foreach(var v in raw.EnumerateArray()){
   foreach(var f in v.GetProperty("files").EnumerateArray().OrderByDescending(f=>f.GetProperty("primary").GetBoolean())){
    string name=Str(f,"filename"),url=Str(f,"url"),sha=Str(f.GetProperty("hashes"),"sha512");
    if(!name.EndsWith(".zip",StringComparison.OrdinalIgnoreCase)||!Cdn(url)||sha?.Length!=128)continue;
    long size=f.GetProperty("size").GetInt64();
    offers[sha]=new(name,url,sha,size);
    files.Add(new{sha,name,size,type=Str(v,"version_type"),date=Str(v,"date_published"),games=v.GetProperty("game_versions")});
   }
  }
  return files;
 }
 static async Task<object> RemoteIcon(string url){
  if(!Cdn(url))return null;
  try{
   using var r=await net.GetAsync(url,HttpCompletionOption.ResponseHeadersRead);
   var m=r.Content.Headers.ContentType?.MediaType;
   if(!r.IsSuccessStatusCode||m is not ("image/webp" or "image/jpeg" or "image/png" or "image/gif"))return null;
   await r.Content.LoadIntoBufferAsync(1024*1024);
   return "data:"+m+";base64,"+Convert.ToBase64String(await r.Content.ReadAsByteArrayAsync());
  }catch{return null;}
 }
 void Progress(long done,long total){
  if(!IsDisposed)core.PostWebMessageAsJson(JsonSerializer.Serialize(new{transfer=true,done,total}));
 }
 static string Basename(string file){
  var s=Path.GetFileNameWithoutExtension(file);
  foreach(char c in Path.GetInvalidFileNameChars())s=s.Replace(c,'_');
  s=s.Trim().TrimEnd('.');
  if(s.Length>122)s=s[..122];
  return Pack.Safe(s)?s:"Packsmith";
 }
 string[] Saved()=>Directory.Exists(Downloads)?new DirectoryInfo(Downloads).EnumerateFiles("*.zip").Where(f=>!f.Attributes.HasFlag(FileAttributes.ReparsePoint)).OrderByDescending(f=>f.LastWriteTimeUtc).Select(f=>f.Name).ToArray():[];
 async Task<string> AcceptZip(string tmp,string name,string expected=null){
  return await Task.Run(()=>{
   if(new FileInfo(tmp).Length>MaxDownload)throw new IOException(Ui.T("Максимальный размер — 512 МБ.","Maximum size is 512 MB."));
   static string Digest(string f){using var s=File.OpenRead(f);return Convert.ToHexString(SHA512.HashData(s));}
   string hash=Digest(tmp);
   if(expected!=null&&!hash.Equals(expected,StringComparison.OrdinalIgnoreCase))throw new IOException(Ui.T("Контрольная сумма не совпала. Загрузите файл заново.","Checksum mismatch. Download the file again."));
   using(var p=new Pack(tmp)){
    if(!p.files.ContainsKey("pack.mcmeta")||!p.files.Keys.Any(k=>k.StartsWith("assets/")))throw new InvalidDataException(Ui.T("В ZIP нет ресурс-пака Java.","The ZIP does not contain a Java resource pack."));
    if(p.files.Keys.Any(k=>Regex.IsMatch(k,@"\.(exe|com|bat|cmd|scr|lnk|jar|dll|ps1|msi|vbs|hta|url|pif)$",RegexOptions.IgnoreCase)))throw new InvalidDataException(Ui.T("Архив содержит исполняемые файлы.","The archive contains executable files."));
   }
   string stem=Basename(name);
   for(int i=1;i<1000;i++){
    string filename=stem+(i==1?"":" ("+i+")")+".zip",dest=Path.Combine(Downloads,filename);
    if(File.Exists(dest)){if(Digest(dest)==hash)return filename;continue;}
    File.Move(tmp,dest);return filename;
   }
   throw new IOException(Ui.T("Не удалось выбрать имя архива.","Could not choose an archive name."));
  });
 }
 async Task<string> Fetch(string hash){
  if(!offers.TryGetValue(hash,out var file)||!Cdn(file.url))throw new IOException(Ui.T("Обновите список версий.","Refresh the version list."));
  if(file.size>MaxDownload)throw new IOException(Ui.T("Максимальный размер — 512 МБ.","Maximum size is 512 MB."));
  if(transfer!=null)throw new IOException(Ui.T("Дождитесь завершения загрузки.","Wait for the download to finish."));
  Directory.CreateDirectory(Downloads);
  string tmp=Path.Combine(Downloads,Guid.NewGuid()+".partial");
  using var cancel=new CancellationTokenSource(TimeSpan.FromMinutes(8));transfer=cancel;
  var token=cancel.Token;
  try{
   using var reply=await net.GetAsync(file.url,HttpCompletionOption.ResponseHeadersRead,token);
   reply.EnsureSuccessStatusCode();
   using(var input=await reply.Content.ReadAsStreamAsync(token))
   using(var output=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536,true)){
    byte[] buf=new byte[65536];long done=0,last=0;
    while(true){
     int n=await input.ReadAsync(buf,token);if(n==0)break;
     if((done+=n)>MaxDownload||done>file.size)throw new IOException(Ui.T("Размер загрузки отличается от заявленного.","The download size differs from the expected size."));
     await output.WriteAsync(buf.AsMemory(0,n),token);
     if(Environment.TickCount64-last>125||done==file.size){Progress(done,file.size);last=Environment.TickCount64;}
    }
    if(done!=file.size)throw new IOException(Ui.T("Соединение прервано. Повторите загрузку.","Connection lost. Try downloading again."));
   }
   token.ThrowIfCancellationRequested();
   return await AcceptZip(tmp,file.filename,hash);
  }catch(OperationCanceledException){throw new IOException(Ui.T("Загрузка отменена или истекло время ожидания.","Download canceled or timed out."));}
  finally{transfer=null;if(File.Exists(tmp))File.Delete(tmp);}
 }
 async Task<string> BrowseCurse(){
  Directory.CreateDirectory(Downloads);
  using var form=new Form{Text="CurseForge  ·  Packsmith",Icon=Icon,Size=new Size(1190,810),StartPosition=FormStartPosition.CenterParent,BackColor=Color.FromArgb(25,25,25),MinimumSize=new(780,500)};
  using var page=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=form.BackColor,AllowExternalDrop=false};
  var bar=new FlowLayoutPanel{Height=48,Dock=DockStyle.Top,Padding=new Padding(8,4,0,0),WrapContents=false};
  Button MakeButton(string t){
   var b=new Button{Text=t,AutoSize=true,FlatStyle=FlatStyle.Flat,ForeColor=Color.WhiteSmoke,BackColor=Color.FromArgb(42,42,42),Height=32};
   b.FlatAppearance.BorderSize=0;bar.Controls.Add(b);return b;
  }
  var back=MakeButton(Ui.T("Назад","Back"));var catalog=MakeButton(Ui.T("Каталог","Catalog"));var retry=MakeButton(Ui.T("Обновить","Refresh"));var close=MakeButton(Ui.T("Закрыть","Close"));
  var hint=Ui.T("На странице пака выберите Download и ZIP для Java.","On the pack page, select Download and choose a Java ZIP.");
  var status=new Label{Text=hint,ForeColor=Color.Gainsboro,AutoSize=true,Margin=new Padding(12,11,0,0)};
  bar.Controls.Add(status);form.Controls.Add(page);form.Controls.Add(bar);
  const string start="https://www.curseforge.com/minecraft/texture-packs";
  static bool Allowed(string address)=>Uri.TryCreate(address,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&(u.Host=="curseforge.com"||u.Host.EndsWith(".curseforge.com")||u.Host.EndsWith(".forgecdn.net"));
  var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(home,"CurseForge"));
  string filename=null,temp=null,result=null;
  CoreWebView2DownloadOperation op=null;bool checking=false;
  form.Shown+=async (_,_)=>{
   try{

    int yes=1;DwmSetWindowAttribute(form.Handle,20,ref yes,4);
    await page.EnsureCoreWebView2Async(env);
    if(form.IsDisposed)return;
    var browser=page.CoreWebView2;
    browser.Settings.IsWebMessageEnabled=false;browser.Settings.AreHostObjectsAllowed=false;
    browser.Settings.AreDevToolsEnabled=false;
    // The external page has no app bridge. Keep WebView2's editing commands only.
    browser.ContextMenuRequested+=(_,e)=>{
     if(!e.ContextMenuTarget.IsEditable){e.Handled=true;return;}
     for(int i=e.MenuItems.Count-1;i>=0;i--)
      if(e.MenuItems[i].Name is not ("undo" or "redo" or "cut" or "copy" or "paste" or "pasteAsPlainText" or "selectAll" or "delete"))e.MenuItems.RemoveAt(i);
    };
    browser.Settings.IsPasswordAutosaveEnabled=false;browser.Settings.IsGeneralAutofillEnabled=false;
    browser.PermissionRequested+=(_,e)=>e.State=CoreWebView2PermissionState.Deny;
    browser.NavigationStarting+=(_,e)=>{if(!Allowed(e.Uri))e.Cancel=true;};
    browser.NewWindowRequested+=(_,e)=>{e.Handled=true;if(Allowed(e.Uri))browser.Navigate(e.Uri);};
    browser.NavigationCompleted+=(_,e)=>{if(op==null)status.Text=e.IsSuccess?hint:Ui.T("Страница недоступна. Попробуйте обновить.","Page unavailable. Try refreshing.");};
    browser.DownloadStarting+=(_,e)=>{

     e.Handled=true;
     if(op!=null||!Allowed(e.DownloadOperation.Uri)||!e.ResultFilePath.EndsWith(".zip",StringComparison.OrdinalIgnoreCase)){
      e.Cancel=true;status.Text=Ui.T("Поддерживаются только ZIP с CurseForge.","Only ZIP files from CurseForge are supported.");return;
     }
     filename=Path.GetFileName(e.ResultFilePath);
     temp=Path.Combine(Downloads,Guid.NewGuid()+".partial");
     e.ResultFilePath=temp;op=e.DownloadOperation;
     op.BytesReceivedChanged+=(_,_)=>{
      if(op==null)return;
      if(op.BytesReceived>MaxDownload)op.Cancel();
      else status.Text=Ui.T($"Скачано {op.BytesReceived/1048576d:F1} МБ · {filename}",$"Downloaded {op.BytesReceived/1048576d:F1} MB · {filename}");
     };
     op.StateChanged+=async (_,_)=>{
      if(op==null||checking||op.State==CoreWebView2DownloadState.InProgress)return;
      checking=true;
      try{
       if(op.State!=CoreWebView2DownloadState.Completed)throw new IOException(Ui.T("Загрузка прервана.","Download interrupted."));
       status.Text=Ui.T("Проверяю ZIP…","Verifying ZIP…");result=await AcceptZip(temp,filename);
      }catch(Exception ex){status.Text=ex.Message;

      }
      finally{checking=false;op=null;try{File.Delete(temp);}catch{}}
      if(result!=null&&!form.IsDisposed)form.Close();
     };
    };
    back.Click+=(_,_)=>{if(browser.CanGoBack)browser.GoBack();};
    catalog.Click+=(_,_)=>browser.Navigate(start);retry.Click+=(_,_)=>browser.Reload();


    browser.Navigate(start);

   }catch(Exception ex){status.Text=ex.Message;

   }
  };
  close.Click+=(_,_)=>form.Close();
  form.FormClosing+=(_,e)=>{if(checking)e.Cancel=true;else op?.Cancel();};
  var closed=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
  form.FormClosed+=(_,_)=>closed.TrySetResult();
  form.StartPosition=FormStartPosition.CenterScreen;
  form.Show(this);
  Enabled=false;
  try{await closed.Task;}
  finally{if(!IsDisposed){Enabled=true;Activate();}}
  return result;
 }
}




