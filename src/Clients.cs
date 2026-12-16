using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Packsmith;
// Release clients that are not installed: listed from Mojang's manifest, downloaded on first use to %LocalAppData%\Packsmith\clients
partial class Window{
 const string Manifest="https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
 Dictionary<string,string> releases;
 string Clients=>Path.Combine(home,"clients");
 static bool IsRelease(string id)=>id!=null&&Regex.IsMatch(id,@"^\d+\.\d+(\.\d+)?$");
 static bool Mojang(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&(u.Host=="piston-meta.mojang.com"||u.Host=="piston-data.mojang.com"||u.Host=="launcher.mojang.com");

 async Task<string[]> RemoteVersions(){
  if(releases==null){
   using var doc=JsonDocument.Parse(await updates.GetStringAsync(Manifest));
   var map=new Dictionary<string,string>();
   foreach(var v in doc.RootElement.GetProperty("versions").EnumerateArray()){
    string id=Str(v,"id"),url=Str(v,"url");
    if(Str(v,"type")=="release"&&IsRelease(id)&&Mojang(url))map[id]=url;
   }
   releases=map;
  }
  return releases.Keys.ToArray();
 }

 // downloaded jars are picked up like installed ones; .minecraft wins when both exist
 void ScanClients(){
  if(!Directory.Exists(Clients))return;
  foreach(var p in Directory.EnumerateFiles(Clients,"*.jar")){
   var v=Path.GetFileNameWithoutExtension(p);
   if(IsRelease(v)&&!versions.ContainsKey(v))AddClient(v,p);
  }
 }
 void AddClient(string v,string p){
  versions[v]=p;
  try{
   using var zip=System.IO.Compression.ZipFile.OpenRead(p);
   using var file=zip.GetEntry("version.json").Open();
   var ver=JsonDocument.Parse(file).RootElement.GetProperty("pack_version");
   formats[v]=(ver.TryGetProperty("resource",out var fmt)?fmt:ver.GetProperty("resource_major")).GetInt32();
  }catch{}
 }

 async Task DownloadClient(string v){
  if(!IsRelease(v))throw new IOException(Ui.T("Некорректная версия.","Invalid version."));
  await RemoteVersions();
  if(!releases.TryGetValue(v,out var meta))throw new IOException(Ui.T("Версии ","Version ")+v+Ui.T(" нет среди релизов Minecraft."," is not a Minecraft release."));
  if(transfer!=null)throw new IOException(Ui.T("Дождитесь завершения загрузки.","Wait for the download to finish."));
  using var cancel=new CancellationTokenSource(TimeSpan.FromMinutes(15));transfer=cancel;
  Directory.CreateDirectory(Clients);
  string dest=Path.Combine(Clients,v+".jar"),tmp=dest+".download";
  try{
   using var doc=JsonDocument.Parse(await updates.GetStringAsync(meta,cancel.Token));
   var client=doc.RootElement.GetProperty("downloads").GetProperty("client");
   string url=Str(client,"url"),sha=Str(client,"sha1")?.ToLowerInvariant();long size=client.GetProperty("size").GetInt64();
   if(!Mojang(url)||sha==null||!Regex.IsMatch(sha,"^[a-f0-9]{40}$")||size<=0||size>MaxDownload)throw new IOException(Ui.T("Mojang вернул неожиданные данные о клиенте.","Mojang returned unexpected client data."));
   using(var reply=await updates.GetAsync(url,HttpCompletionOption.ResponseHeadersRead,cancel.Token)){
    reply.EnsureSuccessStatusCode();
    using var input=await reply.Content.ReadAsStreamAsync(cancel.Token);
    using var output=new FileStream(tmp,FileMode.Create,FileAccess.Write,FileShare.None,65536,true);
    using var hash=IncrementalHash.CreateHash(HashAlgorithmName.SHA1);
    byte[] buf=new byte[81920];long done=0,last=0;
    while(true){
     int n=await input.ReadAsync(buf,cancel.Token);if(n==0)break;
     if((done+=n)>size)throw new IOException(Ui.T("Размер клиента отличается от заявленного.","The client size differs from the expected size."));
     hash.AppendData(buf,0,n);await output.WriteAsync(buf.AsMemory(0,n),cancel.Token);
     if(Environment.TickCount64-last>125||done==size){Progress(done,size);last=Environment.TickCount64;}
    }
    if(done!=size)throw new IOException(Ui.T("Соединение прервано. Повторите выбор версии.","Connection lost. Select the version again."));
    if(Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant()!=sha)throw new IOException(Ui.T("Контрольная сумма клиента не совпала.","Client checksum mismatch."));
   }
   File.Move(tmp,dest,true);
   AddClient(v,dest);
  }catch(OperationCanceledException){throw new IOException(Ui.T("Загрузка отменена или истекло время ожидания.","Download canceled or timed out."));}
  finally{transfer=null;if(File.Exists(tmp))File.Delete(tmp);}
 }
}
