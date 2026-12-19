"""
backup_dbs.py — Copia de seguridad de todas las bases SQLite del backend.

Uso manual:
    python backup_dbs.py

Qué hace:
  - Busca todos los *.db bajo backend/ (incluida backend/data/).
  - Copia cada uno a backend/backups/<AAAAMMDD_HHMMSS>/ (ruta relativa preservada).
  - Borra copias de más de RETENTION_DIAS días para no llenar el disco.

Para que corra solo cada día en Windows (Programador de tareas), una vez
estés de acuerdo, se puede registrar con:
    schtasks /Create /SC DAILY /TN "AvizorChart DB Backup" /TR "python C:\ruta\a\backend\scripts\backup_dbs.py" /ST 03:00
(Este script NO se autoprograma: solo hace la copia cuando se ejecuta.)
"""
from __future__ import annotations

import shutil
import time
from datetime import datetime, timedelta
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
BACKUPS_DIR = BACKEND_DIR / "backups"
RETENTION_DIAS = 14

EXCLUDE_DIRS = {"backups", "node_modules", "__pycache__", ".git"}


def encontrar_dbs() -> list[Path]:
    out = []
    for p in BACKEND_DIR.rglob("*.db"):
        if any(part in EXCLUDE_DIRS for part in p.parts):
            continue
        out.append(p)
    return out


def hacer_backup() -> Path:
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest_root = BACKUPS_DIR / stamp
    dest_root.mkdir(parents=True, exist_ok=True)

    dbs = encontrar_dbs()
    if not dbs:
        print("No se encontraron ficheros .db.")
        return dest_root

    for db_path in dbs:
        rel = db_path.relative_to(BACKEND_DIR)
        dest = dest_root / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(db_path, dest)
        print(f"  copiado: {rel}")

    print(f"Backup completo en: {dest_root} ({len(dbs)} ficheros)")
    return dest_root


def limpiar_antiguos() -> None:
    if not BACKUPS_DIR.exists():
        return
    limite = time.time() - RETENTION_DIAS * 86400
    for carpeta in BACKUPS_DIR.iterdir():
        if carpeta.is_dir() and carpeta.stat().st_mtime < limite:
            shutil.rmtree(carpeta, ignore_errors=True)
            print(f"  eliminado backup antiguo: {carpeta.name}")


if __name__ == "__main__":
    hacer_backup()
    limpiar_antiguos()
