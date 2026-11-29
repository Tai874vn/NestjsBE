# Main PC: copy the production database to F:\JobAura_DB_Backups (also a backup). Then move the file by USB.
$ErrorActionPreference = 'Stop'
$f = "jobaura-prod-copy-$(Get-Date -Format yyyyMMdd-HHmm).dump"
docker exec jobaura-postgres-1 pg_dump -U jobaura -d jobaura -Fc -f /tmp/$f
docker cp "jobaura-postgres-1:/tmp/$f" "F:\JobAura_DB_Backups\$f"
docker exec jobaura-postgres-1 rm /tmp/$f
Write-Host "Done: F:\JobAura_DB_Backups\$f  (copy it to the laptop by USB)"
