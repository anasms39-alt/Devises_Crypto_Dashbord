// Client HTTP basé sur fetch() natif (sans dépendance externe)

// Adresse du backend local si le frontend est servi par un autre serveur statique.
const LOCAL_BACKEND = 'http://127.0.0.1:8001/api';

// - Servi par FastAPI (port 8001) ou derrière un reverse proxy (port 80/443) : même origine.
// - Servi par un serveur statique séparé (ex. 5500) ou ouvert en file:// : backend local.
const API_BASE =
  window.CRYPTOFX_API_BASE ||
  (window.location.protocol !== 'file:' &&
  (window.location.port === '8001' || window.location.port === '')
    ? '/api'
    : LOCAL_BACKEND);

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  // N'envoyer Content-Type que pour les requêtes avec corps (évite un préflight CORS inutile en GET).
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers,
    });

    const contentType = response.headers.get('content-type') || '';
    let payload = null;
    if (contentType.includes('application/json')) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const detail = payload?.detail;
      const message =
        (typeof detail === 'string' && detail) ||
        detail?.message ||
        `Erreur serveur (HTTP ${response.status}).`;
      throw new Error(message);
    }

    if (payload === null || typeof payload !== 'object') {
      throw new Error('Réponse invalide du serveur (données JSON attendues).');
    }

    return payload;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error("Délai d'attente dépassé lors de la communication avec le serveur.");
    }
    if (err instanceof TypeError) {
      throw new Error('Impossible de contacter le serveur backend. Vérifiez que FastAPI est démarré.');
    }
    throw new Error(err?.message || 'Une erreur inattendue est survenue.');
  } finally {
    clearTimeout(timer);
  }
}

function qs(params) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) {
      search.set(k, String(v));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
}

export function getMarketSummary(base = 'USD') {
  return request(`/market/summary${qs({ base })}`);
}

export function getFiatRates(base = 'USD') {
  return request(`/fiat${qs({ base })}`);
}

export function getFiatHistory(base = 'USD', quote = 'EUR', days = 30) {
  return request(`/fiat/history${qs({ base, quote, days })}`);
}

export function getCryptoMarkets(vsCurrency = 'usd', limit = 50) {
  return request(`/crypto${qs({ vs_currency: vsCurrency, limit })}`);
}

export function getCryptoHistory(coinId, vsCurrency = 'usd', days = 7) {
  return request(`/crypto/${encodeURIComponent(coinId)}/history${qs({ vs_currency: vsCurrency, days })}`);
}

export function getAvailableAssets() {
  return request('/assets');
}

export function convertAssets(payload) {
  return request('/convert', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function checkNotifications(alerts) {
  return request('/notifications/check', {
    method: 'POST',
    body: JSON.stringify({ alerts }),
  });
}
