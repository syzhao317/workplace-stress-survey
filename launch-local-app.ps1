param(
  [ValidateSet("admin", "survey")]
  [string]$Target = "admin"
)

$ErrorActionPreference = "Stop"

$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8080
$healthUrl = "http://127.0.0.1:$port/api/health"
$targetPath = if ($Target -eq "admin") { "/admin.html" } else { "/index.html" }
$targetUrl = "http://localhost:$port$targetPath"
$pidFile = Join-Path $projectDir "backend.pid"

function Test-BackendHealthy {
  try {
    $response = Invoke-RestMethod -Uri $healthUrl -Method Get -TimeoutSec 2
    return ($response.ok -eq $true)
  } catch {
    return $false
  }
}

function Get-PortOwner {
  try {
    return Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction Stop | Select-Object -First 1
  } catch {
    return $null
  }
}

function Start-BackendWindow {
  $command = @(
    "Set-Location '$projectDir'"
    '$host.UI.RawUI.WindowTitle = ''Work Stress Backend'''
    "Write-Host 'Starting local backend on http://localhost:$port ...' -ForegroundColor Cyan"
    'npm start'
  ) -join "; "

  $process = Start-Process powershell.exe -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $command -WorkingDirectory $projectDir -PassThru
  Set-Content -LiteralPath $pidFile -Value $process.Id -Encoding ascii
  return $process
}

if (-not (Test-BackendHealthy)) {
  $owner = Get-PortOwner
  if ($owner) {
    Write-Host "Port $port is already in use by PID $($owner.OwningProcess), but the health check did not respond." -ForegroundColor Yellow
    Write-Host "Please close that process or change the port before retrying." -ForegroundColor Yellow
    exit 1
  }

  Start-BackendWindow | Out-Null

  $maxAttempts = 20
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    Start-Sleep -Milliseconds 750
    if (Test-BackendHealthy) { break }
  }
}

if (-not (Test-BackendHealthy)) {
  Write-Host "Backend did not become ready. Please check the backend PowerShell window for startup errors." -ForegroundColor Red
  exit 1
}

Start-Process $targetUrl
Write-Host "Opened $targetUrl" -ForegroundColor Green
