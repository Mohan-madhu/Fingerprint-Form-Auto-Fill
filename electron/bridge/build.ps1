$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$bridgeDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$source = Join-Path $bridgeDir 'FpBridge.cs'
$sdk = Join-Path $bridgeDir 'MANTRA.MFS100.dll'
$output = Join-Path $bridgeDir 'FpBridge.exe'

$compilerCandidates = @(
  (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
  (Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
)
$compiler = $compilerCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1

if (-not $compiler) {
  throw 'C# compiler not found. Enable/install .NET Framework 4.x.'
}
if (-not (Test-Path -LiteralPath $sdk)) {
  throw "Mantra SDK assembly not found: $sdk"
}

& $compiler /nologo /target:exe /platform:anycpu "/out:$output" "/reference:$sdk" $source
if ($LASTEXITCODE -ne 0) {
  throw "FpBridge compilation failed with exit code $LASTEXITCODE"
}

Write-Host "Built $output"
