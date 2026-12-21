# Build short local audio cues for webOS builds without speechSynthesis.
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '../dist/app/voice'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$speaker = New-Object -ComObject SAPI.SpVoice
$voices = $speaker.GetVoices('Language=409')
if (!$voices.Count) {throw 'No local English voice available'}
$greeting = if ($env:T3WEBOS_VIEWER) { ", $env:T3WEBOS_VIEWER" } else { '' }
$lines = [ordered]@{
    intro = "Good evening$greeting. Here is your evening bulletin."
    quiet = 'No activity recorded today. Enjoy your evening.'
    project = 'In this project today,'
    thread = 'thread was active.'
    threads = 'threads were active.'
    finish = 'thread finished.'
    finishes = 'threads finished.'
    waiting = 'thread needs your input.'
    decisions = 'threads need your input.'
    clear = 'No decisions are waiting.'
    error = 'A run failed. Press OK to see what happened.'
    action = "Over to you$greeting. Press the blue button to review this request."
    many = 'More than nine hundred and ninety-nine'
    hundred = 'hundred'
}
foreach ($n in (0..19) + (2..9 | ForEach-Object { $_ * 10 })) { $lines["n$n"] = "$n" }
foreach ($key in $lines.Keys) {
    $path = Join-Path $folder "$key.wav"
    $speaker.Voice = $voices.Item([int]($voices.Count -gt 1 -and $key -in 'project','thread','threads'))
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open($path,3,$false)
    try {
        $speaker.AudioOutputStream = $stream
        $null = $speaker.Speak($lines[$key], 16) # Speak the name as plain text, never as XML.
    } finally {
        $stream.Close()
    }
}
