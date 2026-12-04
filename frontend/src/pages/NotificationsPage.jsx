import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, Info, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  checkNotifications,
  extractErrorMessage,
  getAvailableAssets,
} from '../api/client';
import { EmptyState, ErrorState, LoadingState, WarningBanner } from '../components/StateViews';
import { formatDateTime, formatNumber } from '../utils/format';

export default function NotificationsPage({ alerts, setAlerts, checkResults, onCheckNow, checking }) {
  const [assets, setAssets] = useState(null);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetsError, setAssetsError] = useState(null);

  const [selectedAssetKey, setSelectedAssetKey] = useState('crypto:bitcoin');
  const [condition, setCondition] = useState('above');
  const [targetPrice, setTargetPrice] = useState('');
  const [formError, setFormError] = useState(null);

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

  const assetLookup = useMemo(() => {
    const map = {};
    if (!assets) return map;
    for (const c of assets.crypto || []) {
      map[`crypto:${c.id}`] = {
        ...c,
        referenceLabel: 'USD',
        currentPrice: c.price_usd,
      };
    }
    for (const f of assets.fiat || []) {
      map[`fiat:${f.id}`] = {
        ...f,
        referenceLabel: `par 1 USD`,
        currentPrice: f.rate_per_usd,
      };
    }
    return map;
  }, [assets]);

  const selectedAsset = assetLookup[selectedAssetKey];

  const handleCreateAlert = (e) => {
    e.preventDefault();
    setFormError(null);

    const parsedTarget = Number(String(targetPrice).replace(',', '.'));
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setFormError('Veuillez saisir un prix cible strictement positif.');
      return;
    }

    const [assetType, ...rest] = selectedAssetKey.split(':');
    const assetId = rest.join(':');
    if (!assetId) {
      setFormError('Veuillez sélectionner un actif valide.');
      return;
    }

    const newAlert = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      asset_id: assetId,
      asset_type: assetType,
      asset_symbol: selectedAsset?.symbol || assetId.toUpperCase(),
      asset_name: selectedAsset?.name || assetId,
      condition,
      target_price: parsedTarget,
      enabled: true,
      created_at: new Date().toISOString(),
    };

    const next = [newAlert, ...alerts];
    setAlerts(next);
    setTargetPrice('');
    onCheckNow(next);
  };

  const toggleAlert = (id) => {
    const next = alerts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
    setAlerts(next);
  };

  const deleteAlert = (id) => {
    const next = alerts.filter((a) => a.id !== id);
    setAlerts(next);
  };

  const statusMap = useMemo(() => {
    const map = {};
    for (const item of checkResults?.results || []) {
      map[item.id] = item;
    }
    return map;
  }, [checkResults]);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Créez et gérez vos alertes de prix locales sur les devises et cryptomonnaies
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCheckNow(alerts)}
          disabled={checking || alerts.length === 0}
          className="self-start sm:self-auto px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
          Vérifier les cours
        </button>
      </div>

      {/* Limitation explicite sur le stockage local */}
      <div
        className="rounded-2xl p-4 flex items-start gap-3 text-sm"
        style={{
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-color)',
        }}
      >
        <Info className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div>
          <p className="font-semibold">Surveillance locale uniquement</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Vos alertes sont enregistrées dans le navigateur (<code>localStorage</code>). Elles sont vérifiées
            uniquement lorsque l&apos;application Crypto&amp;FX est ouverte dans votre navigateur : aucune
            surveillance en arrière-plan n&apos;est effectuée lorsque l&apos;onglet ou le navigateur est fermé.
          </p>
        </div>
      </div>

      {loadingAssets && !assets && <LoadingState message="Chargement des actifs..." />}
      {assetsError && !assets && <ErrorState message={assetsError} onRetry={loadAssets} />}

      {assets && (
        <form onSubmit={handleCreateAlert} className="theme-surface rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-semibold">Nouvelle alerte de prix</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="alert-asset"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Actif suivi
              </label>
              <select
                id="alert-asset"
                value={selectedAssetKey}
                onChange={(e) => setSelectedAssetKey(e.target.value)}
                className="w-full theme-input rounded-xl px-3 py-2 text-sm"
              >
                <optgroup label="Cryptomonnaies (prix en USD)">
                  {(assets.crypto || []).map((c) => (
                    <option key={`crypto:${c.id}`} value={`crypto:${c.id}`}>
                      {c.symbol} — {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Devises (taux par 1 USD)">
                  {(assets.fiat || []).map((f) => (
                    <option key={`fiat:${f.id}`} value={`fiat:${f.id}`}>
                      {f.symbol} — {f.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label
                htmlFor="alert-condition"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Condition
              </label>
              <select
                id="alert-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full theme-input rounded-xl px-3 py-2 text-sm"
              >
                <option value="above">Prix supérieur ou égal à (≥)</option>
                <option value="below">Prix inférieur ou égal à (≤)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="alert-target"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Prix cible ({selectedAsset?.referenceLabel || 'USD'})
              </label>
              <input
                id="alert-target"
                type="number"
                step="any"
                min="0"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder={
                  selectedAsset?.currentPrice != null
                    ? `Actuel : ${formatNumber(selectedAsset.currentPrice, 4)}`
                    : 'Ex : 50000'
                }
                className="w-full theme-input rounded-xl px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          {selectedAsset?.currentPrice != null && (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Cours actuel de référence :{' '}
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {formatNumber(selectedAsset.currentPrice, 4)} {selectedAsset.referenceLabel}
              </span>
            </p>
          )}

          {formError && (
            <p className="text-xs font-medium" style={{ color: 'var(--negative)' }}>
              {formError}
            </p>
          )}

          <button
            type="submit"
            data-testid="create-alert-btn"
            className="px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Plus className="w-4 h-4" />
            Créer l&apos;alerte
          </button>
        </form>
      )}

      {checkResults?.warning && <WarningBanner message={checkResults.warning} />}

      {/* Liste des alertes */}
      {alerts.length === 0 ? (
        <EmptyState
          title="Aucune alerte configurée"
          description="Créez votre première alerte ci-dessus pour surveiller un seuil de prix."
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span>{alerts.length} alerte(s) enregistrée(s)</span>
            {checkResults?.checked_at && (
              <span>Dernière vérification : {formatDateTime(checkResults.checked_at)}</span>
            )}
          </div>

          {alerts.map((alert) => {
            const evalItem = statusMap[alert.id];
            const isTriggered = alert.enabled && evalItem?.triggered;

            return (
              <div
                key={alert.id}
                data-testid={`alert-item-${alert.id}`}
                className="theme-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  borderColor: isTriggered ? 'var(--coral)' : 'var(--border-color)',
                }}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">
                      {alert.asset_name} ({alert.asset_symbol})
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{
                        backgroundColor: !alert.enabled
                          ? 'var(--bg-surface-2)'
                          : isTriggered
                          ? 'rgba(242, 140, 130, 0.22)'
                          : 'rgba(53, 185, 176, 0.2)',
                        color: !alert.enabled
                          ? 'var(--text-secondary)'
                          : isTriggered
                          ? 'var(--negative)'
                          : 'var(--positive)',
                      }}
                    >
                      {!alert.enabled
                        ? 'Désactivée'
                        : isTriggered
                        ? 'Seuil atteint !'
                        : 'Active'}
                    </span>
                  </div>

                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Condition :{' '}
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {alert.condition === 'above' ? '≥' : '≤'}{' '}
                      {formatNumber(alert.target_price, 4)}{' '}
                      {alert.asset_type === 'fiat' ? 'par 1 USD' : 'USD'}
                    </span>
                    {evalItem?.current_price != null && (
                      <>
                        {' '}
                        &bull; Cours actuel :{' '}
                        <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formatNumber(evalItem.current_price, 4)}
                        </span>
                      </>
                    )}
                  </p>
                  {evalItem?.error && (
                    <p className="text-xs" style={{ color: 'var(--negative)' }}>
                      {evalItem.error}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => toggleAlert(alert.id)}
                    title={alert.enabled ? 'Désactiver' : 'Activer'}
                    aria-label={alert.enabled ? 'Désactiver l’alerte' : 'Activer l’alerte'}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface-2)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {alert.enabled ? (
                      <>
                        <BellOff className="w-3.5 h-3.5" />
                        Désactiver
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5" />
                        Activer
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteAlert(alert.id)}
                    title="Supprimer l'alerte"
                    aria-label="Supprimer l'alerte"
                    className="p-2 rounded-xl cursor-pointer transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: 'rgba(242, 140, 130, 0.16)',
                      color: 'var(--negative)',
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
