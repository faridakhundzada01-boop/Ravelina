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
    & $pythonPath -c "import importlib.util,sys; sys.exit(any(importlib.util.find_spec(n) is None for n in ('fastapi','uvicorn','PIL','httpx','gradio_client')))"
    if ($LASTEXITCODE -ne 0) {
        & $pythonPath -m pip install -r (Join-Path $repoRoot 'backend\requirements.txt')
        if ($LASTEXITCODE -ne 0) { throw 'Could not install backend dependencies.' }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $repoRoot 'node_modules'))) {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Could not install frontend dependencies.' }
    }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

    $existing = Get-NetTCPConnection -State Listen -LocalPort 7860 -ErrorAction SilentlyContinue
    if ($existing) { throw 'Port 7860 is already in use. Stop the other server and retry.' }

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

    Write-Host "`nLocal pitch: http://127.0.0.1:7860"
    Write-Host 'Keep this window open. Press Ctrl+C to stop.'
    try {
        $installed = Get-Command cloudflared.exe -CommandType Application -ErrorAction SilentlyContinue
        if ($installed) {
            $cloudflared = $installed.Source
        } else {
            $downloads = Join-Path $env:USERPROFILE 'Downloads'
            foreach ($name in @('cloudflared-windows-amd64.exe', 'cloudflared.exe')) {
                $candidate = Join-Path $downloads $name
                if (Test-Path -LiteralPath $candidate -PathType Leaf) { $cloudflared = $candidate; break }
            }
            if (-not $cloudflared) {
                New-Item -ItemType Directory -Path $downloads -Force | Out-Null
                $destination = Join-Path $downloads 'cloudflared-windows-amd64.exe'
                $temporary = Join-Path $downloads ('cloudflared-' + [guid]::NewGuid().ToString('N') + '.download')
                try {
                    $headers = @{ 'User-Agent' = 'Ravelina-Pitch' }
                    $release = Invoke-RestMethod -Uri 'https://api.github.com/repos/cloudflare/cloudflared/releases/latest' -Headers $headers -TimeoutSec 20
                    $asset = @($release.assets | Where-Object { $_.name -eq 'cloudflared-windows-amd64.exe' })
                    if ($asset.Count -ne 1 -or $asset[0].digest -notmatch '^sha256:([0-9a-fA-F]{64})$') { throw 'Missing release checksum.' }
                    $expectedHash = $Matches[1]
                    $downloadUrl = $asset[0].browser_download_url
                    if ($downloadUrl -notmatch '^https://github\.com/cloudflare/cloudflared/releases/download/[^/]+/cloudflared-windows-amd64\.exe$') { throw 'Invalid release URL.' }
                    Invoke-WebRequest -UseBasicParsing -Uri $downloadUrl -Headers $headers -OutFile $temporary -TimeoutSec 90
                    if ((Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash -ne $expectedHash) { throw 'Cloudflare download checksum failed.' }
                    # Do not overwrite a file created during the download.
                    Move-Item -LiteralPath $temporary -Destination $destination
                    $cloudflared = $destination
                } finally {
                    if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
                }
            }
        }
    } catch {
        $cloudflared = $null
        Write-Host 'Cloudflare is unavailable. The local pitch remains available at http://127.0.0.1:7860.'
    }

    if ($cloudflared) {
        try {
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
                        if ($line -match 'https://[a-z0-9-]+\.trycloudflare\.com(?=$|[\s|])') { $url = $Matches[0] }
                        if ($line -match '(?<![0-9])429(?![0-9])') { $rateLimited = $true }
                        if ($null -ne $line) { $stdout = $tunnelProcess.StandardOutput.ReadLineAsync() }
                    }
                    if ($stderr.IsCompleted) {
                        $line = $stderr.Result
                        if ($line -match 'https://[a-z0-9-]+\.trycloudflare\.com(?=$|[\s|])') { $url = $Matches[0] }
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
            try {
                & $pythonPath -c "import importlib.util,sys; sys.exit(any(importlib.util.find_spec(n) is None for n in ('qrcode','PIL')))"
                if ($LASTEXITCODE -ne 0) {
                    & $pythonPath -m pip install 'qrcode[pil]'
                    if ($LASTEXITCODE -ne 0) { throw 'Could not install the QR code dependency.' }
                }
                & $pythonPath (Join-Path $repoRoot 'scripts\make_qr.py') $url --output $qrPath
                if ($LASTEXITCODE -ne 0) { throw 'Could not generate the QR code.' }
                Write-Host "`nLive pitch: $url`nQR code: $qrPath"
            } catch {
                Write-Host "Live pitch: $url. QR code generation failed."
            }
            Write-Host 'This Quick Tunnel URL changes whenever the launcher restarts.'
        } catch {
            Write-Host 'Cloudflare tunnel unavailable. The local pitch remains available at http://127.0.0.1:7860.'
            if ($tunnelProcess) {
                if (-not $tunnelProcess.HasExited) { $tunnelProcess.Kill(); $tunnelProcess.WaitForExit() }
                $tunnelProcess.Dispose()
                $tunnelProcess = $null
            }
        }
    }
    if (-not $tunnelProcess) { Write-Host 'No new QR code was generated. An older QR code may no longer work.' }
    while (-not $serverProcess.HasExited) {
        if ($tunnelProcess) {
            if ($tunnelProcess.HasExited) {
                $tunnelProcess.Dispose()
                $tunnelProcess = $null
                Write-Host 'Cloudflare tunnel stopped. The local pitch remains available at http://127.0.0.1:7860.'
            } else {
                while ($stdout.IsCompleted -and $null -ne $stdout.Result) { $stdout = $tunnelProcess.StandardOutput.ReadLineAsync() }
                while ($stderr.IsCompleted -and $null -ne $stderr.Result) { $stderr = $tunnelProcess.StandardError.ReadLineAsync() }
            }
        }
        Start-Sleep -Milliseconds 250
    }
    throw 'The local server stopped.'
} finally {
    foreach ($process in @($tunnelProcess, $serverProcess)) {
        if ($process -and -not $process.HasExited) { $process.Kill(); $process.WaitForExit() }
        if ($process) { $process.Dispose() }
    }
    Set-Location -LiteralPath $originalLocation
}
