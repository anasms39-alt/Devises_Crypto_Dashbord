import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
});

export function extractErrorMessage(err, fallback = 'Une erreur réseau est survenue.') {
  if (err?.response?.data?.detail) {
    const detail = err.response.data.detail;
    if (typeof detail === 'string') return detail;
    if (detail?.message) return detail.message;
  }
  if (err?.code === 'ECONNABORTED') {
    return "Délai d'attente dépassé lors de la communication avec le serveur.";
  }
  if (err?.message === 'Network Error') {
    return 'Impossible de contacter le serveur backend. Vérifiez que FastAPI est démarré.';
  }
  return err?.message || fallback;
}

export async function getMarketSummary(base = 'USD') {
  const { data } = await api.get('/market/summary', { params: { base } });
  return data;
}

export async function getFiatRates(base = 'USD') {
  const { data } = await api.get('/fiat', { params: { base } });
  return data;
}

export async function getFiatHistory(base = 'USD', quote = 'EUR', days = 30) {
  const { data } = await api.get('/fiat/history', { params: { base, quote, days } });
  return data;
}

export async function getCryptoMarkets(vsCurrency = 'usd', limit = 50) {
  const { data } = await api.get('/crypto', { params: { vs_currency: vsCurrency, limit } });
  return data;
}

export async function getCryptoHistory(coinId, vsCurrency = 'usd', days = 7) {
  const { data } = await api.get(`/crypto/${encodeURIComponent(coinId)}/history`, {
    params: { vs_currency: vsCurrency, days },
  });
  return data;
}

export async function getAvailableAssets() {
  const { data } = await api.get('/assets');
  return data;
}

export async function convertAssets(payload) {
  const { data } = await api.post('/convert', payload);
  return data;
}

export async function checkNotifications(alerts) {
  const { data } = await api.post('/notifications/check', { alerts });
  return data;
}
