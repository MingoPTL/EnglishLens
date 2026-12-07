param([switch]$UseGpu)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& .\.venv-ram\Scripts\python.exe deploy/prepare.py
if ($LASTEXITCODE -ne 0) { throw 'Không tạo được bản Vercel.' }
$surveyCompose = @('-f', 'compose.yaml')
$surveyDevice = 'cuda'
if (-not $UseGpu) {
    $surveyCompose += @('-f', 'compose.cpu.yaml')
    $surveyDevice = 'cpu'
}
docker compose @surveyCompose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'Docker chưa sẵn sàng. Mở Docker Desktop và thử lại.' }
docker compose @surveyCompose up -d --wait backend
if ($LASTEXITCODE -ne 0) { throw 'Backend chưa đạt kiểm tra sức khỏe.' }
& .\.venv-ram\Scripts\python.exe -X utf8 deploy/verify.py http://127.0.0.1:7861 --local --device $surveyDevice
if ($LASTEXITCODE -ne 0) { throw 'AI chưa chạy được. Xem docker compose logs backend trước khi mở khảo sát.' }
$surveyTunnel = $null
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    $surveyLogs = docker compose logs --no-color tunnel 2>&1 | Out-String
    $surveyMatches = [regex]::Matches($surveyLogs, 'https://[a-z0-9-]+\.trycloudflare\.com')
    if ($surveyMatches.Count -gt 0) {
        $surveyTunnel = $surveyMatches[$surveyMatches.Count - 1].Value
        try {
            $surveyHealth = Invoke-RestMethod "$surveyTunnel/healthz" -TimeoutSec 10
            if ($surveyHealth.ok) { break }
        } catch {}
        $surveyTunnel = $null
    }
    Start-Sleep -Seconds 2
}
if (-not $surveyTunnel) { throw 'Chưa có URL tunnel. Xem docker compose logs tunnel.' }
Push-Location deploy/site
try {
    $surveyTunnel | npx --yes vercel@latest env add BACKEND_URL --environment production --force --yes
    if ($LASTEXITCODE -ne 0) { throw 'Không cập nhật được BACKEND_URL. Kiểm tra đăng nhập Vercel.' }
    npx --yes vercel@latest deploy --prod --yes
    if ($LASTEXITCODE -ne 0) { throw 'Vercel deploy thất bại.' }
} finally { Pop-Location }
Write-Host 'Giữ máy bật và Docker chạy trong suốt buổi khảo sát. Dừng bằng docker compose down.'
