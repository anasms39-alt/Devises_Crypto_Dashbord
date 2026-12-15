"""Logique de conversion entre devises traditionnelles et cryptomonnaies."""

import math
from typing import Any

from market_data import (
    CRYPTO_SOURCE_NAME,
    FIAT_SOURCE_NAME,
    MarketDataError,
    fetch_crypto_markets,
    fetch_fiat_rates,
)


async def _resolve_usd_value(asset_id: str, asset_type: str) -> dict[str, Any]:
    """Résout le prix unitaire d'un actif en USD à partir des données réelles du marché."""
    clean_type = asset_type.lower().strip()
    if clean_type not in ("fiat", "crypto"):
        raise MarketDataError(
            "Type d'actif invalide (attendu : 'fiat' ou 'crypto').",
            status_code=400,
            error_code="INVALID_ASSET_TYPE",
        )

    if clean_type == "fiat":
        code = asset_id.upper().strip()
        fiat_data = await fetch_fiat_rates(base="USD")
        match = next((item for item in fiat_data["rates"] if item["code"] == code), None)
        if not match or not match.get("rate"):
            raise MarketDataError(
                f"Devise introuvable ou taux indisponible : {code}.",
                status_code=404,
                error_code="ASSET_NOT_FOUND",
            )
        # 1 USD = match["rate"] units of code => 1 unit of code = 1 / match["rate"] USD
        usd_price = 1.0 / float(match["rate"])
        return {
            "id": code,
            "symbol": code,
            "name": match["name"],
            "type": "fiat",
            "usd_price": usd_price,
            "source": fiat_data["source"],
            "updated_at": fiat_data["fetched_at"],
            "market_date": fiat_data["market_date"],
            "is_stale": fiat_data["is_stale"],
            "warning": fiat_data["warning"],
        }

    # clean_type == "crypto"
    coin_id = asset_id.lower().strip()
    # limit=50 : même clé de cache que le Dashboard et le catalogue /api/assets,
    # ce qui évite un appel CoinGecko supplémentaire (et donc des erreurs 429).
    crypto_data = await fetch_crypto_markets(vs_currency="usd", limit=50)
    match = next(
        (item for item in crypto_data["items"] if item["id"] == coin_id or item["symbol"].lower() == coin_id),
        None,
    )
    if not match or match.get("current_price") is None:
        raise MarketDataError(
            f"Cryptomonnaie introuvable ou prix indisponible : {asset_id}.",
            status_code=404,
            error_code="ASSET_NOT_FOUND",
        )
    return {
        "id": match["id"],
        "symbol": match["symbol"],
        "name": match["name"],
        "type": "crypto",
        "usd_price": float(match["current_price"]),
        "source": crypto_data["source"],
        "updated_at": crypto_data["fetched_at"],
        "market_date": crypto_data["market_updated_at"],
        "is_stale": crypto_data["is_stale"],
        "warning": crypto_data["warning"],
    }


async def convert_assets(
    from_id: str,
    from_type: str,
    to_id: str,
    to_type: str,
    amount: float,
) -> dict[str, Any]:
    """Convertit un montant entre deux actifs (devise/devise, crypto/devise, devise/crypto, crypto/crypto)."""
    if not isinstance(amount, (int, float)) or not math.isfinite(amount) or amount <= 0:
        raise MarketDataError(
            "Le montant à convertir doit être un nombre strictement positif.",
            status_code=400,
            error_code="INVALID_AMOUNT",
        )

    from_asset = await _resolve_usd_value(from_id, from_type)
    to_asset = await _resolve_usd_value(to_id, to_type)

    if to_asset["usd_price"] <= 0:
        raise MarketDataError(
            "Conversion impossible : le taux de l'actif cible est nul.",
            status_code=502,
            error_code="CONVERSION_ERROR",
        )

    # Si deux devises traditionnelles différentes, utiliser le taux direct Frankfurter pour éviter tout écart d'arrondi
    direct_rate: float
    sources = list(dict.fromkeys([from_asset["source"], to_asset["source"]]))
    warnings = [w for w in [from_asset["warning"], to_asset["warning"]] if w]
    is_stale = bool(from_asset["is_stale"] or to_asset["is_stale"])

    if from_asset["type"] == "fiat" and to_asset["type"] == "fiat":
        if from_asset["id"] == to_asset["id"]:
            direct_rate = 1.0
        else:
            fiat_direct = await fetch_fiat_rates(base=from_asset["id"])
            target_entry = next((r for r in fiat_direct["rates"] if r["code"] == to_asset["id"]), None)
            if target_entry and target_entry.get("rate"):
                direct_rate = float(target_entry["rate"])
                sources = [FIAT_SOURCE_NAME]
            else:
                direct_rate = from_asset["usd_price"] / to_asset["usd_price"]
    else:
        direct_rate = from_asset["usd_price"] / to_asset["usd_price"]
        if from_asset["type"] == "crypto" and to_asset["type"] == "crypto":
            sources = [CRYPTO_SOURCE_NAME]

    result = float(amount) * direct_rate
    inverse_rate = (1.0 / direct_rate) if direct_rate > 0 else 0.0

    return {
        "from_asset": {
            "id": from_asset["id"],
            "symbol": from_asset["symbol"],
            "name": from_asset["name"],
            "type": from_asset["type"],
        },
        "to_asset": {
            "id": to_asset["id"],
            "symbol": to_asset["symbol"],
            "name": to_asset["name"],
            "type": to_asset["type"],
        },
        "amount": float(amount),
        "rate": direct_rate,
        "inverse_rate": inverse_rate,
        "result": result,
        "sources": sources,
        "updated_at": from_asset["updated_at"],
        "is_stale": is_stale,
        "warning": " | ".join(warnings) if warnings else None,
    }
