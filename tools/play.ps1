param(
    [string]$StarCraftHome = $env:SC2_CASC_ROOT,
    [string]$Build = 'AttackOnHero'
)
$ErrorActionPreference = 'Stop'
if (-not $StarCraftHome) {
    $info = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'StarCraft II\ExecuteInfo.txt'
    if ((Test-Path -LiteralPath $info) -and
        ((Get-Content -LiteralPath $info -TotalCount 1) -match '^executable\s*=\s*(.+)\\Versions\\Base\d+\\SC2(_x64)?\.exe\s*$')) {
        $StarCraftHome = $Matches[1]
    } else { throw 'Set -StarCraftHome to the StarCraft II installation directory.' }
}
if ($Build -notmatch '^[a-zA-Z0-9_-]+$') { throw 'Invalid build name' }
$client = Join-Path $StarCraftHome 'Support64\SC2Switcher_x64.exe'
$map = Join-Path (Split-Path -Parent $PSScriptRoot) "dist\$Build.SC2Map"
foreach ($file in @($client, $map)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file $file" }
}
if (Get-Process -Name SC2_x64 -ErrorAction SilentlyContinue) {
    throw 'Close the running StarCraft II session before starting another local map.'
}
Start-Process -FilePath $client -WorkingDirectory $StarCraftHome -ArgumentList @('-run', ('"' + $map + '"'), '-displaymode', '0', '-speed', '4') -WindowStyle Normal
