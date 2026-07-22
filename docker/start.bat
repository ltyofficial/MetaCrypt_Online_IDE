@echo off
echo Building services...
docker compose build backend
docker compose build frontend
if %ERRORLEVEL% NEQ 0 (
    echo Build failed. Please check the error messages above.
    exit /b %ERRORLEVEL%
)
echo Starting services...
docker compose up -d
echo.
echo Services are starting. MySQL initialization may take 30-60 seconds on first run.
echo If you see a 502 error initially, please wait for MySQL to become ready.
echo Access the IDE at: http://localhost:8888
echo.
