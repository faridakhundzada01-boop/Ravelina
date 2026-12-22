#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$pythonPath = Join-Path $repoRoot 'backend\.venv\Scripts\python.exe'
$cloudflared = $null
$serverProcess = $null
$tunnelProcess = $null
$originalLocation = Get-Location

try {
    Set-Location -LiteralPath $repoRoot
    if (-not (Test-Path -LiteralPath $pythonPath)) {
        & py.exe -3.12 -m venv (Join-Path $repoRoot 'backend\.venv')
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python environment.' }
    }
    & $pythonPath -c 'import fastapi, uvicorn, PIL, httpx, gradio_client' 2>$null
    if ($LASTEXITCODE -ne 0) {
        & $pythonPath -m pip install -r (Join-Path $repoRoot 'backend\requirements.txt')
        if ($LASTEXITCODE -ne 0) { throw 'Could not install backend dependencies.' }
    }
    & $pythonPath -c 'import qrcode, PIL' 2>$null
    if ($LASTEXITCODE -ne 0) {
        & $pythonPath -m pip install 'qrcode[pil]'
        if ($LASTEXITCODE -ne 0) { throw 'Could not install the QR code dependency.' }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $repoRoot 'node_modules'))) {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Could not install frontend dependencies.' }
    }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

    $existing = Get-NetTCPConnection -State Listen -LocalPort 7860 -ErrorAction SilentlyContinue
    if ($existing) { throw 'Port 7860 is already in use. Stop the other server and retry.' }

    $installed = Get-Command cloudflared.exe -ErrorAction SilentlyContinue
    if ($installed) {
        $cloudflared = $installed.Source
    } else {
        $cloudDir = Join-Path $env:LOCALAPPDATA 'Ravelina'
        New-Item -ItemType Directory -Path $cloudDir -Force | Out-Null
        $cloudflared = Join-Path $cloudDir 'cloudflared-2026.12.1.exe'
        $expectedHash = 'a2d069c637a199e208a83fc38247ae7cccd128d90d2335ed74f31224cb83db3b'
        if (-not (Test-Path -LiteralPath $cloudflared) -or (Get-FileHash -LiteralPath $cloudflared -Algorithm SHA256).Hash -ne $expectedHash) {
            $download = "$cloudflared.download"
            try {
                Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/cloudflare/cloudflared/releases/download/2026.12.1/cloudflared-windows-amd64.exe' -OutFile $download
                if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ne $expectedHash) { throw 'Cloudflare download checksum failed.' }
                Move-Item -LiteralPath $download -Destination $cloudflared -Force
            } finally {
                if (Test-Path -LiteralPath $download) { Remove-Item -LiteralPath $download -Force }
            }
        }
    }

    $serverInfo = New-Object System.Diagnostics.ProcessStartInfo
    $serverInfo.FileName = $pythonPath
    $serverInfo.Arguments = '-m uvicorn app:app --app-dir "' + (Join-Path $repoRoot 'deploy\hf-space') + '" --host 127.0.0.1 --port 7860 --no-access-log --log-level critical'
    $serverInfo.WorkingDirectory = $repoRoot
    $serverInfo.UseShellExecute = $false
    $serverInfo.CreateNoWindow = $true
    $serverInfo.EnvironmentVariables['RAVELINA_STATIC_ROOT'] = Join-Path $repoRoot 'dist'
    $serverInfo.EnvironmentVariables['TRYON_PROVIDER'] = 'local'
    $serverInfo.EnvironmentVariables['AVATAR_3D_PROVIDER'] = 'local'
    $serverProcess = [System.Diagnostics.Process]::Start($serverInfo)
    $ready = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($serverProcess.HasExited) { throw 'The local server exited during startup.' }
        try { $ready = (Invoke-RestMethod -Uri 'http://127.0.0.1:7860/health' -TimeoutSec 2).status -eq 'ok' } catch { }
        if ($ready) { break }
        Start-Sleep -Milliseconds 500
    }
    if (-not $ready) { throw 'The local server did not become healthy.' }

    $tunnelInfo = New-Object System.Diagnostics.ProcessStartInfo
    $tunnelInfo.FileName = $cloudflared
    $tunnelInfo.Arguments = 'tunnel --protocol http2 --edge-ip-version 4 --url http://127.0.0.1:7860'
    $tunnelInfo.WorkingDirectory = $repoRoot
    $tunnelInfo.UseShellExecute = $false
    $tunnelInfo.CreateNoWindow = $true
    $tunnelInfo.RedirectStandardOutput = $true
    $tunnelInfo.RedirectStandardError = $true
    $url = $null
    $rateLimited = $false
    for ($launch = 0; $launch -lt 3 -and -not $url; $launch++) {
        $tunnelProcess = [System.Diagnostics.Process]::Start($tunnelInfo)
        $stdout = $tunnelProcess.StandardOutput.ReadLineAsync()
        $stderr = $tunnelProcess.StandardError.ReadLineAsync()
        $deadline = [DateTime]::UtcNow.AddMinutes(2)
        while (-not $url -and [DateTime]::UtcNow -lt $deadline) {
            if ($stdout.IsCompleted) {
                $line = $stdout.Result
                if ($line -match 'https://[a-z0-9-]+\.trycloudflare\.com') { $url = $Matches[0] }
                if ($line -match '(?<![0-9])429(?![0-9])') { $rateLimited = $true }
                if ($null -ne $line) { $stdout = $tunnelProcess.StandardOutput.ReadLineAsync() }
            }
            if ($stderr.IsCompleted) {
                $line = $stderr.Result
                if ($line -match 'https://[a-z0-9-]+\.trycloudflare\.com') { $url = $Matches[0] }
                if ($line -match '(?<![0-9])429(?![0-9])') { $rateLimited = $true }
                if ($null -ne $line) { $stderr = $tunnelProcess.StandardError.ReadLineAsync() }
            }
            if ($tunnelProcess.HasExited -and $stdout.IsCompleted -and $stderr.IsCompleted) { break }
            if (-not $url) { Start-Sleep -Milliseconds 200 }
        }
        if (-not $url) {
            if (-not $tunnelProcess.HasExited) { $tunnelProcess.Kill(); $tunnelProcess.WaitForExit() }
            $tunnelProcess.Dispose()
            $tunnelProcess = $null
            if ($launch -lt 2) {
                Write-Host 'Cloudflare tunnel unavailable. Retrying...'
                Start-Sleep -Seconds (5 * [Math]::Pow(2, $launch))
            }
        }
    }
    if (-not $url) {
        if ($rateLimited) { throw 'Cloudflare returned HTTP 429. Please wait and try again.' }
        throw 'Cloudflare did not provide a Quick Tunnel URL.'
    }
    Write-Host "Quick Tunnel created: $url. Checking connectivity..."

    $publicReady = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($tunnelProcess.HasExited -or $serverProcess.HasExited) { throw 'The tunnel or server stopped.' }
        # Keep the tunnel's output pipes drained while it establishes the connection.
        while ($stdout.IsCompleted -and $null -ne $stdout.Result) { $stdout = $tunnelProcess.StandardOutput.ReadLineAsync() }
        while ($stderr.IsCompleted -and $null -ne $stderr.Result) { $stderr = $tunnelProcess.StandardError.ReadLineAsync() }
        try { $publicReady = (Invoke-RestMethod -Uri "$url/health" -TimeoutSec 4).status -eq 'ok' } catch { }
        if ($publicReady) { break }
        Start-Sleep -Seconds 1
    }
    if (-not $publicReady) { throw 'The public tunnel did not become healthy.' }
    $qrPath = Join-Path $repoRoot 'ravelina-qr.png'
    & $pythonPath (Join-Path $repoRoot 'scripts\make_qr.py') $url --output $qrPath
    if ($LASTEXITCODE -ne 0) { throw 'Could not generate the QR code.' }
    Write-Host "`nLive pitch: $url`nQR code: $qrPath`nKeep this window open. Press Ctrl+C to stop."
    Write-Host 'This Quick Tunnel URL changes whenever the launcher restarts.'
    while (-not $serverProcess.HasExited -and -not $tunnelProcess.HasExited) {
        while ($stdout.IsCompleted -and $null -ne $stdout.Result) { $stdout = $tunnelProcess.StandardOutput.ReadLineAsync() }
        while ($stderr.IsCompleted -and $null -ne $stderr.Result) { $stderr = $tunnelProcess.StandardError.ReadLineAsync() }
        Start-Sleep -Milliseconds 250
    }
    throw 'The tunnel or local server stopped.'
} finally {
    foreach ($process in @($tunnelProcess, $serverProcess)) {
        if ($process -and -not $process.HasExited) { $process.Kill(); $process.WaitForExit() }
        if ($process) { $process.Dispose() }
    }
    Set-Location -LiteralPath $originalLocation
}
