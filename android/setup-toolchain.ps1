# Downloads a portable JDK 17 + Android build-tools + Android platform into android/.toolchain
# No Android Studio and no administrator rights required.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$tc = Join-Path $root ".toolchain"
$dl = Join-Path $tc "downloads"
New-Item -ItemType Directory -Force -Path $dl | Out-Null

function Get-File($url, $out) {
  if ((Test-Path $out) -and ((Get-Item $out).Length -gt 1000000)) { Write-Host "Already downloaded: $(Split-Path -Leaf $out)"; return }
  Write-Host "Downloading $url"
  & curl.exe -L --fail --retry 3 --silent --show-error -o $out $url
  if ($LASTEXITCODE -ne 0) { throw "Download failed: $url" }
}

# 1) JDK 17 (Temurin, portable zip)
$jdkZip = Join-Path $dl "jdk17.zip"
Get-File "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse" $jdkZip
if (-not (Test-Path (Join-Path $tc "jdk\bin\javac.exe"))) {
  $tmp = Join-Path $tc "_jdk_tmp"
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $jdkZip -DestinationPath $tmp -Force
  $inner = Get-ChildItem $tmp -Directory | Select-Object -First 1
  if (Test-Path (Join-Path $tc "jdk")) { Remove-Item -Recurse -Force (Join-Path $tc "jdk") }
  Move-Item $inner.FullName (Join-Path $tc "jdk")
  Remove-Item -Recurse -Force $tmp
}
Write-Host "JDK ready: $(Join-Path $tc 'jdk\bin\java.exe')"

# 2) Android build-tools 35.0.1
$btZip = Join-Path $dl "build-tools-35.0.1.zip"
Get-File "https://dl.google.com/android/repository/build-tools_r35.0.1_windows.zip" $btZip
$btDir = Join-Path $tc "sdk\build-tools\35.0.1"
if (-not (Test-Path (Join-Path $btDir "aapt2.exe"))) {
  $tmp = Join-Path $tc "_bt_tmp"
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $btZip -DestinationPath $tmp -Force
  $aapt = Get-ChildItem $tmp -Recurse -Filter "aapt2.exe" | Select-Object -First 1
  New-Item -ItemType Directory -Force -Path $btDir | Out-Null
  Copy-Item -Path (Join-Path $aapt.DirectoryName "*") -Destination $btDir -Recurse -Force
  Remove-Item -Recurse -Force $tmp
}
Write-Host "Build-tools ready: $btDir"

# 3) Android platform 35 (android.jar)
$pfZip = Join-Path $dl "platform-35.zip"
Get-File "https://dl.google.com/android/repository/platform-35_r02.zip" $pfZip
$pfDir = Join-Path $tc "sdk\platforms\android-35"
if (-not (Test-Path (Join-Path $pfDir "android.jar"))) {
  $tmp = Join-Path $tc "_pf_tmp"
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $pfZip -DestinationPath $tmp -Force
  $jar = Get-ChildItem $tmp -Recurse -Filter "android.jar" | Select-Object -First 1
  New-Item -ItemType Directory -Force -Path $pfDir | Out-Null
  Copy-Item -Path (Join-Path $jar.DirectoryName "*") -Destination $pfDir -Recurse -Force
  Remove-Item -Recurse -Force $tmp
}
Write-Host "Platform ready: $pfDir"

# 4) Platform-tools (adb) pour installer l'APK sur un téléphone branché en USB
$ptZip = Join-Path $dl "platform-tools.zip"
Get-File "https://dl.google.com/android/repository/platform-tools-latest-windows.zip" $ptZip
$ptDir = Join-Path $tc "sdk\platform-tools"
if (-not (Test-Path (Join-Path $ptDir "adb.exe"))) {
  $tmp = Join-Path $tc "_pt_tmp"
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  Expand-Archive -Path $ptZip -DestinationPath $tmp -Force
  $adb = Get-ChildItem $tmp -Recurse -Filter "adb.exe" | Select-Object -First 1
  New-Item -ItemType Directory -Force -Path $ptDir | Out-Null
  Copy-Item -Path (Join-Path $adb.DirectoryName "*") -Destination $ptDir -Recurse -Force
  Remove-Item -Recurse -Force $tmp
}
Write-Host "Platform-tools ready: $ptDir"
Write-Host "TOOLCHAIN_OK"
