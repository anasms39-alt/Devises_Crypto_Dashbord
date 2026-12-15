"""Routes REST de l'API Crypto&FX."""

import asyncio
from typing import Literal, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from converter import convert_assets
from market_data import (
    MarketDataError,
    fetch_crypto_history,
    fetch_crypto_markets,
    fetch_fiat_history,
    fetch_fiat_rates,
)
from notifications import evaluate_alerts

router = APIRouter(prefix="/api")


class ConvertRequest(BaseModel):
    from_id: str = Field(..., min_length=1, max_length=60)
    from_type: Literal["fiat", "crypto"]
    to_id: str = Field(..., min_length=1, max_length=60)
    to_type: Literal["fiat", "crypto"]
    amount: float = Field(..., gt=0)


class AlertItem(BaseModel):
    id: str
    asset_id: str
    asset_type: Literal["fiat", "crypto"]
    condition: Literal["above", "below"]
    target_price: float = Field(..., gt=0)
    enabled: bool = True


class AlertCheckRequest(BaseModel):
    alerts: list[AlertItem] = Field(default_factory=list)


def _http_error(exc: MarketDataError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail={"code": exc.error_code, "message": exc.message},
    )


@router.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "Crypto&FX API"}


@router.get("/market/summary")
async def get_market_summary(base: str = Query("USD", min_length=3, max_length=5)) -> dict:
    """Vue globale du marché pour le Dashboard (devises + cryptomonnaies)."""
    base_code = base.upper().strip()
    fiat_section = None
    fiat_error = None
    crypto_section = None
    crypto_error = None

    # Les deux sources sont interrogées en parallèle : le Dashboard n'attend plus
    # la fin des devises avant de commencer les cryptomonnaies.
    fiat_result, crypto_result = await asyncio.gather(
        fetch_fiat_rates(base=base_code),
        fetch_crypto_markets(vs_currency=base_code.lower(), limit=50),
        return_exceptions=True,
    )

    if isinstance(fiat_result, BaseException):
        if not isinstance(fiat_result, MarketDataError):
            raise fiat_result
        fiat_error = {"code": fiat_result.error_code, "message": fiat_result.message}
    else:
        fiat_data = fiat_result
        major_codes = ["EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "CNY", "MAD"]
        featured_fiat = [r for r in fiat_data["rates"] if r["code"] in major_codes and r["code"] != base_code]
        fiat_section = {
            "base": fiat_data["base"],
            "source": fiat_data["source"],
            "market_date": fiat_data["market_date"],
            "fetched_at": fiat_data["fetched_at"],
            "is_stale": fiat_data["is_stale"],
            "warning": fiat_data["warning"],
            "total_currencies": len(fiat_data["rates"]),
            "featured": featured_fiat[:6],
        }

    if isinstance(crypto_result, BaseException):
        if not isinstance(crypto_result, MarketDataError):
            raise crypto_result
        crypto_error = {"code": crypto_result.error_code, "message": crypto_result.message}
    else:
        crypto_data = crypto_result
        items = crypto_data["items"]
        total_market_cap = sum(c["market_cap"] or 0 for c in items[:25])
        total_volume_24h = sum(c["total_volume"] or 0 for c in items[:25])
        with_change = [c for c in items if c.get("price_change_percentage_24h") is not None]
        top_gainer = max(with_change, key=lambda c: c["price_change_percentage_24h"], default=None)
        top_loser = min(with_change, key=lambda c: c["price_change_percentage_24h"], default=None)

        crypto_section = {
            "vs_currency": crypto_data["vs_currency"],
            "source": crypto_data["source"],
            "market_updated_at": crypto_data["market_updated_at"],
            "fetched_at": crypto_data["fetched_at"],
            "is_stale": crypto_data["is_stale"],
            "warning": crypto_data["warning"],
            "converted_from": crypto_data.get("converted_from"),
            "conversion_rate": crypto_data.get("conversion_rate"),
            "conversion_source": crypto_data.get("conversion_source"),
            "stats": {
                "tracked_count": len(items),
                "total_market_cap": total_market_cap,
                "total_volume_24h": total_volume_24h,
                "top_gainer": top_gainer,
                "top_loser": top_loser,
            },
            "featured": items[:6],
        }

    if fiat_section is None and crypto_section is None:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ALL_SOURCES_UNAVAILABLE",
                "message": "Impossible de récupérer les données de marché (devises et cryptomonnaies indisponibles).",
            },
        )

    return {
        "fiat": fiat_section,
        "fiat_error": fiat_error,
        "crypto": crypto_section,
        "crypto_error": crypto_error,
    }


@router.get("/fiat")
async def get_fiat_rates(base: str = Query("USD", min_length=3, max_length=5)) -> dict:
    try:
        return await fetch_fiat_rates(base=base)
    except MarketDataError as exc:
        raise _http_error(exc)


@router.get("/fiat/history")
async def get_fiat_history(
    base: str = Query("USD", min_length=3, max_length=5),
    quote: str = Query("EUR", min_length=3, max_length=5),
    days: int = Query(30, ge=7, le=365),
) -> dict:
    try:
        return await fetch_fiat_history(base=base, quote=quote, days=days)
    except MarketDataError as exc:
        raise _http_error(exc)


@router.get("/crypto")
async def get_crypto_markets(
    vs_currency: str = Query("usd", min_length=3, max_length=5),
    limit: int = Query(50, ge=1, le=100),
) -> dict:
    try:
        return await fetch_crypto_markets(vs_currency=vs_currency, limit=limit)
    except MarketDataError as exc:
        raise _http_error(exc)


@router.get("/crypto/{coin_id}/history")
async def get_crypto_history(
    coin_id: str,
    vs_currency: str = Query("usd", min_length=3, max_length=5),
    days: int = Query(7, ge=1, le=365),
) -> dict:
    try:
        return await fetch_crypto_history(coin_id=coin_id, vs_currency=vs_currency, days=days)
    except MarketDataError as exc:
        raise _http_error(exc)


@router.get("/assets")
async def get_available_assets() -> dict:
    """Liste unifiée des devises et cryptomonnaies pour le convertisseur et les alertes."""
    fiats = []
    cryptos = []
    warnings = []

    try:
        fiat_data = await fetch_fiat_rates(base="USD")
        fiats = [
            {
                "id": item["code"],
                "symbol": item["code"],
                "name": item["name"],
                "type": "fiat",
                "rate_per_usd": item["rate"],
            }
            for item in fiat_data["rates"]
        ]
        if fiat_data.get("warning"):
            warnings.append(fiat_data["warning"])
    except MarketDataError as exc:
        warnings.append(exc.message)

    try:
        crypto_data = await fetch_crypto_markets(vs_currency="usd", limit=50)
        cryptos = [
            {
                "id": item["id"],
                "symbol": item["symbol"],
                "name": item["name"],
                "type": "crypto",
                "price_usd": item["current_price"],
                "image": item["image"],
            }
            for item in crypto_data["items"]
        ]
        if crypto_data.get("warning"):
            warnings.append(crypto_data["warning"])
    except MarketDataError as exc:
        warnings.append(exc.message)

    if not fiats and not cryptos:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ASSETS_UNAVAILABLE",
                "message": "Impossible de charger la liste des actifs financiers.",
            },
        )

    return {
        "fiat": fiats,
        "crypto": cryptos,
        "warning": " | ".join(warnings) if warnings else None,
    }


@router.post("/convert")
async def post_convert(payload: ConvertRequest) -> dict:
    try:
        return await convert_assets(
            from_id=payload.from_id,
            from_type=payload.from_type,
            to_id=payload.to_id,
            to_type=payload.to_type,
            amount=payload.amount,
        )
    except MarketDataError as exc:
        raise _http_error(exc)


@router.post("/notifications/check")
async def post_check_notifications(payload: AlertCheckRequest) -> dict:
    alerts_dicts = [alert.model_dump() for alert in payload.alerts]
    return await evaluate_alerts(alerts_dicts)
