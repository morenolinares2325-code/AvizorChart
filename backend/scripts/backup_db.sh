#!/usr/bin/env bash
# Copia de seguridad diaria de las bases de datos reales de AvizorChart.
# Se usa con cron (ver notas de despliegue). No depende del permiso de
# ejecución del archivo: se invoca siempre como "bash backup_db.sh".
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_ROOT="$BACKEND_DIR/backups"
DATE="$(date +%F)"
DEST="$BACKUP_ROOT/$DATE"
RETENTION_DAYS=14

# Repositorio privado de GitHub (separado del código) donde además se
# sube cada backup, para tener una copia FUERA del propio servidor.
# Si esta carpeta no existe o no es un repo git, simplemente se omite
# ese paso (el backup local se hace igualmente).
BACKUPS_REPO_DIR="${AVIZOR_BACKUPS_REPO_DIR:-/root/avizor-backups-repo}"

mkdir -p "$DEST"

backup_one() {
  local src="$1"
  local name
  name="$(basename "$src")"
  if [ -f "$src" ]; then
    # ".backup" es la forma segura de copiar una base SQLite en caliente
    # (sin riesgo de copiar el archivo a medio escribir, al contrario que cp).
    sqlite3 "$src" ".backup '$DEST/$name'"
    echo "OK: $name"
  else
    echo "AVISO: no existe $src (se omite)"
  fi
}

backup_one "$BACKEND_DIR/data/users.db"
backup_one "$BACKEND_DIR/ai_usage.db"
backup_one "$BACKEND_DIR/support_tickets.db"

# Comprime el día entero en un solo archivo y borra la carpeta suelta.
tar -czf "$BACKUP_ROOT/$DATE.tar.gz" -C "$BACKUP_ROOT" "$DATE"
rm -rf "$DEST"

# Elimina copias locales de hace más de RETENTION_DAYS días, para no llenar el disco.
find "$BACKUP_ROOT" -maxdepth 1 -name "*.tar.gz" -mtime "+$RETENTION_DAYS" -delete

echo "Backup $DATE completado -> $BACKUP_ROOT/$DATE.tar.gz"

# ── Copia fuera del servidor: sube el backup del día a GitHub ──────────────
if [ -d "$BACKUPS_REPO_DIR/.git" ]; then
  cp "$BACKUP_ROOT/$DATE.tar.gz" "$BACKUPS_REPO_DIR/$DATE.tar.gz"
  (
    cd "$BACKUPS_REPO_DIR"
    git add "$DATE.tar.gz"
    if ! git diff --cached --quiet; then
      git commit -m "Backup $DATE" --quiet
      git push origin HEAD --quiet
      echo "Backup $DATE subido a GitHub (AvizorChart-backups)."
    fi
  )
else
  echo "AVISO: $BACKUPS_REPO_DIR no es un repo git todavía; backup solo guardado en local."
fi
