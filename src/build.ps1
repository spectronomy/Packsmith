param([string]$Config="Release",[string]$Dotnet="dotnet")
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
if(!(Test-Path node_modules)){npm.cmd ci --no-fund --no-audit}
$entry="main.js"
& node_modules\.bin\esbuild.cmd $entry --bundle --minify --outfile=bundle.js --legal-comments=inline
if($LASTEXITCODE){throw "JS"}

Get-Content node_modules/codemirror/LICENSE,node_modules/@codemirror/*/LICENSE,node_modules/@lezer/*/LICENSE,node_modules/@marijn/*/LICENSE,node_modules/crelt/LICENSE,node_modules/style-mod/LICENSE,node_modules/w3c-keyname/LICENSE,node_modules/three/LICENSE,node_modules/lucide/LICENSE,node_modules/@fontsource-variable/geist/LICENSE,node_modules/@fontsource-variable/pixelify-sans/LICENSE,node_modules/@fontsource-variable/unbounded/LICENSE,notices.txt | Set-Content credits.txt -Encoding utf8
& $Dotnet publish -c $Config -o "../$Config" -p:NuGetAudit=false
if($LASTEXITCODE){throw "Build"}
# checksum the auto-updater verifies before replacing the exe
(Get-FileHash "../$Config/Pixlama.exe" -Algorithm SHA256).Hash.ToLower()+"  Pixlama.exe" | Set-Content "../$Config/Pixlama.exe.sha256" -Encoding ascii
# same file under the old name: Packsmith 0.7.2 and older only update from it
Copy-Item "../$Config/Pixlama.exe" "../$Config/Packsmith.exe" -Force
(Get-FileHash "../$Config/Packsmith.exe" -Algorithm SHA256).Hash.ToLower()+"  Packsmith.exe" | Set-Content "../$Config/Packsmith.exe.sha256" -Encoding ascii
