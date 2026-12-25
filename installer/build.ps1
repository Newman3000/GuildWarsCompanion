# Builds dist\GuildWarsCompanion-Setup.exe from the GuildWarsCompanion folder.
# Run from the folder that contains GuildWarsCompanion\ and installer\:
#   powershell -ExecutionPolicy Bypass -File installer\build.ps1
$ErrorActionPreference = 'Stop'
$root  = Split-Path $PSScriptRoot -Parent
$app   = Join-Path $root 'GuildWarsCompanion'
$obj   = Join-Path $PSScriptRoot 'obj'
$dist  = Join-Path $root 'dist'
Add-Type -AssemblyName System.Drawing, System.IO.Compression.FileSystem

Remove-Item $obj -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $obj, $dist | Out-Null

# 1. stage app files (skip caches)
$stage = Join-Path $obj 'stage'
robocopy $app $stage /E /XD cache __pycache__ /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }

# 2. icon: designed in installer\icon (run installer\icon\make_icon.ps1 after editing the SVGs)
$ico  = Join-Path $PSScriptRoot 'icon\app.ico'
$logo = Join-Path $PSScriptRoot 'icon\icon-256.png'
if (-not (Test-Path $ico)) { & (Join-Path $PSScriptRoot 'icon\make_icon.ps1') }
Copy-Item $ico (Join-Path $stage 'app.ico')

# 3. standalone app host: GuildWarsCompanion.exe (WebView2 window) + its WebView2 libraries
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$fw  = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$lib = Join-Path $PSScriptRoot 'host\lib'
Copy-Item (Join-Path $lib '*.dll') $stage
& $csc /nologo /target:winexe /optimize+ /platform:x64 "/out:$(Join-Path $stage 'GuildWarsCompanion.exe')" "/win32icon:$ico" `
  /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/r:$fw\System.Web.Extensions.dll" `
  "/r:$lib\Microsoft.Web.WebView2.Core.dll" `
  (Join-Path $PSScriptRoot 'host\AppHost.cs')
if ($LASTEXITCODE -ne 0) { throw "host compile failed ($LASTEXITCODE)" }

# 4. zip
$zip = Join-Path $obj 'app.zip'
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)

# 5. compile the installer
$out = Join-Path $dist 'GuildWarsCompanion-Setup.exe'
& $csc /nologo /target:winexe /optimize+ /platform:anycpu "/out:$out" "/win32icon:$ico" `
  "/resource:$zip,app.zip" "/resource:$ico,app.ico" "/resource:$logo,logo.png" `
  /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:Microsoft.CSharp.dll `
  "/r:$fw\System.IO.Compression.dll" "/r:$fw\System.IO.Compression.FileSystem.dll" `
  (Join-Path $PSScriptRoot 'Installer.cs')
if ($LASTEXITCODE -ne 0) { throw "csc failed ($LASTEXITCODE)" }
"{0}  {1:N1} MB" -f $out, ((Get-Item $out).Length / 1MB)