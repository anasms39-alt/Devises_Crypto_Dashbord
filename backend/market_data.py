"""Récupération et normalisation des données financières (Frankfurter & CoinGecko)."""

from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional
import httpx

from cache import market_cache
from config import settings


FIAT_SOURCE_NAME = "Frankfurter API (BCE & banques centrales)"
CRYPTO_SOURCE_NAME = "CoinGecko API v3"


class MarketDataError(Exception):
    """Erreur structurée lors de l'accès aux sources de données externes."""

    def __init__(self, message: str, status_code: int = 502, error_code: str = "EXTERNAL_API_ERROR") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


async def _request_json(
    url: str,
    params: Optional[dict[str, Any]] = None,
    headers: Optional[dict[str, str]] = None,
    provider_name: str = "API externe",
) -> Any:
    """Effectue une requête HTTP GET et gère les erreurs réseau, quotas et réponses invalides."""
    req_headers = {"Accept": "application/json", "User-Agent": "CryptoFX/1.0"}
    if headers:
        req_headers.update(headers)

    try:
        async with httpx.AsyncClient(timeout=settings.REQUEST_TIMEOUT_SECONDS) as client:
            response = await client.get(url, params=params, headers=req_headers)
    except httpx.TimeoutException:
        raise MarketDataError(
            f"Délai d'attente dépassé lors de la connexion à {provider_name}.",
            status_code=504,
            error_code="NETWORK_TIMEOUT",
        )
    except httpx.RequestError:
        raise MarketDataError(
            f"Impossible de joindre {provider_name} (erreur réseau).",
            status_code=503,
            error_code="NETWORK_ERROR",
        )

    if response.status_code in (401, 403):
        raise MarketDataError(
            f"Clé API manquante ou invalide pour {provider_name}.",
            status_code=401,
            error_code="INVALID_API_KEY",
        )
    if response.status_code == 429:
        raise MarketDataError(
            f"Limite de requêtes atteinte auprès de {provider_name}. Réessayez dans quelques instants.",
            status_code=429,
            error_code="RATE_LIMIT",
        )
    if response.status_code == 404:
        raise MarketDataError(
            f"Ressource ou actif introuvable sur {provider_name}.",
            status_code=404,
            error_code="ASSET_NOT_FOUND",
        )
    if response.status_code >= 500:
        raise MarketDataError(
            f"{provider_name} est temporairement indisponible (HTTP {response.status_code}).",
            status_code=502,
            error_code="UPSTREAM_UNAVAILABLE",
        )
    if response.status_code != 200:
        raise MarketDataError(
            f"Réponse inattendue de {provider_name} (HTTP {response.status_code}).",
            status_code=502,
            error_code="BAD_RESPONSE",
        )

    try:
        return response.json()
    except ValueError:
        raise MarketDataError(
            f"Réponse JSON invalide reçue depuis {provider_name}.",
            status_code=502,
            error_code="INVALID_JSON",
        )


def _coingecko_headers() -> dict[str, str]:
    if settings.COINGECKO_API_KEY:
        return {"x-cg-demo-api-key": settings.COINGECKO_API_KEY}
    return {}


async def fetch_fiat_catalog() -> dict[str, dict[str, Any]]:
    """Récupère le catalogue des devises traditionnelles (type='currency') depuis Frankfurter v2."""
    cache_key = "fiat_catalog"
    cached = market_cache.get(cache_key)
    if cached:
        return cached["data"]

    try:
        raw = await _request_json(
            f"{settings.FRANKFURTER_BASE_URL}/currencies",
            provider_name=FIAT_SOURCE_NAME,
        )
        if not isinstance(raw, list):
            raise MarketDataError(
                "Format de catalogue de devises inattendu.",
                status_code=502,
                error_code="BAD_RESPONSE",
            )

        catalog: dict[str, dict[str, Any]] = {}
        for item in raw:
            if not isinstance(item, dict):
                continue
            if item.get("type") != "currency":
                continue
            code = str(item.get("iso_code", "")).upper().strip()
            if not code:
                continue
            catalog[code] = {
                "code": code,
                "name": item.get("name") or code,
                "symbol": item.get("symbol") or code,
                "start_date": item.get("start_date"),
                "end_date": item.get("end_date"),
            }

        if not catalog:
            raise MarketDataError(
                "Aucune devise traditionnelle disponible dans le catalogue.",
                status_code=502,
                error_code="MISSING_DATA",
            )

        market_cache.set(cache_key, catalog, settings.CACHE_TTL_CATALOG_SECONDS)
        return catalog
    except MarketDataError:
        stale = market_cache.get_stale(cache_key)
        if stale:
            return stale["data"]
        raise


async def fetch_fiat_rates(base: str = "USD") -> dict[str, Any]:
    """Récupère les taux de change des devises traditionnelles par rapport à une devise de base."""
    base_code = base.upper().strip()
    if not base_code or not base_code.isalpha() or len(base_code) > 5:
        raise MarketDataError("Code devise de base invalide.", status_code=400, error_code="INVALID_ASSET")

    cache_key = f"fiat_rates:{base_code}"
    cached = market_cache.get(cache_key)
    if cached:
        return {
            **cached["data"],
            "fetched_at": cached["fetched_at"],
            "is_stale": False,
            "warning": None,
        }

    catalog = await fetch_fiat_catalog()
    if base_code not in catalog:
        raise MarketDataError(
            f"Devise de base introuvable : {base_code}.",
            status_code=404,
            error_code="ASSET_NOT_FOUND",
        )

    try:
        raw = await _request_json(
            f"{settings.FRANKFURTER_BASE_URL}/rates",
            params={"base": base_code},
            provider_name=FIAT_SOURCE_NAME,
        )
        if not isinstance(raw, list):
            raise MarketDataError(
                "Format des taux de change inattendu.",
                status_code=502,
                error_code="BAD_RESPONSE",
            )

        rates: list[dict[str, Any]] = []
        latest_date: Optional[str] = None

        # Inclure la devise de base avec un taux égal à 1
        base_meta = catalog[base_code]
        rates.append(
            {
                "code": base_code,
                "name": base_meta["name"],
                "symbol": base_meta["symbol"],
                "rate": 1.0,
                "date": None,
            }
        )

        for entry in raw:
            if not isinstance(entry, dict):
                continue
            quote = str(entry.get("quote", "")).upper().strip()
            if quote not in catalog or quote == base_code:
                continue
            rate_val = entry.get("rate")
            if rate_val is None:
                continue
            try:
                rate_num = float(rate_val)
            except (TypeError, ValueError):
                continue

            entry_date = entry.get("date")
            if entry_date and (latest_date is None or entry_date > latest_date):
                latest_date = entry_date

            meta = catalog[quote]
            rates.append(
                {
                    "code": quote,
                    "name": meta["name"],
                    "symbol": meta["symbol"],
                    "rate": rate_num,
                    "date": entry_date,
                }
            )

        if len(rates) <= 1:
            raise MarketDataError(
                "Aucun taux de change disponible pour cette devise de base.",
                status_code=502,
                error_code="MISSING_DATA",
            )

        # Assigner la date de référence la plus récente à la devise de base
        rates[0]["date"] = latest_date

        payload = {
            "base": base_code,
            "source": FIAT_SOURCE_NAME,
            "market_date": latest_date,
            "rates": rates,
        }
        fetched_at = market_cache.set(cache_key, payload, settings.CACHE_TTL_RATES_SECONDS)
        return {
            **payload,
            "fetched_at": fetched_at,
            "is_stale": False,
            "warning": None,
        }
    except MarketDataError as exc:
        stale = market_cache.get_stale(cache_key)
        if stale:
            return {
                **stale["data"],
                "fetched_at": stale["fetched_at"],
                "is_stale": True,
                "warning": f"Données mises en cache affichées suite à une erreur ({exc.message}).",
            }
        raise


async def fetch_fiat_history(base: str = "USD", quote: str = "EUR", days: int = 30) -> dict[str, Any]:
    """Récupère l'historique d'une paire de devises sur N jours via Frankfurter v2."""
    base_code = base.upper().strip()
    quote_code = quote.upper().strip()
    if base_code == quote_code:
        raise MarketDataError(
            "La devise source et la devise cible doivent être différentes pour l'historique.",
            status_code=400,
            error_code="INVALID_PAIR",
        )

    days_clamped = max(7, min(int(days), 365))
    cache_key = f"fiat_history:{base_code}:{quote_code}:{days_clamped}"
    cached = market_cache.get(cache_key)
    if cached:
        return {
            **cached["data"],
            "fetched_at": cached["fetched_at"],
            "is_stale": False,
            "warning": None,
        }

    catalog = await fetch_fiat_catalog()
    if base_code not in catalog or quote_code not in catalog:
        raise MarketDataError(
            f"Paire de devises introuvable : {base_code}/{quote_code}.",
            status_code=404,
            error_code="ASSET_NOT_FOUND",
        )

    end_dt = date.today()
    start_dt = end_dt - timedelta(days=days_clamped)

    try:
        raw = await _request_json(
            f"{settings.FRANKFURTER_BASE_URL}/rates",
            params={
                "base": base_code,
                "quotes": quote_code,
                "from": start_dt.isoformat(),
                "to": end_dt.isoformat(),
            },
            provider_name=FIAT_SOURCE_NAME,
        )
        if not isinstance(raw, list):
            raise MarketDataError(
                "Format d'historique de change inattendu.",
                status_code=502,
                error_code="BAD_RESPONSE",
            )

        points: list[dict[str, Any]] = []
        for entry in raw:
            if not isinstance(entry, dict):
                continue
            dt = entry.get("date")
            rate_val = entry.get("rate")
            if dt and rate_val is not None:
                points.append({"date": dt, "rate": float(rate_val)})

        points.sort(key=lambda p: p["date"])

        payload = {
            "base": base_code,
            "quote": quote_code,
            "days": days_clamped,
            "source": FIAT_SOURCE_NAME,
            "points": points,
        }
        fetched_at = market_cache.set(cache_key, payload, settings.CACHE_TTL_HISTORY_SECONDS)
        return {
            **payload,
            "fetched_at": fetched_at,
            "is_stale": False,
            "warning": None,
        }
    except MarketDataError as exc:
        stale = market_cache.get_stale(cache_key)
        if stale:
            return {
                **stale["data"],
                "fetched_at": stale["fetched_at"],
                "is_stale": True,
                "warning": f"Historique en cache affiché suite à une erreur ({exc.message}).",
            }
        raise


async def fetch_crypto_markets(vs_currency: str = "usd", limit: int = 50) -> dict[str, Any]:
    """Récupère les principales cryptomonnaies via CoinGecko /coins/markets."""
    vs_curr = vs_currency.lower().strip()
    limit_clamped = max(1, min(int(limit), 100))
    cache_key = f"crypto_markets:{vs_curr}:{limit_clamped}"
    cached = market_cache.get(cache_key)
    if cached:
        return {
            **cached["data"],
            "fetched_at": cached["fetched_at"],
            "is_stale": False,
            "warning": None,
        }

    try:
        raw = await _request_json(
            f"{settings.COINGECKO_BASE_URL}/coins/markets",
            params={
                "vs_currency": vs_curr,
                "order": "market_cap_desc",
                "per_page": limit_clamped,
                "page": 1,
                "sparkline": "false",
                "price_change_percentage": "24h",
            },
            headers=_coingecko_headers(),
            provider_name=CRYPTO_SOURCE_NAME,
        )
        if not isinstance(raw, list):
            raise MarketDataError(
                "Format des données cryptomonnaies inattendu.",
                status_code=502,
                error_code="BAD_RESPONSE",
            )

        items: list[dict[str, Any]] = []
        latest_updated: Optional[str] = None
        for coin in raw:
            if not isinstance(coin, dict):
                continue
            coin_id = coin.get("id")
            if not coin_id:
                continue
            last_upd = coin.get("last_updated")
            if last_upd and (latest_updated is None or last_upd > latest_updated):
                latest_updated = last_upd

            items.append(
                {
                    "id": coin_id,
                    "symbol": str(coin.get("symbol", "")).upper(),
                    "name": coin.get("name") or coin_id,
                    "image": coin.get("image"),
                    "current_price": coin.get("current_price"),
                    "market_cap": coin.get("market_cap"),
                    "market_cap_rank": coin.get("market_cap_rank"),
                    "total_volume": coin.get("total_volume"),
                    "high_24h": coin.get("high_24h"),
                    "low_24h": coin.get("low_24h"),
                    "price_change_24h": coin.get("price_change_24h"),
                    "price_change_percentage_24h": coin.get("price_change_percentage_24h"),
                    "last_updated": last_upd,
                }
            )

        if not items:
            raise MarketDataError(
                "Aucune donnée de cryptomonnaie retournée par CoinGecko.",
                status_code=502,
                error_code="MISSING_DATA",
            )

        payload = {
            "vs_currency": vs_curr.upper(),
            "source": CRYPTO_SOURCE_NAME,
            "market_updated_at": latest_updated,
            "items": items,
        }
        fetched_at = market_cache.set(cache_key, payload, settings.CACHE_TTL_RATES_SECONDS)
        return {
            **payload,
            "fetched_at": fetched_at,
            "is_stale": False,
            "warning": None,
        }
    except MarketDataError as exc:
        stale = market_cache.get_stale(cache_key)
        if stale:
            return {
                **stale["data"],
                "fetched_at": stale["fetched_at"],
                "is_stale": True,
                "warning": f"Données crypto en cache affichées suite à une erreur ({exc.message}).",
            }
        raise


async def fetch_crypto_history(coin_id: str, vs_currency: str = "usd", days: int = 7) -> dict[str, Any]:
    """Récupère l'historique des prix d'une cryptomonnaie via CoinGecko /coins/{id}/market_chart."""
    clean_id = coin_id.lower().strip()
    vs_curr = vs_currency.lower().strip()
    days_clamped = max(1, min(int(days), 365))
    cache_key = f"crypto_history:{clean_id}:{vs_curr}:{days_clamped}"
    cached = market_cache.get(cache_key)
    if cached:
        return {
            **cached["data"],
            "fetched_at": cached["fetched_at"],
            "is_stale": False,
            "warning": None,
        }

    try:
        raw = await _request_json(
            f"{settings.COINGECKO_BASE_URL}/coins/{clean_id}/market_chart",
            params={"vs_currency": vs_curr, "days": days_clamped},
            headers=_coingecko_headers(),
            provider_name=CRYPTO_SOURCE_NAME,
        )
        if not isinstance(raw, dict) or not isinstance(raw.get("prices"), list):
            raise MarketDataError(
                "Format d'historique crypto inattendu.",
                status_code=502,
                error_code="BAD_RESPONSE",
            )

        points: list[dict[str, Any]] = []
        for pair in raw["prices"]:
            if not isinstance(pair, list) or len(pair) < 2:
                continue
            ts_ms, price = pair[0], pair[1]
            dt_iso = datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc)
            label = dt_iso.strftime("%d/%m %H:%M") if days_clamped <= 7 else dt_iso.strftime("%Y-%m-%d")
            points.append(
                {
                    "timestamp": ts_ms,
                    "date": dt_iso.isoformat(),
                    "label": label,
                    "price": float(price),
                }
            )

        payload = {
            "coin_id": clean_id,
            "vs_currency": vs_curr.upper(),
            "days": days_clamped,
            "source": CRYPTO_SOURCE_NAME,
            "points": points,
        }
        fetched_at = market_cache.set(cache_key, payload, settings.CACHE_TTL_HISTORY_SECONDS)
        return {
            **payload,
            "fetched_at": fetched_at,
            "is_stale": False,
            "warning": None,
        }
    except MarketDataError as exc:
        stale = market_cache.get_stale(cache_key)
        if stale:
            return {
                **stale["data"],
                "fetched_at": stale["fetched_at"],
                "is_stale": True,
                "warning": f"Historique crypto en cache affiché suite à une erreur ({exc.message}).",
            }
        raise
