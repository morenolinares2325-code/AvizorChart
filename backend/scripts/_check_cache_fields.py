"""Comprueba cuántas filas ya tienen los nuevos campos del pipeline."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from jobs.screener_store import _connect, init_db

NEW_KEYS = ("ichimoku_cloud", "vwap_dist_pct", "hvol_pct", "market_structure")


def main() -> None:
    init_db()
    with _connect() as conn:
        for tf in ("1D", "1H", "1S"):
            rows = conn.execute(
                "SELECT payload, updated_at FROM screener_rows WHERE timeframe = ? LIMIT 200",
                (tf,),
            ).fetchall()
            ok = 0
            for row in rows:
                try:
                    p = json.loads(row["payload"])
                except Exception:
                    continue
                if all(k in p and p[k] is not None for k in NEW_KEYS):
                    ok += 1
            latest = conn.execute(
                "SELECT MAX(updated_at) FROM screener_rows WHERE timeframe = ?",
                (tf,),
            ).fetchone()[0]
            print(f"{tf}: sample_ok={ok}/200  latest_updated_at={latest}")


if __name__ == "__main__":
    main()