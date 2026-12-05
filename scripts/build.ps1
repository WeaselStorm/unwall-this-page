# Local build without Node. Writes unsigned packages to dist/:
#   unwall_this_page-<version>.zip         Firefox: about:debugging -> This Firefox -> Load Temporary Add-on
#   unwall_this_page-<version>-chrome.zip  Chrome: chrome://extensions -> Developer mode -> Load unpacked (dist/chrome)
# Usage: ./scripts/build.ps1 [-Browser all|firefox|chrome]
# The Chrome manifest rewrite mirrors scripts/build-chrome.mjs; keep the two in step.
param([ValidateSet("all", "firefox", "chrome")][string]$Browser = "all")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "src"
$dist = Join-Path $root "dist"
$manifest = Get-Content (Join-Path $src "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version
New-Item -ItemType Directory -Force $dist | Out-Null

# Compress-Archive on Windows PowerShell 5.1 writes backslash paths, which Firefox rejects,
# so build the zip with forward-slash entry names explicitly.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
function New-ExtensionZip([string]$dir, [string]$out) {
  if (Test-Path $out) { Remove-Item $out -Force }
  $zip = [System.IO.Compression.ZipFile]::Open($out, "Create")
  try {
    Get-ChildItem $dir -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($dir.Length + 1).Replace("\", "/")
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null
    }
  } finally { $zip.Dispose() }
  Write-Host "Built $out"
}

if ($Browser -ne "chrome") {
  New-ExtensionZip $src (Join-Path $dist "unwall_this_page-$version.zip")
}

if ($Browser -ne "firefox") {
  $chromeDir = Join-Path $dist "chrome"
  if (Test-Path $chromeDir) { Remove-Item $chromeDir -Recurse -Force }
  Copy-Item $src $chromeDir -Recurse
  Get-ChildItem $chromeDir -Recurse -Filter *.svg | Remove-Item

  $manifest.PSObject.Properties.Remove("browser_specific_settings")
  $manifest.background = [ordered]@{ service_worker = $manifest.background.scripts[0] }
  $manifest.icons = [ordered]@{ "16" = "icons/icon-16.png"; "32" = "icons/icon-32.png"; "48" = "icons/icon-48.png"; "128" = "icons/icon-128.png" }
  $manifest.action.default_icon = [ordered]@{ "16" = "icons/icon-16.png"; "32" = "icons/icon-32.png"; "48" = "icons/icon-48.png" }
  $manifest | Add-Member -NotePropertyName minimum_chrome_version -NotePropertyValue "123"
  # Write without a BOM: Chrome refuses a manifest.json that starts with one.
  [System.IO.File]::WriteAllText((Join-Path $chromeDir "manifest.json"), ($manifest | ConvertTo-Json -Depth 10))

  New-ExtensionZip $chromeDir (Join-Path $dist "unwall_this_page-$version-chrome.zip")
}
