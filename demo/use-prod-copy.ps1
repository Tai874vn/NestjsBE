# Laptop: load a production copy into the local database (port 5434) and start the backend.
# Usage:  .\demo\use-prod-copy.ps1 D:\path\to\jobaura-prod-copy-....dump
param([Parameter(Mandatory = $true)][string]$Dump)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)          # backend folder
docker compose -f demo\compose.dev.yaml up -d
do { Start-Sleep 1 } until ((docker exec jobaura-dev-postgres-1 pg_isready -U jobaura -d jobaura_dev) -match 'accepting')
docker cp $Dump jobaura-dev-postgres-1:/tmp/prod.dump
docker exec jobaura-dev-postgres-1 pg_restore -U jobaura -d jobaura_dev --clean --if-exists --no-owner /tmp/prod.dump
docker exec jobaura-dev-postgres-1 rm /tmp/prod.dump
npx prisma generate
npm run start:dev
