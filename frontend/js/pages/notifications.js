import { getAvailableAssets } from '../api.js';
import { escapeHtml, formatDateTime, formatNumber } from '../format.js';
import { icons } from '../icons.js';
import { emptyHtml, errorHtml, loadingHtml, warningHtml } from '../ui.js';

export function mountNotificationsPage(container, ctx) {
  let active = true;

  const state = {
    assets: null,
    loadingAssets: true,
    assetsError: null,
    selectedAssetKey: 'crypto:bitcoin',
    condition: 'above',
    targetPrice: '',
    formError: null,
  };

  function getAssetLookup() {
    const map = {};
    if (!state.assets) return map;
    for (const c of state.assets.crypto || []) {
      map[`crypto:${c.id}`] = { ...c, referenceLabel: 'USD', currentPrice: c.price_usd };
    }
    for (const f of state.assets.fiat || []) {
      map[`fiat:${f.id}`] = { ...f, referenceLabel: 'par 1 USD', currentPrice: f.rate_per_usd };
    }
    return map;
  }

  function render() {
    if (!active) return;

    const alerts = ctx.getAlerts();
    const checkResults = ctx.getCheckResults();
    const checking = ctx.isCheckingAlerts();
    const lookup = getAssetLookup();
    const selectedAsset = lookup[state.selectedAssetKey];

    const statusMap = {};
    for (const r of checkResults?.results || []) {
      statusMap[r.id] = r;
    }

    let formSection = '';
    if (state.loadingAssets && !state.assets) {
      formSection = loadingHtml('Chargement des actifs...');
    } else if (state.assetsError && !state.assets) {
      formSection = errorHtml(state.assetsError, { retryId: 'notif-assets-retry' });
    } else if (state.assets) {
      const cryptoOpts = (state.assets.crypto || [])
        .map((c) => {
          const k = `crypto:${c.id}`;
          return `<option value="${escapeHtml(k)}" ${k === state.selectedAssetKey ? 'selected' : ''}>${escapeHtml(c.symbol)} — ${escapeHtml(c.name)}</option>`;
        })
        .join('');
      const fiatOpts = (state.assets.fiat || [])
        .map((f) => {
          const k = `fiat:${f.id}`;
          return `<option value="${escapeHtml(k)}" ${k === state.selectedAssetKey ? 'selected' : ''}>${escapeHtml(f.symbol)} — ${escapeHtml(f.name)}</option>`;
        })
        .join('');

      const placeholder =
        selectedAsset?.currentPrice != null
          ? `Actuel : ${formatNumber(selectedAsset.currentPrice, 4)}`
          : 'Ex : 50000';

      formSection = `
        <form id="create-alert-form" class="card stack-md" novalidate>
          <h2 style="font-size: 16px; font-weight: 600;">Nouvelle alerte de prix</h2>

          <div class="grid-3">
            <div>
              <label for="alert-asset" class="field-label">Actif suivi</label>
              <select id="alert-asset" class="select input-full">
                <optgroup label="Cryptomonnaies (prix en USD)">${cryptoOpts}</optgroup>
                <optgroup label="Devises (taux par 1 USD)">${fiatOpts}</optgroup>
              </select>
            </div>

            <div>
              <label for="alert-condition" class="field-label">Condition</label>
              <select id="alert-condition" class="select input-full">
                <option value="above" ${state.condition === 'above' ? 'selected' : ''}>Prix supérieur ou égal à (≥)</option>
                <option value="below" ${state.condition === 'below' ? 'selected' : ''}>Prix inférieur ou égal à (≤)</option>
              </select>
            </div>

            <div>
              <label for="alert-target" class="field-label">
                Prix cible (${escapeHtml(selectedAsset?.referenceLabel || 'USD')})
              </label>
              <input id="alert-target" type="number" step="any" class="input input-full tabular"
                value="${escapeHtml(state.targetPrice)}" placeholder="${escapeHtml(placeholder)}" />
            </div>
          </div>

          <p id="alert-ref-hint" class="muted" style="font-size: 12px;">
            ${
              selectedAsset?.currentPrice != null
                ? `Cours actuel de référence : <strong style="color: var(--text-primary);">${escapeHtml(formatNumber(selectedAsset.currentPrice, 4))} ${escapeHtml(selectedAsset.referenceLabel)}</strong>`
                : ''
            }
          </p>

          ${
            state.formError
              ? `<p class="negative" style="font-size: 12px; font-weight: 600;">${escapeHtml(state.formError)}</p>`
              : ''
          }

          <div>
            <button type="submit" id="create-alert-btn" data-testid="create-alert-btn" class="btn-primary">
              ${icons.plus(16)}
              Créer l'alerte
            </button>
          </div>
        </form>
      `;
    }

    let listHtml = '';
    if (alerts.length === 0) {
      listHtml = emptyHtml(
        'Aucune alerte configurée',
        'Créez votre première alerte ci-dessus pour surveiller un seuil de prix.'
      );
    } else {
      const itemsHtml = alerts
        .map((alert) => {
          const evalItem = statusMap[alert.id];
          const isTriggered = alert.enabled && evalItem?.triggered;
          const badgeClass = !alert.enabled
            ? 'badge-disabled'
            : isTriggered
            ? 'badge-triggered'
            : 'badge-active';
          const badgeText = !alert.enabled
            ? 'Désactivée'
            : isTriggered
            ? 'Seuil atteint !'
            : 'Active';

          return `
            <div class="card row-between" data-testid="alert-item-${escapeHtml(alert.id)}"
              style="border-color: ${isTriggered ? 'var(--coral)' : 'var(--border-color)'};">
              <div class="stack-sm" style="gap: 4px;">
                <div class="row-center" style="flex-wrap: wrap;">
                  <strong style="font-size: 14px;">${escapeHtml(alert.asset_name)} (${escapeHtml(alert.asset_symbol)})</strong>
                  <span class="badge-pill ${badgeClass}">${badgeText}</span>
                </div>
                <p class="muted" style="font-size: 14px;">
                  Condition :
                  <strong style="color: var(--text-primary);">
                    ${alert.condition === 'above' ? '≥' : '≤'}
                    ${escapeHtml(formatNumber(alert.target_price, 4))}
                    ${alert.asset_type === 'fiat' ? 'par 1 USD' : 'USD'}
                  </strong>
                  ${
                    evalItem?.current_price != null
                      ? ` &bull; Cours actuel : <strong style="color: var(--text-primary);">${escapeHtml(formatNumber(evalItem.current_price, 4))}</strong>`
                      : ''
                  }
                </p>
                ${
                  evalItem?.error
                    ? `<p class="negative" style="font-size: 12px;">${escapeHtml(evalItem.error)}</p>`
                    : ''
                }
              </div>

              <div class="row-center">
                <button type="button" class="btn-secondary" data-toggle-alert="${escapeHtml(alert.id)}"
                  aria-label="${alert.enabled ? 'Désactiver l’alerte' : 'Activer l’alerte'}">
                  ${alert.enabled ? `${icons.bellOff(15)} Désactiver` : `${icons.bell(15)} Activer`}
                </button>
                <button type="button" class="btn-danger-icon" data-delete-alert="${escapeHtml(alert.id)}"
                  title="Supprimer l'alerte" aria-label="Supprimer l'alerte">
                  ${icons.trash(16)}
                </button>
              </div>
            </div>
          `;
        })
        .join('');

      listHtml = `
        <div class="stack-sm">
          <div class="row-between muted" style="font-size: 12px;">
            <span>${alerts.length} alerte(s) enregistrée(s)</span>
            ${checkResults?.checked_at ? `<span>Dernière vérification : ${escapeHtml(formatDateTime(checkResults.checked_at))}</span>` : ''}
          </div>
          ${itemsHtml}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="max-w-lg-box stack-lg">
        <div class="page-header">
          <div>
            <h1 class="page-title">Notifications</h1>
            <p class="page-subtitle">Créez et gérez vos alertes de prix locales sur les devises et cryptomonnaies</p>
          </div>
          <button type="button" id="check-alerts-btn" class="btn-primary" ${checking || alerts.length === 0 ? 'disabled' : ''}>
            <span class="${checking ? 'spin' : ''}" style="display: inline-flex;">${icons.refresh(16)}</span>
            Vérifier les cours
          </button>
        </div>

        <div class="info-banner">
          <span style="color: var(--accent); display: inline-flex; margin-top: 2px;">${icons.info(20)}</span>
          <div>
            <p style="font-size: 14px; font-weight: 600;">Surveillance locale uniquement</p>
            <p class="muted" style="font-size: 12px; margin-top: 2px;">
              Vos alertes sont enregistrées dans le navigateur (<code>localStorage</code>). Elles sont vérifiées
              uniquement lorsque l'application Crypto&amp;FX est ouverte dans votre navigateur : aucune
              surveillance en arrière-plan n'est effectuée lorsque l'onglet ou le navigateur est fermé.
            </p>
          </div>
        </div>

        ${formSection}
        ${warningHtml(checkResults?.warning)}
        ${listHtml}
      </div>
    `;

    // Écouteurs
    container.querySelector('#check-alerts-btn')?.addEventListener('click', () => {
      ctx.checkAlerts(ctx.getAlerts());
    });
    container.querySelector('#notif-assets-retry')?.addEventListener('click', loadAssets);

    container.querySelector('#alert-asset')?.addEventListener('change', (e) => {
      state.selectedAssetKey = e.target.value;
      render();
    });
    container.querySelector('#alert-condition')?.addEventListener('change', (e) => {
      state.condition = e.target.value;
    });
    container.querySelector('#alert-target')?.addEventListener('input', (e) => {
      state.targetPrice = e.target.value;
    });

    container.querySelector('#create-alert-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.formError = null;
      const parsedTarget = Number(String(state.targetPrice).replace(',', '.'));
      if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
        state.formError = 'Veuillez saisir un prix cible strictement positif.';
        render();
        return;
      }

      const idx = state.selectedAssetKey.indexOf(':');
      const assetType = state.selectedAssetKey.slice(0, idx);
      const assetId = state.selectedAssetKey.slice(idx + 1);
      const assetMeta = lookup[state.selectedAssetKey];

      const newAlert = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        asset_id: assetId,
        asset_type: assetType,
        asset_symbol: assetMeta?.symbol || assetId.toUpperCase(),
        asset_name: assetMeta?.name || assetId,
        condition: state.condition,
        target_price: parsedTarget,
        enabled: true,
        created_at: new Date().toISOString(),
      };

      const next = [newAlert, ...ctx.getAlerts()];
      state.targetPrice = '';
      ctx.setAlerts(next);
      ctx.checkAlerts(next);
      render();
    });

    container.querySelectorAll('[data-toggle-alert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-alert');
        const next = ctx.getAlerts().map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a));
        ctx.setAlerts(next);
        render();
      });
    });

    container.querySelectorAll('[data-delete-alert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-alert');
        const next = ctx.getAlerts().filter((a) => a.id !== id);
        ctx.setAlerts(next);
        render();
      });
    });
  }

  async function loadAssets() {
    state.loadingAssets = true;
    state.assetsError = null;
    render();
    try {
      state.assets = await getAvailableAssets();
    } catch (err) {
      state.assetsError = err.message;
    } finally {
      state.loadingAssets = false;
      render();
    }
  }

  loadAssets();

  return {
    rerender: () => {
      if (active) render();
    },
    cleanup: () => {
      active = false;
    },
  };
}
