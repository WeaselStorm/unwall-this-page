# Local build without Node: zips src/ into dist/unwall_this_page-<version>.zip (unsigned).
# Load it in Firefox via about:debugging -> This Firefox -> Load Temporary Add-on.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "src"
$dist = Join-Path $root "dist"
$version = (Get-Content (Join-Path $src "manifest.json") -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "unwall_this_page-$version.zip"
if (Test-Path $out) { Remove-Item $out -Force }

# Compress-Archive on Windows PowerShell 5.1 writes backslash paths, which Firefox rejects,
# so build the zip with forward-slash entry names explicitly.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($out, "Create")
try {
  Get-ChildItem $src -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length + 1).Replace("\", "/")
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null
  }
} finally { $zip.Dispose() }
Write-Host "Built $out"
