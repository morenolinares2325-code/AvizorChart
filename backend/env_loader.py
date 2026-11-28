"""Carga backend/.env en os.environ (idempotente, override=True)."""
from pathlib import Path

from dotenv import load_dotenv

_ENV_PATH = Path(__file__).resolve().parent / ".env"


def ensure_env_loaded() -> None:
    load_dotenv(_ENV_PATH, override=True)


ensure_env_loaded()
