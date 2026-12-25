# Renders icon.svg / icon-small.svg with headless Edge into PNGs and a multi-size app.ico.
#   powershell -ExecutionPolicy Bypass -File installer\icon\make_icon.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$here = $PSScriptRoot
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge is needed to render the icon.' }

# size -> [svg, x] laid out on one transparent sheet, then cropped
$layout = [ordered]@{ 256 = @('icon.svg', 0); 64 = @('icon.svg', 270); 48 = @('icon.svg', 344); 32 = @('icon-small.svg', 402); 24 = @('icon-small.svg', 444); 16 = @('icon-small.svg', 478) }
$imgs = ($layout.GetEnumerator() | ForEach-Object { "<img src='$($_.Value[0])' style='position:absolute;left:$($_.Value[1])px;top:0;width:$($_.Key)px;height:$($_.Key)px'>" }) -join ''
$sheet = Join-Path $here '_sheet.html'
Set-Content $sheet "<!DOCTYPE html><html style='background:transparent'><body style='margin:0;background:transparent'>$imgs</body></html>" -Encoding utf8
$shot = Join-Path $here '_sheet.png'
Remove-Item $shot -ErrorAction SilentlyContinue
$edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', '--window-size=600,300', "`"--screenshot=$shot`"", ("file:///" + $sheet.Replace('\', '/')))
Start-Process $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden -RedirectStandardError (Join-Path $env:TEMP 'gwc-edge-err.txt')
for ($i = 0; $i -lt 50 -and -not (Test-Path $shot); $i++) { Start-Sleep -Milliseconds 200 }
if (-not (Test-Path $shot)) { throw 'Edge did not produce a screenshot.' }

$src = [Drawing.Bitmap]::FromFile($shot)
$pngs = @()
foreach ($e in $layout.GetEnumerator()) {
  $s = [int]$e.Key; $x = [int]$e.Value[1]
  $bmp = $src.Clone((New-Object Drawing.Rectangle $x, 0, $s, $s), [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $out = Join-Path $here "icon-$s.png"; $bmp.Save($out, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  $pngs += , @($s, [IO.File]::ReadAllBytes($out))
}
$src.Dispose(); Remove-Item $sheet, $shot

# ICO with PNG-compressed entries (Windows Vista and later)
$ico = Join-Path $here 'app.ico'
$fs = [IO.File]::Create($ico); $w = New-Object IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$pngs.Count)
$offset = 6 + 16 * $pngs.Count
foreach ($p in $pngs) {
  $b = if ($p[0] -ge 256) { 0 } else { $p[0] }
  $w.Write([byte]$b); $w.Write([byte]$b); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$p[1].Length); $w.Write([uint32]$offset)
  $offset += $p[1].Length
}
foreach ($p in $pngs) { $w.Write($p[1]) }
$w.Close()
"Wrote $ico ($($pngs.Count) sizes)"
