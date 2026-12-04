import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Calculator, RefreshCw } from 'lucide-react';
import { convertAssets, extractErrorMessage, getAvailableAssets } from '../api/client';
import { ErrorState, LoadingState, SourceBadge, WarningBanner } from '../components/StateViews';
import { useTheme } from '../context/ThemeContext';
import { formatNumber } from '../utils/format';

export default function ConverterPage() {
  const { preferences } = useTheme();
  const decimals = preferences.decimals ?? 2;

  const [assets, setAssets] = useState(null);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetsError, setAssetsError] = useState(null);

  const [fromKey, setFromKey] = useState('crypto:bitcoin');
  const [toKey, setToKey] = useState('fiat:EUR');
  const [amount, setAmount] = useState('1');

  const [result, setResult] = useState(null);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState(null);

  const loadAssets = useCallback(async () => {
    setLoadingAssets(true);
    setAssetsError(null);
    try {
      const data = await getAvailableAssets();
      setAssets(data);
    } catch (err) {
      setAssetsError(extractErrorMessage(err));
    } finally {
      setLoadingAssets(false);
    }
  }, []);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const parsedOptions = useMemo(() => {
    if (!assets) return { fiat: [], crypto: [] };
    return {
      fiat: assets.fiat || [],
      crypto: assets.crypto || [],
    };
  }, [assets]);

  const parseAssetKey = (key) => {
    const [type, ...rest] = key.split(':');
    return { type, id: rest.join(':') };
  };

  const runConversion = useCallback(
    async (customFromKey = fromKey, customToKey = toKey, customAmount = amount) => {
      const numericAmount = Number(String(customAmount).replace(',', '.'));
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setConvertError('Veuillez saisir un montant numérique strictement positif.');
        setResult(null);
        return;
      }

      const fromAsset = parseAssetKey(customFromKey);
      const toAsset = parseAssetKey(customToKey);
      if (!fromAsset.id || !toAsset.id) {
        setConvertError('Veuillez sélectionner un actif source et un actif cible.');
        return;
      }

      setConverting(true);
      setConvertError(null);
      try {
        const res = await convertAssets({
          from_id: fromAsset.id,
          from_type: fromAsset.type,
          to_id: toAsset.id,
          to_type: toAsset.type,
          amount: numericAmount,
        });
        setResult(res);
      } catch (err) {
        setConvertError(extractErrorMessage(err));
        setResult(null);
      } finally {
        setConverting(false);
      }
    },
    [fromKey, toKey, amount]
  );

  // Lancer une conversion initiale dès que les actifs sont chargés
  useEffect(() => {
    if (assets && !result && !convertError) {
      runConversion(fromKey, toKey, amount);
    }
  }, [assets]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwap = () => {
    const nextFrom = toKey;
    const nextTo = fromKey;
    setFromKey(nextFrom);
    setToKey(nextTo);
    runConversion(nextFrom, nextTo, amount);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runConversion();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Convertisseur</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Conversion en temps réel entre devises traditionnelles et cryptomonnaies
        </p>
      </div>

      {loadingAssets && !assets && <LoadingState message="Chargement des actifs disponibles..." />}
      {assetsError && !assets && <ErrorState message={assetsError} onRetry={loadAssets} />}

      {assets && (
        <>
          <WarningBanner message={assets.warning} />

          <form onSubmit={handleSubmit} className="theme-surface rounded-2xl p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
              {/* Actif source */}
              <div>
                <label
                  htmlFor="from-asset"
                  className="block text-xs font-semibold uppercase tracking-wide mb-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Actif source
                </label>
                <select
                  id="from-asset"
                  value={fromKey}
                  onChange={(e) => setFromKey(e.target.value)}
                  className="w-full theme-input rounded-xl px-3.5 py-2.5 text-sm font-medium"
                >
                  <optgroup label="Cryptomonnaies">
                    {parsedOptions.crypto.map((c) => (
                      <option key={`crypto:${c.id}`} value={`crypto:${c.id}`}>
                        {c.symbol} — {c.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Devises traditionnelles">
                    {parsedOptions.fiat.map((f) => (
                      <option key={`fiat:${f.id}`} value={`fiat:${f.id}`}>
                        {f.symbol} — {f.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Bouton d'inversion */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  title="Inverser les deux actifs"
                  aria-label="Inverser les deux actifs"
                  data-testid="swap-assets-btn"
                  className="w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                  style={{
                    backgroundColor: 'var(--bg-surface-2)',
                    color: 'var(--accent)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <ArrowLeftRight className="w-5 h-5" />
                </button>
              </div>

              {/* Actif cible */}
              <div>
                <label
                  htmlFor="to-asset"
                  className="block text-xs font-semibold uppercase tracking-wide mb-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Actif cible
                </label>
                <select
                  id="to-asset"
                  value={toKey}
                  onChange={(e) => setToKey(e.target.value)}
                  className="w-full theme-input rounded-xl px-3.5 py-2.5 text-sm font-medium"
                >
                  <optgroup label="Devises traditionnelles">
                    {parsedOptions.fiat.map((f) => (
                      <option key={`fiat:${f.id}`} value={`fiat:${f.id}`}>
                        {f.symbol} — {f.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Cryptomonnaies">
                    {parsedOptions.crypto.map((c) => (
                      <option key={`crypto:${c.id}`} value={`crypto:${c.id}`}>
                        {c.symbol} — {c.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Montant & bouton convertir */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="convert-amount"
                  className="block text-xs font-semibold uppercase tracking-wide mb-2"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Montant
                </label>
                <input
                  id="convert-amount"
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Entrez un montant..."
                  className="w-full theme-input rounded-xl px-3.5 py-2.5 text-base font-semibold tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={converting}
                data-testid="convert-submit-btn"
                className="px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {converting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Calculator className="w-4 h-4" />
                )}
                Convertir
              </button>
            </div>
          </form>

          {convertError && (
            <ErrorState
              title="Conversion impossible"
              message={convertError}
              onRetry={() => runConversion()}
            />
          )}

          {result && (
            <div className="theme-surface rounded-2xl p-6 space-y-4" data-testid="conversion-result">
              <WarningBanner message={result.warning} />

              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Résultat calculé
                </p>
                <p className="text-3xl font-bold mt-1 tabular-nums" style={{ color: 'var(--mint)' }}>
                  {formatNumber(result.amount, decimals)} {result.from_asset.symbol} ={' '}
                  {formatNumber(result.result, decimals)} {result.to_asset.symbol}
                </p>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t text-sm"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Taux direct : </span>
                  <span className="font-semibold tabular-nums">
                    1 {result.from_asset.symbol} = {formatNumber(result.rate, 6)} {result.to_asset.symbol}
                  </span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)' }}>Taux inverse : </span>
                  <span className="font-semibold tabular-nums">
                    1 {result.to_asset.symbol} = {formatNumber(result.inverse_rate, 6)} {result.from_asset.symbol}
                  </span>
                </div>
              </div>

              <SourceBadge
                source={(result.sources || []).join(' & ')}
                updatedAt={result.updated_at}
                isStale={result.is_stale}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
