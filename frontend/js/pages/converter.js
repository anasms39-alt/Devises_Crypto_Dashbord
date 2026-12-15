import { convertAssets, getAvailableAssets } from '../api.js';
import { escapeHtml, formatNumber } from '../format.js';
import { icons } from '../icons.js';
import { errorHtml, loadingHtml, sourceBadgeHtml, warningHtml } from '../ui.js';

export function mountConverterPage(container, ctx) {
  let active = true;
  const decimals = ctx.preferences.decimals ?? 2;

  const state = {
    assets: null,
    loadingAssets: true,
    assetsError: null,
    fromKey: 'crypto:bitcoin',
    toKey: 'fiat:EUR',
    amount: '1',
    result: null,
    converting: false,
    convertError: null,
  };

  function parseAssetKey(key) {
    const idx = key.indexOf(':');
    return {
      type: key.slice(0, idx),
      id: key.slice(idx + 1),
    };
  }

  function renderOptions(selectedKey, cryptoFirst = true) {
    const cryptos = state.assets?.crypto || [];
    const fiats = state.assets?.fiat || [];

    const cryptoGroup = `<optgroup label="Cryptomonnaies">${cryptos
      .map((c) => {
        const key = `crypto:${c.id}`;
        return `<option value="${escapeHtml(key)}" ${key === selectedKey ? 'selected' : ''}>${escapeHtml(c.symbol)} — ${escapeHtml(c.name)}</option>`;
      })
      .join('')}</optgroup>`;

    const fiatGroup = `<optgroup label="Devises traditionnelles">${fiats
      .map((f) => {
        const key = `fiat:${f.id}`;
        return `<option value="${escapeHtml(key)}" ${key === selectedKey ? 'selected' : ''}>${escapeHtml(f.symbol)} — ${escapeHtml(f.name)}</option>`;
      })
      .join('')}</optgroup>`;

    return cryptoFirst ? `${cryptoGroup}${fiatGroup}` : `${fiatGroup}${cryptoGroup}`;
  }

  function renderResultSection() {
    const out = container.querySelector('#converter-output');
    if (!out) return;

    let html = '';
    if (state.convertError) {
      html += errorHtml(state.convertError, {
        title: 'Conversion impossible',
        retryId: 'convert-retry-btn',
      });
    }
    if (state.result) {
      const r = state.result;
      html += `
        <div class="card stack-md" data-testid="conversion-result">
          ${warningHtml(r.warning)}
          <div>
            <p class="muted" style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Résultat calculé</p>
            <p class="result-big">
              ${escapeHtml(formatNumber(r.amount, decimals))} ${escapeHtml(r.from_asset.symbol)} =
              ${escapeHtml(formatNumber(r.result, decimals))} ${escapeHtml(r.to_asset.symbol)}
            </p>
          </div>
          <div class="result-rates">
            <div>
              <span class="muted">Taux direct : </span>
              <strong class="tabular">1 ${escapeHtml(r.from_asset.symbol)} = ${escapeHtml(formatNumber(r.rate, 6))} ${escapeHtml(r.to_asset.symbol)}</strong>
            </div>
            <div>
              <span class="muted">Taux inverse : </span>
              <strong class="tabular">1 ${escapeHtml(r.to_asset.symbol)} = ${escapeHtml(formatNumber(r.inverse_rate, 6))} ${escapeHtml(r.from_asset.symbol)}</strong>
            </div>
          </div>
          ${sourceBadgeHtml({
            source: (r.sources || []).join(' & '),
            updatedAt: r.updated_at,
            isStale: r.is_stale,
          })}
        </div>
      `;
    }

    out.innerHTML = html;
    out.querySelector('#convert-retry-btn')?.addEventListener('click', runConversion);
  }

  function render() {
    if (!active) return;

    let bodyHtml = '';
    if (state.loadingAssets && !state.assets) {
      bodyHtml = loadingHtml('Chargement des actifs disponibles...');
    } else if (state.assetsError && !state.assets) {
      bodyHtml = errorHtml(state.assetsError, { retryId: 'assets-retry-btn' });
    } else if (state.assets) {
      bodyHtml = `
        ${warningHtml(state.assets.warning)}

        <form id="converter-form" class="card stack-md" novalidate>
          <div class="converter-pair">
            <div>
              <label for="from-asset" class="field-label" style="text-transform: uppercase; letter-spacing: 0.04em;">Actif source</label>
              <select id="from-asset" class="select input-full">${renderOptions(state.fromKey, true)}</select>
            </div>

            <div style="display: flex; justify-content: center;">
              <button type="button" id="swap-assets-btn" data-testid="swap-assets-btn" class="swap-btn"
                title="Inverser les deux actifs" aria-label="Inverser les deux actifs">
                ${icons.arrowLeftRight(20)}
              </button>
            </div>

            <div>
              <label for="to-asset" class="field-label" style="text-transform: uppercase; letter-spacing: 0.04em;">Actif cible</label>
              <select id="to-asset" class="select input-full">${renderOptions(state.toKey, false)}</select>
            </div>
          </div>

          <div class="converter-amount-row">
            <div style="flex: 1; min-width: 180px;">
              <label for="convert-amount" class="field-label" style="text-transform: uppercase; letter-spacing: 0.04em;">Montant</label>
              <input id="convert-amount" type="number" step="any" class="input input-full tabular"
                style="font-size: 16px; font-weight: 600;" value="${escapeHtml(state.amount)}" placeholder="Entrez un montant..." />
            </div>

            <button type="submit" id="convert-submit-btn" data-testid="convert-submit-btn" class="btn-primary"
              style="padding: 10px 22px;" ${state.converting ? 'disabled' : ''}>
              <span class="${state.converting ? 'spin' : ''}" style="display: inline-flex;">
                ${state.converting ? icons.refresh(16) : icons.calculator(16)}
              </span>
              Convertir
            </button>
          </div>
        </form>

        <div id="converter-output" class="stack-md"></div>
      `;
    } else {
      bodyHtml = errorHtml('Impossible de charger les actifs financiers.', { retryId: 'assets-retry-btn' });
    }

    container.innerHTML = `
      <div class="converter-box stack-lg">
        <div>
          <h1 class="page-title">Convertisseur</h1>
          <p class="page-subtitle">Conversion en temps réel entre devises traditionnelles et cryptomonnaies</p>
        </div>
        ${bodyHtml}
      </div>
    `;

    if (state.assets) {
      renderResultSection();

      container.querySelector('#from-asset')?.addEventListener('change', (e) => {
        state.fromKey = e.target.value;
      });
      container.querySelector('#to-asset')?.addEventListener('change', (e) => {
        state.toKey = e.target.value;
      });
      container.querySelector('#convert-amount')?.addEventListener('input', (e) => {
        state.amount = e.target.value;
      });
      container.querySelector('#swap-assets-btn')?.addEventListener('click', () => {
        const tmp = state.fromKey;
        state.fromKey = state.toKey;
        state.toKey = tmp;
        render();
        runConversion();
      });
      container.querySelector('#converter-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        runConversion();
      });
    }

    container.querySelector('#assets-retry-btn')?.addEventListener('click', loadAssets);
  }

  async function runConversion() {
    const numericAmount = Number(String(state.amount).replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      state.convertError = 'Veuillez saisir un montant numérique strictement positif.';
      state.result = null;
      renderResultSection();
      return;
    }

    const fromAsset = parseAssetKey(state.fromKey);
    const toAsset = parseAssetKey(state.toKey);
    if (!fromAsset.id || !toAsset.id) {
      state.convertError = 'Veuillez sélectionner un actif source et un actif cible.';
      renderResultSection();
      return;
    }

    state.converting = true;
    state.convertError = null;
    const submitBtn = container.querySelector('#convert-submit-btn');
    if (submitBtn) submitBtn.disabled = true;

    try {
      state.result = await convertAssets({
        from_id: fromAsset.id,
        from_type: fromAsset.type,
        to_id: toAsset.id,
        to_type: toAsset.type,
        amount: numericAmount,
      });
    } catch (err) {
      state.convertError = err.message;
      state.result = null;
    } finally {
      state.converting = false;
      if (active) {
        if (submitBtn) submitBtn.disabled = false;
        renderResultSection();
      }
    }
  }

  async function loadAssets() {
    state.loadingAssets = true;
    state.assetsError = null;
    render();
    try {
      state.assets = await getAvailableAssets();
      state.loadingAssets = false;
      render();
      runConversion();
    } catch (err) {
      state.assetsError = err.message;
      state.loadingAssets = false;
      render();
    }
  }

  loadAssets();

  return () => {
    active = false;
  };
}
