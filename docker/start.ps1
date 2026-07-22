$ErrorActionPreference = 'Stop'

Write-Host 'Building services...' -ForegroundColor Cyan
docker compose build backend
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Backend build failed.' -ForegroundColor Red
    exit $LASTEXITCODE
}
docker compose build frontend
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Frontend build failed.' -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host 'Starting services...' -ForegroundColor Cyan
docker compose up -d
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Startup failed.' -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host ''
Write-Host 'Services are starting. MySQL initialization may take 30-60 seconds on first run.' -ForegroundColor Yellow
Write-Host 'If you see a 502 error initially, please wait for MySQL to become ready.' -ForegroundColor Yellow
Write-Host 'Access the IDE at: http://localhost:8888' -ForegroundColor Green
Write-Host ''
