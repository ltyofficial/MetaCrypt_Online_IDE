#!/bin/bash
# Build rddetector for Linux (used in Docker)
# Run this script on Windows with Git Bash or in WSL
# Or run the equivalent PowerShell commands

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "Building rddetector for Linux (amd64)..."
GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go build -ldflags "-s -w" -o rddetector .

echo "Done! Built: rddetector"
file rddetector 2>/dev/null || echo "(file command not available)"
