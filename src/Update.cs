using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Pixlama;
// Self-update from GitHub releases: the release must carry Pixlama.exe and Pixlama.exe.sha256.
// Versions up to 0.7.2 look for Packsmith.exe under spectronomy/Packsmith, so releases carry that copy too
partial class Window{
 // the numeric id survives a repository rename
 const string Latest="https://api.github.com/repositories/1499132901/releases/latest";
 // a property, not a field: Online.cs reads it from its own static initializer, and field order across partial files is undefined
 static Version Current=>Norm(Assembly.GetExecutingAssembly().GetName().Version);
 static readonly HttpClient updates=new(new HttpClientHandler{AllowAutoRedirect=true,MaxAutomaticRedirections=5}){
  Timeout=TimeSpan.FromMinutes(15),DefaultRequestHeaders={{"User-Agent","Pixlama/"+Current+" (update check)"}}
 };
 record Release(Version version,string exe,string sha,long size);
 Release pending;
 static bool justUpdated;
 static Version Norm(Version v)=>new(v.Major,v.Minor,Math.Max(0,v.Build));
 static bool Asset(string url)=>url!=null&&Regex.IsMatch(url,"^https://github\\.com/spectronomy/(Pixlama|Packsmith)/releases/download/");

 async Task<object> CheckUpdate(){
  using var req=new HttpRequestMessage(HttpMethod.Get,Latest);
  req.Headers.Accept.ParseAdd("application/vnd.github+json");
  using var reply=await updates.SendAsync(req);
  if(reply.StatusCode==HttpStatusCode.NotFound)return new{current=Current.ToString()};
  if(!reply.IsSuccessStatusCode)throw new IOException(Ui.T("GitHub вернул ошибку ","GitHub returned error ")+(int)reply.StatusCode+Ui.T(". Повторите позже.",". Try again later."));
  using var doc=JsonDocument.Parse(await reply.Content.ReadAsStringAsync());
  var r=doc.RootElement;var tag=Str(r,"tag_name")??"";
  if(!Version.TryParse(tag.TrimStart('v','V'),out var v))throw new IOException(Ui.T("Непонятный номер версии: ","Unrecognized version number: ")+tag);
  string exe=null,sha=null;long size=0;
  foreach(var a in r.GetProperty("assets").EnumerateArray()){
   string name=Str(a,"name"),url=Str(a,"browser_download_url");
   if(!Asset(url))continue;
   if(name=="Pixlama.exe"){exe=url;size=a.GetProperty("size").GetInt64();}
   else if(name=="Pixlama.exe.sha256")sha=url;
  }
  v=Norm(v);
  if(v<=Current||exe==null||sha==null||size<=0||size>MaxDownload){pending=null;return new{current=Current.ToString()};}
  pending=new(v,exe,sha,size);
  return new{current=Current.ToString(),version=v.ToString(),notes=Str(r,"body")??"",size,date=Str(r,"published_at")};
 }

 async Task<object> InstallUpdate(){
  var u=pending??throw new IOException(Ui.T("Сначала проверьте обновления.","Check for updates first."));
  if(transfer!=null)throw new IOException(Ui.T("Дождитесь завершения загрузки.","Wait for the download to finish."));
  string exePath=Environment.ProcessPath,tmp=exePath+".download",old=exePath+".old";
  using var cancel=new CancellationTokenSource(TimeSpan.FromMinutes(15));transfer=cancel;
  try{
   var expected=Regex.Match(await updates.GetStringAsync(u.sha,cancel.Token),"[a-fA-F0-9]{64}").Value.ToLowerInvariant();
   if(expected.Length!=64)throw new IOException(Ui.T("В релизе нет контрольной суммы.","The release is missing a checksum."));
   using(var reply=await updates.GetAsync(u.exe,HttpCompletionOption.ResponseHeadersRead,cancel.Token)){
    reply.EnsureSuccessStatusCode();
    using var input=await reply.Content.ReadAsStreamAsync(cancel.Token);
    using var output=new FileStream(tmp,FileMode.Create,FileAccess.Write,FileShare.None,65536,true);
    using var hash=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
    byte[] buf=new byte[81920];long done=0,last=0;
    while(true){
     int n=await input.ReadAsync(buf,cancel.Token);if(n==0)break;
     if((done+=n)>u.size)throw new IOException(Ui.T("Размер файла отличается от заявленного.","The file size differs from the expected size."));
     hash.AppendData(buf,0,n);await output.WriteAsync(buf.AsMemory(0,n),cancel.Token);
     if(Environment.TickCount64-last>125||done==u.size){Progress(done,u.size);last=Environment.TickCount64;}
    }
    if(done!=u.size)throw new IOException(Ui.T("Соединение прервано. Повторите обновление.","Connection lost. Try updating again."));
    if(Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant()!=expected)throw new IOException(Ui.T("Контрольная сумма не совпала. Обновление отменено.","Checksum mismatch. Update canceled."));
   }
   // a running exe can be renamed but not overwritten: move it aside, put the new one in its place
   // a leftover .old can still be locked (a running copy, antivirus): then park this one under a fresh name
   try{if(File.Exists(old))File.Delete(old);}catch(Exception e) when(e is IOException||e is UnauthorizedAccessException){old=exePath+"."+Environment.TickCount64+".old";}
   File.Move(exePath,old);
   try{File.Move(tmp,exePath);}catch{File.Move(old,exePath);throw;}
   Process.Start(new ProcessStartInfo(exePath,"--updated "+Environment.ProcessId){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(exePath)});
   BeginInvoke(new Action(Close));
   return true;
  }catch(OperationCanceledException){throw new IOException(Ui.T("Загрузка отменена или истекло время ожидания.","Download canceled or timed out."));}
  catch(UnauthorizedAccessException){throw new IOException(Ui.T("Нет прав на запись в папку Pixlama. Перенесите приложение в свою папку или скачайте релиз вручную.","Cannot write to the Pixlama folder. Move the app to a writable folder or download the release manually."));}
  finally{transfer=null;if(File.Exists(tmp))File.Delete(tmp);}
 }

 // called from Main before the window opens: wait for the old process, then drop its file
 static void AfterUpdate(string[] args){
  if(args.Length!=2||args[0]!="--updated"||!int.TryParse(args[1],out var pid))return;
  justUpdated=true;
  try{using var p=Process.GetProcessById(pid);p.WaitForExit(15000);}catch{}
  var exe=Environment.ProcessPath;
  foreach(var old in Directory.GetFiles(Path.GetDirectoryName(exe),Path.GetFileName(exe)+".*old"))
   for(int i=0;i<10;i++)try{File.Delete(old);break;}catch{Thread.Sleep(300);}
 }
}
