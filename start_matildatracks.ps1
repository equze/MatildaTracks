# MatildaTracks local static server — Windows built-in PowerShell fallback.
# Uses TcpListener (not HttpListener), so no administrator URL reservation is needed.
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)
$listener = $null
$port = 8765
for ($candidate = 8765; $candidate -lt 8785; $candidate++) {
    $probe = $null
    try {
        $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $candidate)
        $probe.Start()
        $listener = $probe
        $port = $candidate
        break
    } catch {
        if ($probe) { $probe.Stop() }
    }
}
if (-not $listener) {
    Write-Host 'Не удалось найти свободный локальный порт.' -ForegroundColor Red
    Read-Host 'Нажми Enter для выхода'
    exit 1
}

$url = "http://127.0.0.1:$port/index.html"
Write-Host ''
Write-Host 'MatildaTracks запущен.' -ForegroundColor Cyan
Write-Host "Адрес: $url" -ForegroundColor Green
Write-Host 'Не закрывай это окно, пока пользуешься сайтом.'
Write-Host 'Для остановки нажми Ctrl+C.'
Start-Process $url

$mime = @{
    '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8'
    '.json'='application/json; charset=utf-8'; '.txt'='text/plain; charset=utf-8'; '.mp3'='audio/mpeg'; '.m4a'='audio/mp4'
    '.aac'='audio/aac'; '.wav'='audio/wav'; '.ogg'='audio/ogg'; '.flac'='audio/flac'; '.opus'='audio/ogg'
    '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.gif'='image/gif'; '.avif'='image/avif'; '.svg'='image/svg+xml'
    '.ico'='image/x-icon'; '.woff'='font/woff'; '.woff2'='font/woff2'; '.ttf'='font/ttf'
}

function Write-HttpResponse([System.IO.Stream]$stream, [int]$status, [string]$reason, [string]$contentType, [byte[]]$body) {
    $header = "HTTP/1.1 $status $reason`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
}

try {
    while ($listener) {
        $client = $listener.AcceptTcpClient()
        $network = $client.GetStream()
        $reader = $null
        try {
            $reader = New-Object System.IO.StreamReader($network, [System.Text.Encoding]::ASCII, $false, 4096, $true)
            $requestLine = $reader.ReadLine()
            if (-not $requestLine) { continue }
            $requestParts = $requestLine.Split(' ')
            if ($requestParts.Length -lt 2) { continue }
            $method = $requestParts[0].ToUpperInvariant()
            $target = $requestParts[1]
            $headers = @{}
            while ($true) {
                $line = $reader.ReadLine()
                if ($null -eq $line -or $line -eq '') { break }
                $separator = $line.IndexOf(':')
                if ($separator -gt 0) { $headers[$line.Substring(0, $separator).Trim().ToLowerInvariant()] = $line.Substring($separator + 1).Trim() }
            }
            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                Write-HttpResponse $network 405 'Method Not Allowed' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('405 Method Not Allowed'))
                continue
            }

            $uri = [Uri]::new("http://127.0.0.1:$port$target")
            $relative = [Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))
            if ([string]::IsNullOrWhiteSpace($relative)) { $relative = 'index.html' }
            $candidatePath = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
            $rootPrefix = $root + [System.IO.Path]::DirectorySeparatorChar
            if (-not ($candidatePath.Equals($root, [System.StringComparison]::OrdinalIgnoreCase) -or $candidatePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase))) {
                Write-HttpResponse $network 403 'Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('403 Forbidden'))
                continue
            }
            if (-not (Test-Path -LiteralPath $candidatePath -PathType Leaf)) {
                Write-HttpResponse $network 404 'Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('404 Not Found'))
                continue
            }

            $fileInfo = Get-Item -LiteralPath $candidatePath
            $ext = $fileInfo.Extension.ToLowerInvariant()
            $contentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
            $start = 0L
            $end = [Math]::Max(0L, $fileInfo.Length - 1)
            $partial = $false
            $invalidRange = $false
            if ($headers.ContainsKey('range') -and $headers['range'] -match '^bytes=(\d*)-(\d*)$') {
                if ($Matches[1] -ne '') { $start = [Int64]$Matches[1] }
                if ($Matches[2] -ne '') { $end = [Int64]$Matches[2] }
                if ($Matches[1] -eq '' -and $Matches[2] -ne '') {
                    $suffixLength = [Int64]$Matches[2]
                    $start = [Math]::Max(0L, $fileInfo.Length - $suffixLength)
                    $end = $fileInfo.Length - 1
                }
                if ($start -gt $end -or $start -ge $fileInfo.Length) { $invalidRange = $true }
                else { $end = [Math]::Min($end, $fileInfo.Length - 1); $partial = $true }
            }
            if ($invalidRange) {
                $header = "HTTP/1.1 416 Range Not Satisfiable`r`nContent-Range: bytes */$($fileInfo.Length)`r`nContent-Length: 0`r`nConnection: close`r`n`r`n"
                $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
                $network.Write($headerBytes, 0, $headerBytes.Length)
                continue
            }
            $length = [Math]::Max(0L, $end - $start + 1)
            $status = if ($partial) { 206 } else { 200 }
            $reason = if ($partial) { 'Partial Content' } else { 'OK' }
            $contentRange = if ($partial) { "Content-Range: bytes $start-$end/$($fileInfo.Length)`r`n" } else { '' }
            $header = "HTTP/1.1 $status $reason`r`nContent-Type: $contentType`r`nContent-Length: $length`r`nAccept-Ranges: bytes`r`n$contentRange`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`n`r`n"
            $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
            $network.Write($headerBytes, 0, $headerBytes.Length)
            if ($method -eq 'GET' -and $length -gt 0) {
                $fileStream = [System.IO.File]::OpenRead($candidatePath)
                try {
                    [void]$fileStream.Seek($start, [System.IO.SeekOrigin]::Begin)
                    $buffer = New-Object byte[] 65536
                    $remaining = $length
                    while ($remaining -gt 0) {
                        $read = $fileStream.Read($buffer, 0, [int][Math]::Min($buffer.Length, $remaining))
                        if ($read -le 0) { break }
                        $network.Write($buffer, 0, $read)
                        $remaining -= $read
                    }
                } finally { $fileStream.Dispose() }
            }
        } catch {
            try { Write-HttpResponse $network 500 'Internal Server Error' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('500 Internal Server Error')) } catch { }
        } finally {
            if ($reader) { $reader.Dispose() }
            $network.Dispose()
            $client.Close()
        }
    }
} finally { if ($listener) { $listener.Stop() } }
