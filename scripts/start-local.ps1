param(
  [int]$Port = 8081,
  [switch]$WithProxy,
  [switch]$NoDownload,
  [switch]$CheckOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LocalNodeRoot = Join-Path $ProjectRoot '.local\node'
$LocalNodeExe = Join-Path $LocalNodeRoot 'node.exe'

function Test-NodeExecutable {
  param([string]$Path)

  if ([string]::IsNullOrWhiteSpace($Path) -or !(Test-Path -LiteralPath $Path)) {
    return $false
  }

  try {
    & $Path -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Get-UsableNode {
  $candidates = New-Object System.Collections.Generic.List[string]

  if ($env:NODE_BINARY) {
    $candidates.Add($env:NODE_BINARY)
  }

  $candidates.Add($LocalNodeExe)
  $candidates.Add((Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'))
  $candidates.Add('C:\Program Files\nodejs\node.exe')
  $candidates.Add('C:\Program Files (x86)\nodejs\node.exe')

  Get-Command node.exe -All -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.Source) {
      $candidates.Add($_.Source)
    }
  }

  foreach ($candidate in ($candidates | Select-Object -Unique)) {
    if (Test-NodeExecutable $candidate) {
      return (Resolve-Path -LiteralPath $candidate).Path
    }
  }

  return $null
}

function Install-LocalNode {
  if ($NoDownload) {
    throw 'No usable Node.js binary was found. Install Node.js, set NODE_BINARY, or rerun without -NoDownload so this script can download portable Node into .local\node.'
  }

  Write-Host 'No usable Node.js binary found. Downloading portable Node.js into .local\node...'

  $index = Invoke-RestMethod 'https://nodejs.org/dist/index.json'
  $release = $index | Where-Object { $_.lts -and ($_.files -contains 'win-x64-zip') } | Select-Object -First 1
  if (!$release) {
    throw 'Could not find a Windows x64 LTS Node.js release from nodejs.org.'
  }

  $version = [string]$release.version
  $zipName = "node-$version-win-x64.zip"
  $url = "https://nodejs.org/dist/$version/$zipName"
  $downloadDir = Join-Path $ProjectRoot '.local\download'
  $zipPath = Join-Path $downloadDir $zipName
  $extractDir = Join-Path $downloadDir "node-$version"

  New-Item -ItemType Directory -Force -Path $downloadDir | Out-Null
  Remove-Item -LiteralPath $extractDir -Recurse -Force -ErrorAction SilentlyContinue
  Invoke-WebRequest -Uri $url -OutFile $zipPath
  Expand-Archive -LiteralPath $zipPath -DestinationPath $extractDir -Force

  $inner = Get-ChildItem -LiteralPath $extractDir -Directory | Select-Object -First 1
  if (!$inner) {
    throw 'Downloaded Node.js archive did not contain the expected folder.'
  }

  Remove-Item -LiteralPath $LocalNodeRoot -Recurse -Force -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $LocalNodeRoot) | Out-Null
  Move-Item -LiteralPath $inner.FullName -Destination $LocalNodeRoot

  if (!(Test-NodeExecutable $LocalNodeExe)) {
    throw 'Portable Node.js was downloaded, but node.exe could not run.'
  }

  return (Resolve-Path -LiteralPath $LocalNodeExe).Path
}

function Get-NpmCommand {
  param([string]$NodePath)

  $nodeDir = Split-Path -Parent $NodePath
  $npm = Join-Path $nodeDir 'npm.cmd'
  if (Test-Path -LiteralPath $npm) {
    return $npm
  }

  return $null
}

Set-Location $ProjectRoot
$node = Get-UsableNode
if (!$node) {
  $node = Install-LocalNode
}

Write-Host "Using Node: $node"

$expoCli = Join-Path $ProjectRoot 'node_modules\expo\bin\cli'
if (!(Test-Path -LiteralPath $expoCli)) {
  $npm = Get-NpmCommand $node
  if (!$npm) {
    throw 'Dependencies are missing and npm.cmd was not found next to node.exe. Run npm install after installing Node.js.'
  }

  Write-Host 'Installing project dependencies...'
  & $npm install
  if ($LASTEXITCODE -ne 0) {
    throw 'npm install failed.'
  }
}

if ($CheckOnly) {
  Write-Host 'Local launcher check passed.'
  exit 0
}

if ($WithProxy) {
  $proxyScript = Join-Path $ProjectRoot 'scripts\tripadvisor-proxy.js'
  Write-Host 'Starting optional Travio backend on http://localhost:8787 ...'
  Start-Process -FilePath $node -ArgumentList @($proxyScript) -WorkingDirectory $ProjectRoot -WindowStyle Hidden | Out-Null
}

Write-Host "Starting Travio web on http://localhost:$Port ..."
& $node $expoCli start --web --port $Port --host localhost
