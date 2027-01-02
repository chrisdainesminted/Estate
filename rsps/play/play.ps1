# Gets the DominionPS launcher and opens it. The launcher gets the game, keeps it new and starts it on this PC.
# Nothing of RuneScape's is in here; the base game fetches that by itself.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
# A friend's file only gets the launcher, which joins with a key. The owner's gets the whole game.
$Join = $false
$Windows = $env:OS -eq 'Windows_NT'
$Place = if ($env:DOMINION_HOME) { $env:DOMINION_HOME } else { Join-Path $env:LOCALAPPDATA 'DominionPS' }
$Repo = 'chrisdainesminted/estate'; $Branch = 'claude/inspiring-ptolemy-3cmzpg'
$Version = 'v45.8.3'; $Kind = 'win32-x64'; $Sum = 'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600'
if (-not $Windows) { $Kind = 'linux-x64'; $Sum = '274b637d90afc70e027efac2423161769b4ccc953c3af248d0287af6e6fe5d4c' }
$Curl = if ($Windows) { 'curl.exe' } else { 'curl' }; $Tar = if ($Windows) { Join-Path $env:SystemRoot 'System32\tar.exe' } else { 'tar' }

function Say($text) { Write-Host ''; Write-Host "  $text" -ForegroundColor Yellow }
# Programs write notes where errors go. Only the number they end with counts.
function Run($what, $program, $with) {
  $ErrorActionPreference = 'Continue'
  & $program @with | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "$what didn't work." }
}

try {
  New-Item -ItemType Directory -Force $Place | Out-Null
  $drive = (Get-Item $Place).PSDrive
  if (-not (Test-Path (Join-Path $Place 'installed.txt')) -and $drive.Free -and $drive.Free -lt $(if ($Join) { 2GB } else { 8GB })) { throw 'This PC has too little free space for the game.' }

  $Shell = Join-Path $Place "launcher-$Version"; $Name = if ($Windows) { 'DominionPS.exe' } else { 'DominionPS' }; $Program = Join-Path $Shell $Name
  if (-not (Test-Path $Program)) {
    Say 'Getting the launcher. This happens once.'
    $zip = Join-Path $Place 'launcher.zip'
    Run 'The download' $Curl @('-fL', '--retry', '4', '--progress-bar', '-o', $zip, "https://github.com/electron/electron/releases/download/$Version/electron-$Version-$Kind.zip")
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $Sum) { throw 'The launcher did not arrive whole.' }
    New-Item -ItemType Directory -Force $Shell | Out-Null
    if ($Windows) { Run 'Unpacking' $Tar @('-xf', $zip, '-C', $Shell) } else { Run 'Unpacking' 'unzip' @('-qo', $zip, '-d', $Shell) }
    Remove-Item $zip
    Move-Item (Join-Path $Shell $(if ($Windows) { 'electron.exe' } else { 'electron' })) $Program
  }
  Say 'Getting Dominion.'
  $pack = Join-Path $Place 'first.tar.gz'; $first = Join-Path $Place 'first'
  $want = if ($env:DOMINION_VERSION) { $env:DOMINION_VERSION } else { "refs/heads/$Branch" }
  Run 'The download' $Curl @('-fL', '--retry', '4', '--progress-bar', '-o', $pack, "https://codeload.github.com/$Repo/tar.gz/$want")
  if (Test-Path $first) { Remove-Item -Recurse -Force $first }
  New-Item -ItemType Directory -Force $first | Out-Null
  Run 'Unpacking' $Tar @('-xzf', $pack, '--strip-components=1', '-C', $first); Remove-Item $pack

  Say 'Opening the launcher. Next time, open DominionPS on your desktop.'
  $with = @("`"$(Join-Path $first 'rsps/launcher')`""); if ($Join) { $with += '--join' }; if (-not $Windows) { $with = @('--no-sandbox') + $with }
  Start-Process $Program -ArgumentList $with -WorkingDirectory $Place
  Start-Sleep 4
} catch {
  Write-Host ''; Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Close this window and open the file again. If it stops here twice, send a picture of this window.'
  if ($Windows) { Read-Host '  Press Enter to close' | Out-Null }
  exit 1
}
