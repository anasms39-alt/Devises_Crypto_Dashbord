"""Configuration centrale du backend Crypto&FX."""

import os
from pathlib import Path
from dotenv import load_dotenv

# Charger backend/.env s'il existe, sinon .env à la racine du projet
_BACKEND_DIR = Path(__file__).resolve().parent
_ROOT_DIR = _BACKEND_DIR.parent

if (_BACKEND_DIR / ".env").exists():
    load_dotenv(_BACKEND_DIR / ".env")
elif (_ROOT_DIR / ".env").exists():
    load_dotenv(_ROOT_DIR / ".env")


class Settings:
    BACKEND_HOST: str = os.getenv("BACKEND_HOST", "127.0.0.1")
    BACKEND_PORT: int = int(os.getenv("BACKEND_PORT", "8001"))
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:8001,http://127.0.0.1:8001,"
            "http://localhost:5500,http://127.0.0.1:5500",
        ).split(",")
        if origin.strip()
    ]

    COINGECKO_API_KEY: str = os.getenv("COINGECKO_API_KEY", "").strip()
    COINGECKO_BASE_URL: str = os.getenv(
        "COINGECKO_BASE_URL", "https://api.coingecko.com/api/v3"
    ).rstrip("/")
    FRANKFURTER_BASE_URL: str = os.getenv(
        "FRANKFURTER_BASE_URL", "https://api.frankfurter.dev/v2"
    ).rstrip("/")

    CACHE_TTL_RATES_SECONDS: int = int(os.getenv("CACHE_TTL_RATES_SECONDS", "60"))
    CACHE_TTL_FIAT_SECONDS: int = int(os.getenv("CACHE_TTL_FIAT_SECONDS", "300"))
    CACHE_TTL_HISTORY_SECONDS: int = int(os.getenv("CACHE_TTL_HISTORY_SECONDS", "300"))
    CACHE_TTL_CATALOG_SECONDS: int = int(os.getenv("CACHE_TTL_CATALOG_SECONDS", "3600"))
    REQUEST_TIMEOUT_SECONDS: float = float(os.getenv("REQUEST_TIMEOUT_SECONDS", "12.0"))


settings = Settings()
