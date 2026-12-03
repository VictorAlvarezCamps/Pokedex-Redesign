$ErrorActionPreference = 'Stop'

$projectDir = Split-Path -Parent $PSScriptRoot
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (-not (Test-Path $csc)) {
    throw "No se encontró el compilador de .NET Framework en $csc"
}

& $csc /nologo /target:winexe /optimize+ /codepage:65001 /platform:anycpu `
    /out:"$projectDir\Pokedex-Redesign.exe" `
    /win32icon:"$projectDir\build\favicon.ico" `
    /r:System.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll `
    "$PSScriptRoot\Program.cs"

if ($LASTEXITCODE -ne 0) {
    throw "La compilación falló con código $LASTEXITCODE"
}

Write-Host "Listo: $projectDir\Pokedex-Redesign.exe"
