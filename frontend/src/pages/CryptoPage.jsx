import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, TrendingUp } from 'lucide-react';
import { extractErrorMessage, getCryptoHistory, getCryptoMarkets } from '../api/client';
import AssetChart from '../components/AssetChart';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SourceBadge,
  WarningBanner,
} from '../components/StateViews';
import { useTheme } from '../context/ThemeContext';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../utils/format';

export default function CryptoPage() {
  const { preferences } = useTheme();
  const decimals = preferences.decimals ?? 2;
  const preferredVs = ['USD', 'EUR', 'GBP', 'JPY', 'CHF'].includes(preferences.baseCurrency)
    ? preferences.baseCurrency.toLowerCase()
    : 'usd';

  const [vsCurrency, setVsCurrency] = useState(preferredVs);
  const [cryptoData, setCryptoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [trendFilter, setTrendFilter] = useState('all'); // 'all' | 'up' | 'down'
  const [sortBy, setSortBy] = useState('rank-asc');

  const [selectedCoinId, setSelectedCoinId] = useState('bitcoin');
  const [historyDays, setHistoryDays] = useState(7);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const loadMarkets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCryptoMarkets(vsCurrency, 50);
      setCryptoData(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [vsCurrency]);

  useEffect(() => {
    loadMarkets();
  }, [loadMarkets]);

  const loadHistory = useCallback(async () => {
    if (!selectedCoinId) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await getCryptoHistory(selectedCoinId, vsCurrency, historyDays);
      setHistory(data);
    } catch (err) {
      setHistoryError(extractErrorMessage(err));
      setHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, [selectedCoinId, vsCurrency, historyDays]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredCryptos = useMemo(() => {
    const items = cryptoData?.items || [];
    const q = search.trim().toLowerCase();

    const filtered = items.filter((coin) => {
      const change = coin.price_change_percentage_24h;
      if (trendFilter === 'up' && (change === null || change < 0)) return false;
      if (trendFilter === 'down' && (change === null || change >= 0)) return false;
      if (!q) return true;
      return (
        coin.name.toLowerCase().includes(q) ||
        coin.symbol.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'rank-asc') return (a.market_cap_rank || 999) - (b.market_cap_rank || 999);
      if (sortBy === 'price-desc') return (b.current_price || 0) - (a.current_price || 0);
      if (sortBy === 'price-asc') return (a.current_price || 0) - (b.current_price || 0);
      if (sortBy === 'change-desc') return (b.price_change_percentage_24h || -999) - (a.price_change_percentage_24h || -999);
      if (sortBy === 'cap-desc') return (b.market_cap || 0) - (a.market_cap || 0);
      if (sortBy === 'vol-desc') return (b.total_volume || 0) - (a.total_volume || 0);
      return 0;
    });
  }, [cryptoData, search, trendFilter, sortBy]);

  const selectedCoin = useMemo(
    () => (cryptoData?.items || []).find((c) => c.id === selectedCoinId),
    [cryptoData, selectedCoinId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cryptomonnaies</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Cours, variations 24h, capitalisation et graphiques d&apos;évolution
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Devise :
            <select
              value={vsCurrency}
              onChange={(e) => setVsCurrency(e.target.value)}
              aria-label="Devise d'affichage crypto"
              className="ml-2 theme-input rounded-xl px-3 py-2 text-sm font-medium"
            >
              <option value="usd">USD</option>
              <option value="eur">EUR</option>
              <option value="gbp">GBP</option>
              <option value="chf">CHF</option>
              <option value="jpy">JPY</option>
            </select>
          </label>
          <button
            type="button"
            onClick={loadMarkets}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </div>

      {loading && !cryptoData && <LoadingState message="Chargement des cryptomonnaies..." />}
      {error && !cryptoData && <ErrorState message={error} onRetry={loadMarkets} />}

      {cryptoData && (
        <>
          <WarningBanner message={cryptoData.warning} />

          {/* Graphique de la cryptomonnaie sélectionnée */}
          <div className="theme-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                <h2 className="text-base font-semibold">
                  Évolution {selectedCoin ? `${selectedCoin.name} (${selectedCoin.symbol})` : selectedCoinId}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedCoinId}
                  onChange={(e) => setSelectedCoinId(e.target.value)}
                  aria-label="Sélectionner une cryptomonnaie pour le graphique"
                  className="theme-input rounded-xl px-3 py-1.5 text-xs font-medium"
                >
                  {(cryptoData.items || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.symbol})
                    </option>
                  ))}
                </select>

                <div
                  className="inline-flex rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-surface-2)' }}
                >
                  {[1, 7, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setHistoryDays(d)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                      style={
                        historyDays === d
                          ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                          : { color: 'var(--text-secondary)' }
                      }
                    >
                      {d}j
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {historyLoading ? (
              <LoadingState message="Chargement du graphique crypto..." />
            ) : historyError ? (
              <ErrorState message={historyError} onRetry={loadHistory} />
            ) : (
              <AssetChart
                data={(history?.points || []).map((p) => ({ label: p.label, price: p.price }))}
                dataKey="price"
                xKey="label"
                unitLabel={vsCurrency.toUpperCase()}
                decimals={decimals}
                height={250}
              />
            )}
          </div>

          {/* Filtres, recherche et tri */}
          <div className="theme-surface rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-secondary)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher une cryptomonnaie (ex : Bitcoin, ETH, Solana)..."
                aria-label="Rechercher une cryptomonnaie"
                className="w-full theme-input rounded-xl pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={trendFilter}
                onChange={(e) => setTrendFilter(e.target.value)}
                aria-label="Filtrer par tendance 24h"
                className="theme-input rounded-xl px-3 py-2 text-sm"
              >
                <option value="all">Toutes les tendances</option>
                <option value="up">En hausse (24h)</option>
                <option value="down">En baisse (24h)</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Trier les cryptomonnaies"
                className="theme-input rounded-xl px-3 py-2 text-sm"
              >
                <option value="rank-asc">Rang (1 → 50)</option>
                <option value="price-desc">Prix décroissant</option>
                <option value="price-asc">Prix croissant</option>
                <option value="change-desc">Meilleure variation 24h</option>
                <option value="cap-desc">Capitalisation</option>
                <option value="vol-desc">Volume 24h</option>
              </select>
            </div>
          </div>

          {/* Tableau */}
          {filteredCryptos.length === 0 ? (
            <EmptyState
              title="Aucune cryptomonnaie trouvée"
              description="Aucune cryptomonnaie ne correspond à vos critères."
            />
          ) : (
            <div className="theme-surface rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr
                      className="text-xs uppercase tracking-wider border-b"
                      style={{
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
                      <th className="py-3 px-3 font-semibold">#</th>
                      <th className="py-3 px-3 font-semibold">Actif</th>
                      <th className="py-3 px-3 font-semibold text-right">Prix</th>
                      <th className="py-3 px-3 font-semibold text-right">Variation 24h</th>
                      <th className="py-3 px-3 font-semibold text-right">Capitalisation</th>
                      <th className="py-3 px-3 font-semibold text-right">Volume 24h</th>
                      <th className="py-3 px-3 font-semibold text-right">Graphique</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                    {filteredCryptos.map((coin) => {
                      const change = coin.price_change_percentage_24h;
                      const isPositive = change !== null && change >= 0;
                      const isSelected = coin.id === selectedCoinId;
                      return (
                        <tr
                          key={coin.id}
                          style={{
                            borderColor: 'var(--border-color)',
                            backgroundColor: isSelected ? 'var(--bg-surface-2)' : 'transparent',
                          }}
                        >
                          <td className="py-3 px-3 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {coin.market_cap_rank || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              {coin.image && (
                                <img
                                  src={coin.image}
                                  alt={coin.name}
                                  className="w-6 h-6 rounded-full shrink-0"
                                />
                              )}
                              <div>
                                <p className="text-sm font-semibold">{coin.name}</p>
                                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                  {coin.symbol}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-sm font-semibold text-right tabular-nums whitespace-nowrap">
                            {formatCurrency(coin.current_price, cryptoData.vs_currency, decimals)}
                          </td>
                          <td
                            className="py-3 px-3 text-sm font-semibold text-right tabular-nums whitespace-nowrap"
                            style={{ color: isPositive ? 'var(--positive)' : 'var(--negative)' }}
                          >
                            {formatPercent(change)}
                          </td>
                          <td className="py-3 px-3 text-sm text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                            {formatCompactCurrency(coin.market_cap, cryptoData.vs_currency)}
                          </td>
                          <td className="py-3 px-3 text-sm text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                            {formatCompactCurrency(coin.total_volume, cryptoData.vs_currency)}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedCoinId(coin.id)}
                              className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                              style={{
                                backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-surface-2)',
                                color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                              }}
                            >
                              {isSelected ? 'Affiché' : 'Voir'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <SourceBadge
                  source={cryptoData.source}
                  updatedAt={cryptoData.fetched_at}
                  isStale={cryptoData.is_stale}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
