@echo off
REM Build rddetector for Linux (used in Docker)
REM Run this script on Windows with Go installed

cd /d "%~dp0"

echo Building rddetector for Linux (amd64)...
set GOOS=linux
set GOARCH=amd64
set CGO_ENABLED=0
go build -ldflags "-s -w" -o rddetector .

if %errorlevel% neq 0 (
    echo Build failed!
    exit /b 1
)

echo Done! Built: rddetector
