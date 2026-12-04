"""Cache mémoire simple avec expiration (TTL) pour limiter les appels aux API externes."""

import time
from datetime import datetime, timezone
from typing import Any, Optional


class SimpleTTLCache:
    def __init__(self) -> None:
        self._store: dict[str, dict[str, Any]] = {}

    def get(self, key: str) -> Optional[dict[str, Any]]:
        """Retourne l'entrée si elle est encore valide, sinon None."""
        entry = self._store.get(key)
        if not entry:
            return None
        if time.monotonic() <= entry["expires_at"]:
            return {
                "data": entry["data"],
                "fetched_at": entry["fetched_at"],
                "is_stale": False,
            }
        return None

    def get_stale(self, key: str) -> Optional[dict[str, Any]]:
        """Retourne une entrée expirée uniquement en secours explicite (marquée is_stale=True)."""
        entry = self._store.get(key)
        if not entry:
            return None
        return {
            "data": entry["data"],
            "fetched_at": entry["fetched_at"],
            "is_stale": True,
        }

    def set(self, key: str, data: Any, ttl_seconds: int) -> str:
        """Enregistre une valeur dans le cache et retourne l'horodatage UTC ISO."""
        fetched_at = datetime.now(timezone.utc).isoformat()
        self._store[key] = {
            "data": data,
            "fetched_at": fetched_at,
            "expires_at": time.monotonic() + max(1, ttl_seconds),
        }
        return fetched_at


market_cache = SimpleTTLCache()
