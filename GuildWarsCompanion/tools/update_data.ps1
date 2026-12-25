# Refreshes skill data and icons from wiki.guildwars.com, and rebuilds map data from MappingOut 4.
# Usage (from the GuildWarsCompanion folder):
#   powershell -ExecutionPolicy Bypass -File tools\update_data.ps1 -MappingOut "C:\path\to\MappingOut4"
param(
  [string]$MappingOut = "$env:USERPROFILE\Documents\Guild Wars Programs\MappingOut4",
  [switch]$KeepCache
)
$ErrorActionPreference = 'Stop'
$app   = Split-Path $PSScriptRoot -Parent
$cache = Join-Path $PSScriptRoot 'cache'
New-Item -ItemType Directory -Force "$cache\wiki" | Out-Null
if (-not $KeepCache) { Remove-Item "$cache\wiki\*" -Force -ErrorAction SilentlyContinue }

python -I "$PSScriptRoot\fetch_wiki.py"  "$cache\wiki"
python -I "$PSScriptRoot\fetch_cats.py"  "$cache\wiki\cats.json"
python -I "$PSScriptRoot\parse_wiki.py"  "$cache\wiki" "$cache\skills_all.json"
python -I "$PSScriptRoot\build_data.py"  "$cache" "$app\data"
python -I "$PSScriptRoot\build_maps.py"  "$MappingOut" "$app"
python -I "$PSScriptRoot\fetch_icons.py" "$app"
Write-Host "Done. Reload index.html."
