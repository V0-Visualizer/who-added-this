$ErrorActionPreference = "Stop"

$SourceFile = Join-Path $PSScriptRoot "who-added-this.js"
if (-not (Test-Path $SourceFile)) {
    Write-Host "who-added-this.js was not found next to this script." -ForegroundColor Red
    exit 1
}

$SpicetifyBin = $null
$cmd = Get-Command spicetify -ErrorAction SilentlyContinue
if ($cmd) {
    $SpicetifyBin = $cmd.Source
} elseif (Test-Path "$env:LOCALAPPDATA\spicetify\spicetify.exe") {
    $SpicetifyBin = "$env:LOCALAPPDATA\spicetify\spicetify.exe"
}

if (-not $SpicetifyBin) {
    Write-Host "Spicetify was not found. Install it first: https://spicetify.app/docs/getting-started" -ForegroundColor Red
    exit 1
}

# "spicetify -c" prints the path of the config file.
$ExtDir = Join-Path (Split-Path -Parent (& $SpicetifyBin -c)) "Extensions"

New-Item -ItemType Directory -Force -Path $ExtDir | Out-Null
Copy-Item -Force $SourceFile (Join-Path $ExtDir "who-added-this.js")

foreach ($step in @(@("config", "extensions", "who-added-this.js"), @("apply"))) {
    & $SpicetifyBin @step
    if ($LASTEXITCODE -ne 0) {
        Write-Host "spicetify $step failed." -ForegroundColor Red
        exit 1
    }
}

Write-Host "Who Added This?! is installed." -ForegroundColor Green
