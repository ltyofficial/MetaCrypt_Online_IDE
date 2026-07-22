$ErrorActionPreference = 'Stop'

# Docker Desktop 4.82 / Compose v2 may fail on `docker compose up --build`
# with a BuildKit gRPC session error on Windows. Force the classic builder
# for a reviewer-friendly one-shot startup path.
$env:COMPOSE_BAKE = 'false'
$env:DOCKER_BUILDKIT = '0'
$env:COMPOSE_DOCKER_CLI_BUILD = '0'

docker compose up -d --build
