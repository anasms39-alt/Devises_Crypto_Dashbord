"""Évaluation côté backend des alertes de prix locales par rapport aux cours réels."""

from datetime import datetime, timezone
from typing import Any

from market_data import MarketDataError, fetch_crypto_markets, fetch_fiat_rates


async def evaluate_alerts(alerts: list[dict[str, Any]]) -> dict[str, Any]:
    """Vérifie chaque alerte active par rapport aux derniers cours disponibles (en USD)."""
    checked_at = datetime.now(timezone.utc).isoformat()
    if not alerts:
        return {"checked_at": checked_at, "results": [], "warning": None}

    fiat_rates_map: dict[str, float] = {}
    crypto_prices_map: dict[str, float] = {}
    warnings: list[str] = []

    needs_fiat = any(a.get("asset_type") == "fiat" for a in alerts)
    needs_crypto = any(a.get("asset_type") == "crypto" for a in alerts)

    if needs_fiat:
        try:
            fiat_data = await fetch_fiat_rates(base="USD")
            for item in fiat_data["rates"]:
                # Pour une devise, le taux suivi est sa valeur par rapport à 1 USD (ou 1 unité = rate)
                fiat_rates_map[item["code"]] = float(item["rate"])
            if fiat_data.get("warning"):
                warnings.append(fiat_data["warning"])
        except MarketDataError as exc:
            warnings.append(exc.message)

    if needs_crypto:
        try:
            # limit=50 : partage le cache du Dashboard et du convertisseur.
            crypto_data = await fetch_crypto_markets(vs_currency="usd", limit=50)
            for item in crypto_data["items"]:
                if item.get("current_price") is not None:
                    crypto_prices_map[item["id"]] = float(item["current_price"])
            if crypto_data.get("warning"):
                warnings.append(crypto_data["warning"])
        except MarketDataError as exc:
            warnings.append(exc.message)

    results: list[dict[str, Any]] = []
    for alert in alerts:
        alert_id = alert.get("id")
        asset_id = str(alert.get("asset_id", "")).strip()
        asset_type = str(alert.get("asset_type", "")).lower().strip()
        condition = str(alert.get("condition", "above")).lower().strip()
        enabled = bool(alert.get("enabled", True))

        try:
            target_price = float(alert.get("target_price"))
        except (TypeError, ValueError):
            results.append(
                {
                    "id": alert_id,
                    "current_price": None,
                    "triggered": False,
                    "error": "Prix cible invalide.",
                }
            )
            continue

        current_price = None
        if asset_type == "fiat":
            current_price = fiat_rates_map.get(asset_id.upper())
        elif asset_type == "crypto":
            current_price = crypto_prices_map.get(asset_id.lower())

        if current_price is None:
            results.append(
                {
                    "id": alert_id,
                    "current_price": None,
                    "triggered": False,
                    "error": "Cours actuellement indisponible.",
                }
            )
            continue

        triggered = False
        if enabled:
            if condition == "above":
                triggered = current_price >= target_price
            elif condition == "below":
                triggered = current_price <= target_price

        results.append(
            {
                "id": alert_id,
                "current_price": current_price,
                "triggered": triggered,
                "error": None,
            }
        )

    return {
        "checked_at": checked_at,
        "results": results,
        "warning": " | ".join(warnings) if warnings else None,
    }
