# ============================================================
# Backup del proyecto Varadero Taxis a otro disco (por defecto D:)
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
# Copia TODO excepto node_modules (se regenera con npm install).
# Conserva .env (claves Supabase) y .git (historial).
# ============================================================

$origen = Split-Path -Parent $PSScriptRoot
$destino = "D:\varadero-taxis-backup"
if ($args.Length -gt 0) { $destino = $args[0] }

Write-Host "Origen : $origen"
Write-Host "Destino: $destino"

if (Test-Path $destino) {
  Write-Host "El destino ya existe. Se actualiza (sync)."
}

robocopy $origen $destino /E /XD node_modules dist .output .nitro .tanstack /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -le 7) {
  Write-Host "`nOK: Backup completado en $destino"
} else {
  Write-Host "`nERROR: fallo el backup (codigo $LASTEXITCODE)" -ForegroundColor Red
}
exit 0
