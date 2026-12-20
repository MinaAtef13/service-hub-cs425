# Sets the database URL (and JWT_SECRET where needed) of every teammate service on Vercel (Production).
#
# All services share one Atlas cluster and each has its own database, so every <NAME>_DATABASE_URL is
# derived from AUTH_DATABASE_URL in the local .env by replacing the database name only.
# Values are piped straight to the Vercel CLI and never printed.
#
#   powershell -ExecutionPolicy Bypass -File scripts\push-team-env-to-vercel.ps1            # set everything
#   powershell -ExecutionPolicy Bypass -File scripts\push-team-env-to-vercel.ps1 -DryRun    # only show what would be set
#
# Vercel applies new values to new deployments only, so redeploy the projects afterwards.
param([switch]$DryRun)

$scope = 'service-team2'
$mainProject = 'service-hub-cs425'

# Vercel project -> services whose database URL it needs.
$projects = [ordered]@{
  'service-hub-cs425'    = @('projects', 'comments', 'chat', 'presence', 'documents', 'activity', 'meetings', 'webhooks')
  'service-hub-polls'    = @('polls')
  'service-hub-votes'    = @('votes')
  'service-hub-timelogs' = @('timelogs')
  'service-hub-reports'  = @('reports')
}

Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path '.env')) { Write-Error ".env not found in $(Get-Location)"; exit 1 }
if (-not (Test-Path '.vercel\project.json')) { Write-Error 'Run "vercel.cmd link" first.'; exit 1 }

$values = @{}
foreach ($line in Get-Content '.env') {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') { $values[$Matches[1]] = $Matches[2].Trim('"') }
}

$urlPattern = '^(mongodb(?:\+srv)?://[^/]+/)[^?]*(\?.*)?$'
if ($values['AUTH_DATABASE_URL'] -notmatch $urlPattern) { Write-Error 'AUTH_DATABASE_URL in .env is missing or is not a MongoDB URL.'; exit 1 }
$urlStart = $Matches[1]
$urlOptions = $Matches[2]
if (-not $values['JWT_SECRET']) { Write-Error 'JWT_SECRET is missing in .env.'; exit 1 }

$failed = 0
function Set-ProductionVariable([string]$Project, [string]$Name, [string]$Value, [string]$Note) {
  if ($DryRun) { Write-Host "would set $Name on $Project $Note"; return }
  $Value | & vercel.cmd env add $Name production --force *> $null
  if ($LASTEXITCODE -eq 0) { Write-Host "set $Name on $Project $Note" }
  else { Write-Warning "failed to set $Name on $Project"; $script:failed++ }
}

# VERCEL_ORG_ID and VERCEL_PROJECT_ID select the target project without changing this folder's .vercel link.
$oldOrg = $env:VERCEL_ORG_ID
$oldProject = $env:VERCEL_PROJECT_ID
try {
  $orgId = (Get-Content '.vercel\project.json' -Raw | ConvertFrom-Json).orgId
  foreach ($project in $projects.Keys) {
    $env:VERCEL_ORG_ID = $null
    $env:VERCEL_PROJECT_ID = $null
    $info = (& vercel.cmd api "/v9/projects/$project" --scope $scope --raw) -join "`n" | ConvertFrom-Json
    if (-not $info.id) { Write-Warning "project $project was not found, skipped"; $failed++; continue }
    $env:VERCEL_ORG_ID = $orgId
    $env:VERCEL_PROJECT_ID = $info.id

    if ($project -ne $mainProject) { Set-ProductionVariable $project 'JWT_SECRET' $values['JWT_SECRET'] '' }
    foreach ($service in $projects[$project]) {
      Set-ProductionVariable $project "$($service.ToUpper())_DATABASE_URL" "$urlStart$service$urlOptions" "(database $service)"
    }
  }
}
finally {
  $env:VERCEL_ORG_ID = $oldOrg
  $env:VERCEL_PROJECT_ID = $oldProject
}

if ($failed) { Write-Warning "$failed item(s) failed. Run the script again."; exit 1 }
Write-Host 'Done. Redeploy the projects so the new values take effect.'
