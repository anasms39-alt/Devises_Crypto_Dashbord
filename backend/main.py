"""Point d'entrée de l'application FastAPI Crypto&FX."""

import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from config import settings
from market_data import fetch_crypto_history, fetch_crypto_markets, fetch_fiat_rates
from routes import router


async def _warm_market_cache() -> None:
    """Préchauffe le cache pour que le premier affichage du Dashboard soit rapide.

    Les appels sont lancés en parallèle et les erreurs sont ignorées : un échec
    de préchargement ne doit jamais empêcher le serveur de démarrer.
    """
    await asyncio.gather(
        fetch_fiat_rates(base="USD"),
        fetch_fiat_rates(base="MAD"),
        fetch_crypto_markets(vs_currency="usd", limit=50),
        fetch_crypto_markets(vs_currency="mad", limit=50),
        fetch_crypto_history("bitcoin", "usd", 7),
        fetch_crypto_history("bitcoin", "mad", 7),
        return_exceptions=True,
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    warmup = asyncio.create_task(_warm_market_cache())
    try:
        yield
    finally:
        warmup.cancel()
        with suppress(asyncio.CancelledError):
            await warmup


app = FastAPI(
    title="Crypto&FX API",
    description="API REST simple pour la consultation, le suivi et la conversion de devises et cryptomonnaies.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "code": "VALIDATION_ERROR",
                "message": "Paramètres de requête invalides. Vérifiez le montant et les actifs sélectionnés.",
                "errors": exc.errors(),
            }
        },
    )


app.include_router(router)

# Favicon avec headers no-cache pour forcer le refresh (cache favicon navigateur agressif)
from fastapi.responses import FileResponse

@app.get("/favicon.ico", include_in_schema=False)
@app.get("/favicon.png", include_in_schema=False)
@app.get("/favicon-v2.png", include_in_schema=False)
async def favicon():
    return FileResponse(
        _FRONTEND_DIR / "favicon-v2.png",
        media_type="image/png",
        headers={"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0", "Pragma": "no-cache", "Expires": "0"},
    )

# Servir le frontend statique (HTML / CSS / JS pur) directement depuis FastAPI
_FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
if _FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(_FRONTEND_DIR), html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=settings.BACKEND_HOST,
        port=settings.BACKEND_PORT,
        reload=False,
    )
