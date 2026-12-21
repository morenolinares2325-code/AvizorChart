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

# Elimina copias de hace más de RETENTION_DAYS días, para no llenar el disco.
find "$BACKUP_ROOT" -maxdepth 1 -name "*.tar.gz" -mtime "+$RETENTION_DAYS" -delete

echo "Backup $DATE completado -> $BACKUP_ROOT/$DATE.tar.gz"
