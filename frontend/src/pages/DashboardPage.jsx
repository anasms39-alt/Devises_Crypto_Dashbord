import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bitcoin, Globe, RefreshCw, TrendingUp } from 'lucide-react';
import {
  extractErrorMessage,
  getCryptoHistory,
  getFiatHistory,
  getMarketSummary,
} from '../api/client';
import AssetChart from '../components/AssetChart';
import {
  ErrorState,
  LoadingState,
  SourceBadge,
  WarningBanner,
} from '../components/StateViews';
import { useTheme } from '../context/ThemeContext';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../utils/format';

export default function DashboardPage({ onNavigate }) {
  const { preferences } = useTheme();
  const baseCurrency = preferences.baseCurrency || 'USD';
  const decimals = preferences.decimals ?? 2;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [chartMode, setChartMode] = useState('crypto'); // 'crypto' | 'fiat'
  const [chartDays, setChartDays] = useState(7);
  const [chartPoints, setChartPoints] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMarketSummary(baseCurrency);
      setSummary(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [baseCurrency]);

  const loadChart = useCallback(async () => {
    setChartLoading(true);
    setChartError(null);
    try {
      if (chartMode === 'crypto') {
        const res = await getCryptoHistory('bitcoin', baseCurrency.toLowerCase(), chartDays);
        setChartPoints(
          (res.points || []).map((p) => ({
            label: p.label,
            value: p.price,
          }))
        );
      } else {
        const quote = baseCurrency === 'EUR' ? 'USD' : 'EUR';
        const res = await getFiatHistory(baseCurrency, quote, Math.max(7, chartDays));
        setChartPoints(
          (res.points || []).map((p) => ({
            label: p.date,
            value: p.rate,
          }))
        );
      }
    } catch (err) {
      setChartError(extractErrorMessage(err));
      setChartPoints([]);
    } finally {
      setChartLoading(false);
    }
  }, [chartMode, chartDays, baseCurrency]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadChart();
  }, [loadChart]);

  const fiat = summary?.fiat;
  const crypto = summary?.crypto;
  const stats = crypto?.stats;
  const quoteCurrency = baseCurrency === 'EUR' ? 'USD' : 'EUR';

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Vue d&apos;ensemble des devises et cryptomonnaies (base {baseCurrency})
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadSummary();
            loadChart();
          }}
          disabled={loading}
          className="self-start sm:self-auto px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {loading && !summary && <LoadingState />}
      {error && !summary && <ErrorState message={error} onRetry={loadSummary} />}

      {summary && (
        <>
          {(summary.fiat_error || summary.crypto_error) && (
            <WarningBanner
              message={summary.fiat_error?.message || summary.crypto_error?.message}
            />
          )}
          {(fiat?.warning || crypto?.warning) && (
            <WarningBanner message={fiat?.warning || crypto?.warning} />
          )}

          {/* Indicateurs clés */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="theme-surface rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span>Capitalisation Top 25 Crypto</span>
                <Bitcoin className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              </div>
              <p className="text-xl font-bold mt-2">
                {stats ? formatCompactCurrency(stats.total_market_cap, crypto.vs_currency) : '—'}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Volume 24h : {stats ? formatCompactCurrency(stats.total_volume_24h, crypto.vs_currency) : '—'}
              </p>
            </div>

            <div className="theme-surface rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span>Meilleure hausse 24h</span>
                <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--positive)' }} />
              </div>
              <p className="text-xl font-bold mt-2">
                {stats?.top_gainer ? `${stats.top_gainer.name} (${stats.top_gainer.symbol})` : '—'}
              </p>
              <p className="text-xs font-semibold mt-1" style={{ color: 'var(--positive)' }}>
                {stats?.top_gainer ? formatPercent(stats.top_gainer.price_change_percentage_24h) : '—'}
              </p>
            </div>

            <div className="theme-surface rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span>Plus forte baisse 24h</span>
                <ArrowDownRight className="w-4 h-4" style={{ color: 'var(--negative)' }} />
              </div>
              <p className="text-xl font-bold mt-2">
                {stats?.top_loser ? `${stats.top_loser.name} (${stats.top_loser.symbol})` : '—'}
              </p>
              <p className="text-xs font-semibold mt-1" style={{ color: 'var(--negative)' }}>
                {stats?.top_loser ? formatPercent(stats.top_loser.price_change_percentage_24h) : '—'}
              </p>
            </div>

            <div className="theme-surface rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span>Actifs suivis</span>
                <Globe className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              </div>
              <p className="text-xl font-bold mt-2">
                {(fiat?.total_currencies || 0) + (stats?.tracked_count || 0)}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {fiat?.total_currencies || 0} devises &bull; {stats?.tracked_count || 0} cryptos
              </p>
            </div>
          </div>

          {/* Graphique interactif */}
          <div className="theme-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                <h2 className="text-base font-semibold">
                  {chartMode === 'crypto'
                    ? `Évolution Bitcoin (${crypto?.vs_currency || baseCurrency})`
                    : `Évolution ${baseCurrency} / ${quoteCurrency}`}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-surface-2)' }}
                >
                  <button
                    type="button"
                    onClick={() => setChartMode('crypto')}
                    className="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                    style={
                      chartMode === 'crypto'
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    Bitcoin
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('fiat')}
                    className="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                    style={
                      chartMode === 'fiat'
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    {baseCurrency}/{quoteCurrency}
                  </button>
                </div>

                <div
                  className="inline-flex rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-surface-2)' }}
                >
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setChartDays(d)}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                      style={
                        chartDays === d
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

            {chartLoading ? (
              <LoadingState message="Chargement du graphique..." />
            ) : chartError ? (
              <ErrorState message={chartError} onRetry={loadChart} />
            ) : (
              <AssetChart
                data={chartPoints}
                dataKey="value"
                xKey="label"
                unitLabel={chartMode === 'crypto' ? (crypto?.vs_currency || baseCurrency) : quoteCurrency}
                decimals={chartMode === 'crypto' ? decimals : 4}
                height={270}
              />
            )}
          </div>

          {/* Listes résumées : Devises & Cryptomonnaies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Principales Devises */}
            <div className="theme-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Principales devises (1 {baseCurrency})</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('currencies')}
                  className="text-xs font-medium cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Voir tout
                </button>
              </div>
              {fiat ? (
                <>
                  <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                    {fiat.featured.map((item) => (
                      <div
                        key={item.code}
                        className="py-3 flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--border-color)' }}
                      >
                        <div>
                          <p className="text-sm font-semibold">{item.code}</p>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {item.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums">
                            {formatNumber(item.rate, 4)} {item.code}
                          </p>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {item.date || fiat.market_date}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <SourceBadge
                    source={fiat.source}
                    updatedAt={fiat.fetched_at}
                    isStale={fiat.is_stale}
                  />
                </>
              ) : (
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Données des devises indisponibles.
                </p>
              )}
            </div>

            {/* Principales Cryptomonnaies */}
            <div className="theme-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Principales cryptomonnaies</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('crypto')}
                  className="text-xs font-medium cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  Voir tout
                </button>
              </div>
              {crypto ? (
                <>
                  <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                    {crypto.featured.map((coin) => {
                      const change = coin.price_change_percentage_24h;
                      const isPositive = change !== null && change >= 0;
                      return (
                        <div
                          key={coin.id}
                          className="py-3 flex items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border-color)' }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {coin.image && (
                              <img
                                src={coin.image}
                                alt={coin.name}
                                className="w-7 h-7 rounded-full shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{coin.name}</p>
                              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                {coin.symbol} &bull; #{coin.market_cap_rank || '—'}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-semibold tabular-nums">
                              {formatCurrency(coin.current_price, crypto.vs_currency, decimals)}
                            </p>
                            <p
                              className="text-xs font-medium tabular-nums"
                              style={{ color: isPositive ? 'var(--positive)' : 'var(--negative)' }}
                            >
                              {formatPercent(change)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <SourceBadge
                    source={crypto.source}
                    updatedAt={crypto.fetched_at}
                    isStale={crypto.is_stale}
                  />
                </>
              ) : (
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Données des cryptomonnaies indisponibles.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
