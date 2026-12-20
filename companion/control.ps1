# Per-user install and controls. Run from the checkout with PowerShell 7.
param(
    [Parameter(Mandatory, Position=0)]
    [ValidateSet('Pair','Install','Status','Test','Start','Stop','Disable')]
    [string]$Action,
    [ipaddress]$TV,
    [ValidateRange(1,65535)][int]$Port = 3773,
    [ValidateSet('attention','problems','work','agents','background','changes','connection','all')]
    [string[]]$Events = @('attention'),
    [ValidatePattern('^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$')]
    [string]$Quiet
)
$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'T3WebOS'
$root = Join-Path $base 'companion'
$scriptPath = Join-Path $root 'notify.py'
$stopPath = Join-Path $root 'stop'
$statusPath = Join-Path $root 'status.json'
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'T3WebOS Notifications.lnk'

function Get-ListenerStatus {
    if (Test-Path -LiteralPath $statusPath) {
        $data = Get-Content -LiteralPath $statusPath -Raw | ConvertFrom-Json
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$data.pid)"
        if ($process.Name -eq 'pythonw.exe' -and $process.CommandLine.Contains($scriptPath)) {
            return $data
        }
    }
}

function Stop-Listener {
    if (!(Test-Path -LiteralPath $root)) { return }
    Set-Content -LiteralPath $stopPath -Value 'stop'
    try {
        $data = Get-ListenerStatus
        if ($data) {
            # The process may already have exited between the CIM query and Wait-Process.
            try {
                Wait-Process -Id $data.pid -Timeout 60
            } catch {
                if (Get-ListenerStatus) { throw }
            }
        }
    } finally {
        # Even a failed stop must not disable the next sign-in.
        Remove-Item -LiteralPath $stopPath
    }
}

function Start-Listener {
    if (!(Test-Path -LiteralPath $scriptPath)) { throw 'Install the companion first.' }
    Remove-Item -LiteralPath $stopPath -ErrorAction SilentlyContinue
    if (Get-ListenerStatus) { return }
    $exe = (Get-Command pythonw.exe).Source
    Start-Process -FilePath $exe -ArgumentList ('-B "' + $scriptPath + '"') -WorkingDirectory $root -WindowStyle Hidden
    foreach ($attempt in 1..20) {
        Start-Sleep -Milliseconds 500
        $data = Get-ListenerStatus
        if ($data -and $data.state -ne 'Connecting') { return }
    }
    if (!$data) { throw 'The listener did not start.' }
}

if ($Action -in 'Install','Pair') {
    if (!$TV -or $TV.AddressFamily -ne 'InterNetwork') { throw 'Specify the TV IPv4 address with -TV.' }
    New-Item -ItemType Directory -Path $root -Force | Out-Null
    python.exe -B -c 'from websockets.sync.client import connect'
    if ($LASTEXITCODE) { throw 'Install companion/requirements.txt first.' }
}
switch ($Action) {
    'Pair' {
        Write-Output 'Confirm the controller on the TV if prompted.'
        python.exe -B (Join-Path $PSScriptRoot 'notify.py') pair $TV.IPAddressToString
        if ($LASTEXITCODE) { throw 'Pairing failed.' }
        Write-Output 'Controller registered.'
        return
    }
    'Install' {
        if (!$Events.Count) { throw 'Choose at least one notification group.' }
        if (!(Test-Path -LiteralPath (Join-Path $base "$TV.dpapi"))) { throw 'Run Pair first.' }
        if (!(Test-Path -LiteralPath "$env:USERPROFILE\.t3\bin\t3.cmd")) { throw 'Install the T3 desktop CLI first.' }
        if ($Quiet -and $Quiet.Substring(0,5) -eq $Quiet.Substring(6)) { throw 'Choose different quiet hours.' }
        Stop-Listener
        foreach ($file in 'alerts.py','events.py','feed.py','tv.py','notify.py') {
            Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $root -Force
        }
        @{tv=$TV.IPAddressToString; port=$Port; quiet=$Quiet; events=@($Events.ToLowerInvariant())} | ConvertTo-Json |
            Set-Content -LiteralPath (Join-Path $root 'settings.json') -Encoding utf8
        $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
        $shortcut.TargetPath = (Get-Command pythonw.exe).Source
        $shortcut.Arguments = '-B "' + $scriptPath + '"'
        $shortcut.WorkingDirectory = $root
        $shortcut.WindowStyle = 7
        $shortcut.Save()
        Start-Listener
    }
    'Test' {
        python.exe -B $scriptPath test
        if ($LASTEXITCODE) { throw 'Toast not confirmed.' }
        Write-Output 'The TV accepted the test toast.'
        return
    }
    'Stop' { Stop-Listener }
    'Start' { Start-Listener }
    'Disable' {
        Stop-Listener
        if (Test-Path -LiteralPath $link) { Remove-Item -LiteralPath $link }
    }
}
$data = Get-ListenerStatus
if (!$data) { $data = [pscustomobject]@{state='Stopped'} }
$data | Select-Object *, @{Name='AtSignIn'; Expression={Test-Path -LiteralPath $link}}
