import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, TrendingUp } from 'lucide-react';
import { extractErrorMessage, getFiatHistory, getFiatRates } from '../api/client';
import AssetChart from '../components/AssetChart';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SourceBadge,
  WarningBanner,
} from '../components/StateViews';
import { useTheme } from '../context/ThemeContext';
import { formatNumber } from '../utils/format';

const MAJOR_FIAT = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY', 'MAD'];

export default function CurrenciesPage() {
  const { preferences } = useTheme();
  const [base, setBase] = useState(preferences.baseCurrency || 'USD');
  const [fiatData, setFiatData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [filterGroup, setFilterGroup] = useState('all'); // 'all' | 'major'
  const [sortBy, setSortBy] = useState('code-asc'); // 'code-asc' | 'name-asc' | 'rate-desc' | 'rate-asc'

  const [selectedQuote, setSelectedQuote] = useState(base === 'EUR' ? 'USD' : 'EUR');
  const [historyDays, setHistoryDays] = useState(30);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const loadRates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getFiatRates(base);
      setFiatData(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  useEffect(() => {
    if (selectedQuote === base) {
      setSelectedQuote(base === 'EUR' ? 'USD' : 'EUR');
    }
  }, [base, selectedQuote]);

  const loadHistory = useCallback(async () => {
    if (!selectedQuote || selectedQuote === base) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await getFiatHistory(base, selectedQuote, historyDays);
      setHistory(data);
    } catch (err) {
      setHistoryError(extractErrorMessage(err));
      setHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, [base, selectedQuote, historyDays]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredRates = useMemo(() => {
    const list = fiatData?.rates || [];
    const q = search.trim().toLowerCase();

    const filtered = list.filter((item) => {
      if (filterGroup === 'major' && !MAJOR_FIAT.includes(item.code)) {
        return false;
      }
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'code-asc') return a.code.localeCompare(b.code);
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'rate-desc') return (b.rate || 0) - (a.rate || 0);
      if (sortBy === 'rate-asc') return (a.rate || 0) - (b.rate || 0);
      return 0;
    });
  }, [fiatData, search, filterGroup, sortBy]);

  const availableBaseCodes = useMemo(() => {
    const codes = (fiatData?.rates || []).map((r) => r.code);
    return codes.length > 0 ? codes : MAJOR_FIAT;
  }, [fiatData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Devises</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Taux de change internationaux et évolution historique
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Base :
            <select
              value={base}
              onChange={(e) => setBase(e.target.value)}
              aria-label="Devise de base"
              className="ml-2 theme-input rounded-xl px-3 py-2 text-sm font-medium"
            >
              {availableBaseCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={loadRates}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </div>

      {loading && !fiatData && <LoadingState message="Chargement des taux de change..." />}
      {error && !fiatData && <ErrorState message={error} onRetry={loadRates} />}

      {fiatData && (
        <>
          <WarningBanner message={fiatData.warning} />

          {/* Graphique historique de la paire sélectionnée */}
          <div className="theme-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                <h2 className="text-base font-semibold">
                  Historique {base} / {selectedQuote}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedQuote}
                  onChange={(e) => setSelectedQuote(e.target.value)}
                  aria-label="Devise cible pour le graphique"
                  className="theme-input rounded-xl px-3 py-1.5 text-xs font-medium"
                >
                  {(fiatData.rates || [])
                    .filter((r) => r.code !== base)
                    .map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} — {r.name}
                      </option>
                    ))}
                </select>

                <div
                  className="inline-flex rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-surface-2)' }}
                >
                  {[7, 30, 90, 365].map((d) => (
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
              <LoadingState message="Chargement de l'historique..." />
            ) : historyError ? (
              <ErrorState message={historyError} onRetry={loadHistory} />
            ) : (
              <AssetChart
                data={(history?.points || []).map((p) => ({ label: p.date, rate: p.rate }))}
                dataKey="rate"
                xKey="label"
                unitLabel={selectedQuote}
                decimals={4}
                height={240}
              />
            )}
          </div>

          {/* Barre de recherche, filtre et tri */}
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
                placeholder="Rechercher une devise (ex : EUR, Dollar, MAD)..."
                aria-label="Rechercher une devise"
                className="w-full theme-input rounded-xl pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                aria-label="Filtrer les devises"
                className="theme-input rounded-xl px-3 py-2 text-sm"
              >
                <option value="all">Toutes les devises</option>
                <option value="major">Principales devises</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Trier les devises"
                className="theme-input rounded-xl px-3 py-2 text-sm"
              >
                <option value="code-asc">Code (A → Z)</option>
                <option value="name-asc">Nom (A → Z)</option>
                <option value="rate-desc">Taux décroissant</option>
                <option value="rate-asc">Taux croissant</option>
              </select>
            </div>
          </div>

          {/* Tableau des devises */}
          {filteredRates.length === 0 ? (
            <EmptyState
              title="Aucune devise trouvée"
              description="Aucune devise ne correspond à votre recherche."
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
                      <th className="py-3.5 px-4 font-semibold">Code</th>
                      <th className="py-3.5 px-4 font-semibold">Devise</th>
                      <th className="py-3.5 px-4 font-semibold">Symbole</th>
                      <th className="py-3.5 px-4 font-semibold text-right">
                        Taux (1 {base})
                      </th>
                      <th className="py-3.5 px-4 font-semibold text-right">Date marché</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Graphique</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                    {filteredRates.map((item) => {
                      const isSelected = item.code === selectedQuote;
                      return (
                        <tr
                          key={item.code}
                          className="transition-colors"
                          style={{
                            borderColor: 'var(--border-color)',
                            backgroundColor: isSelected ? 'var(--bg-surface-2)' : 'transparent',
                          }}
                        >
                          <td className="py-3 px-4 font-semibold text-sm">{item.code}</td>
                          <td className="py-3 px-4 text-sm">{item.name}</td>
                          <td className="py-3 px-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                            {item.symbol}
                          </td>
                          <td className="py-3 px-4 text-sm font-semibold text-right tabular-nums">
                            {formatNumber(item.rate, 4)}
                          </td>
                          <td className="py-3 px-4 text-xs text-right" style={{ color: 'var(--text-secondary)' }}>
                            {item.date || fiatData.market_date || '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {item.code !== base ? (
                              <button
                                type="button"
                                onClick={() => setSelectedQuote(item.code)}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer"
                                style={{
                                  backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-surface-2)',
                                  color: isSelected ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                              >
                                {isSelected ? 'Affiché' : 'Voir'}
                              </button>
                            ) : (
                              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                Base
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <SourceBadge
                  source={fiatData.source}
                  updatedAt={fiatData.fetched_at}
                  isStale={fiatData.is_stale}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
