# DominionPS on your own PC: gets what is needed the first time and what is new after that, then starts the game and opens it.
# Nobody else can join: the game listens to this PC only. Nothing of RuneScape's is in here; the base game fetches that by itself.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Home1 = if ($env:DOMINION_HOME) { $env:DOMINION_HOME } else { Join-Path $env:LOCALAPPDATA 'DominionPS' }
$Node = 'v22.24.0'; $NodeSum = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
$Base = 'c6eb23518a88b15f2031c30f774af91e325de47f'
$Repo = 'chrisdainesminted/estate'; $Branch = 'claude/inspiring-ptolemy-3cmzpg'
$Game = Join-Path $Home1 'tsps'; $Ours = Join-Path $Home1 'ours'; $Done = Join-Path $Home1 'installed.txt'; $Address = 'http://localhost:3000'
$Curl = if ($env:OS -eq 'Windows_NT') { 'curl.exe' } else { 'curl' }; $Tar = if ($env:OS -eq 'Windows_NT') { Join-Path $env:SystemRoot 'System32\tar.exe' } else { 'tar' }

function Say($text) { Write-Host ''; Write-Host "  $text" -ForegroundColor Yellow }
# Programs write notes where errors go. Only the number they end with counts.
function Run($what, $program, $with) {
  $ErrorActionPreference = 'Continue'
  & $program @with | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "$what didn't work." }
}
function Get-It($url, $file) { Run 'A download' $Curl @('-fL', '--retry', '4', '--progress-bar', '-o', $file, $url) }
function Unpack($file, $folder) { New-Item -ItemType Directory -Force $folder | Out-Null; Run 'Unpacking' $Tar @('-xzf', $file, '--strip-components=1', '-C', $folder) }
function Answers($port) {
  foreach ($where in '127.0.0.1', '::1') {
    $family = ([System.Net.IPAddress]$where).AddressFamily
    $line = $null
    try { $line = New-Object System.Net.Sockets.TcpClient $family; $line.Connect($where, $port); return $true } catch { } finally { if ($line) { $line.Close() } }
  }
  return $false
}

try {
  if (Answers 3000) {
    Say 'The game is already on. Opening it.'
    if (-not $env:DOMINION_TEST) { Start-Process $Address }
    Start-Sleep 3; exit 0
  }
  New-Item -ItemType Directory -Force $Home1 | Out-Null
  $drive = (Get-Item $Home1).PSDrive
  if (-not (Test-Path $Done) -and $drive.Free -and $drive.Free -lt 8GB) { throw 'This PC needs 8 GB of free space for the game.' }

  if (-not $env:DOMINION_TEST) {
    $there = Join-Path $Home1 "node-$Node-win-x64"
    if (-not (Test-Path (Join-Path $there 'ready.txt'))) {
      Say 'Getting Node.js, which runs the game.'
      $zip = Join-Path $Home1 'node.zip'
      Get-It "https://nodejs.org/dist/$Node/node-$Node-win-x64.zip" $zip
      if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $NodeSum) { throw 'Node.js did not arrive whole.' }
      Run 'Unpacking' $Tar @('-xf', $zip, '-C', $Home1)
      Remove-Item $zip; Set-Content (Join-Path $there 'ready.txt') $Node
    }
    $env:Path = "$there;$env:Path"
  }
  $Npm = if ($env:OS -eq 'Windows_NT') { 'npm.cmd' } else { 'npm' }

  # What is there now, and what is newest. Without internet, what is there is played.
  $was = if (Test-Path $Done) { @(Get-Content $Done) } else { @('', '') }
  $new = $env:DOMINION_VERSION
  if (-not $new) { try { $new = (Invoke-RestMethod "https://api.github.com/repos/$Repo/commits/$Branch" -UseBasicParsing -TimeoutSec 20).sha } catch { $new = $was[1] } }
  if (-not $new) { throw "The game couldn't be found. Is the internet on?" }

  if ($was[0] -ne $Base -or $was[1] -ne $new) {
    if ($was[0]) { Say 'There is an update. Your players stay as they are.' } else { Say 'Setting up the game. This happens once and takes a while. Leave this window open.' }
    $pack = Join-Path $Home1 'pack.tar.gz'
    # The base goes over itself, which takes out our old changes. Players and the game's own files aren't part of it, so they stay.
    Get-It "https://codeload.github.com/RSPSApp/tsps/tar.gz/$Base" $pack; Unpack $pack $Game
    Get-It "https://codeload.github.com/$Repo/tar.gz/$new" $pack
    if (Test-Path $Ours) { Remove-Item -Recurse -Force $Ours }
    Unpack $pack $Ours; Remove-Item $pack
    Push-Location $Game
    if ($was[0] -ne $Base) { Say 'Getting the parts the game is built with.'; Run 'Getting the parts' $Npm @('run', 'setup') }
    Say 'Putting Dominion in.'
    Run 'Putting Dominion in' 'node' @((Join-Path $Ours 'rsps/install.mjs'), $Game)
    Pop-Location
    Set-Content $Done @($Base, $new)
  }

  Say 'Starting. Your browser opens when the game is ready, which takes a minute or two.'
  Say 'Leave this window open while you play. Close it to stop the game.'
  $env:BROWSER = 'none'; $env:FAST_REFRESH = 'false'; $env:QUEST_HELPER_AUTOSTART = '0'
  # Opens the game once both halves answer: 3000 is the page, 8080 our website, which starts with the world.
  $wait = Start-Job -ArgumentList $Address, $env:DOMINION_TEST {
    param($address, $test)
    for ($i = 0; $i -lt 300; $i++) {
      $ready = $true
      foreach ($one in $address, 'http://localhost:8080') { try { Invoke-WebRequest $one -UseBasicParsing -TimeoutSec 5 | Out-Null } catch { $ready = $false } }
      if ($ready) { if ($test) { Set-Content $test 'opened' } else { Start-Process $address }; break }
      Start-Sleep 2
    }
  }
  Push-Location $Game
  Run 'The game' $Npm @('exec', '--yes', '--package', '@yarnpkg/cli-dist@4.12.0', '--', 'yarn', 'start')
} catch {
  Write-Host ''; Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Close this window and open the file again: it goes on where it can. If it stops here twice, send a picture of this window.'
  if (-not $env:DOMINION_TEST) { Read-Host '  Press Enter to close' | Out-Null }
  exit 1
}
