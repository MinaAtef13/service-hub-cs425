# Copies selected variables from the local .env file into the linked Vercel project
# (Production and Preview). Values are piped straight to the Vercel CLI and never printed.
# Run from anywhere:   powershell -ExecutionPolicy Bypass -File scripts\push-env-to-vercel.ps1 NAME1 NAME2 ...
# With no names it pushes the variables the team-lead services need.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Names)

if (-not $Names -or $Names.Count -eq 0) {
  $Names = @('JWT_SECRET', 'AUTH_DATABASE_URL', 'NOTIFICATIONS_DATABASE_URL')
}

# Always work from the repository root (where .env and the .vercel link live), wherever it is run from.
Set-Location (Split-Path -Parent $PSScriptRoot)
$envFile = Join-Path (Get-Location) '.env'
if (-not (Test-Path $envFile)) { Write-Error ".env not found in $(Get-Location)"; exit 1 }

$values = @{}
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') { $values[$Matches[1]] = $Matches[2].Trim('"') }
}

foreach ($name in $Names) {
  if (-not $values.ContainsKey($name) -or -not $values[$name]) { Write-Warning "$name is missing or empty in .env, skipped"; continue }
  foreach ($target in 'production', 'preview') {
    & vercel.cmd env rm $name $target --yes *> $null
    $values[$name] | & vercel.cmd env add $name $target *> $null
    if ($LASTEXITCODE -eq 0) { Write-Host "set $name ($target)" } else { Write-Warning "failed to set $name ($target)" }
  }
}
