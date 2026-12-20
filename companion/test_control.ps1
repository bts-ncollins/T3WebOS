# Exercise Stop with an isolated status directory and simulated process races.
$ErrorActionPreference = 'Stop'
$control = Join-Path $PSScriptRoot 'control.ps1'
$original = $env:LOCALAPPDATA
$sandbox = [System.IO.Directory]::CreateTempSubdirectory('t3webos-stop-')
$fixture = Join-Path $sandbox.FullName 'T3WebOS/companion'
$marker = Join-Path $fixture 'stop'
$listener = [pscustomobject]@{ running = $true; waits = 0; timeout = $false }

function Get-CimInstance {
    param($ClassName, $Filter)
    if ($listener.running) {
        [pscustomobject]@{ Name = 'pythonw.exe'; CommandLine = (Join-Path $fixture 'notify.py') }
    }
}

function Wait-Process {
    param($Id, $Timeout)
    if (!(Test-Path -LiteralPath $marker)) { throw 'Missing stop signal' }
    $listener.waits++
    if ($listener.timeout) { throw 'Listener still running' }
    $listener.running = $false
    throw 'Process already exited'
}

try {
    $env:LOCALAPPDATA = $sandbox.FullName
    & $control Stop | Out-Null
    if (Test-Path -LiteralPath $fixture) { throw 'Stop should not create an installation' }

    New-Item -ItemType Directory -Path $fixture -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $fixture 'status.json') -Value '{"pid":12345}'
    & $control Stop | Out-Null
    if ($listener.waits -ne 1 -or (Test-Path -LiteralPath $marker)) { throw 'Exit race left stop pending' }

    $listener.running = $listener.timeout = $true
    try {
        & $control Stop | Out-Null
        throw 'Timeout was dismissed'
    } catch {
        if ($_.Exception.Message -ne 'Listener still running') { throw }
    }
    if (Test-Path -LiteralPath $marker) { throw 'Timeout left stop pending' }
    Write-Output 'PASS Stop before install, process exit race and timeout cleanup'
} finally {
    $env:LOCALAPPDATA = $original
    if ($sandbox.Parent.FullName -eq [System.IO.Path]::TrimEndingDirectorySeparator([System.IO.Path]::GetTempPath()) -and
        $sandbox.Name.StartsWith('t3webos-stop-')) {
        Remove-Item -LiteralPath $sandbox.FullName -Recurse -Force
    }
}
