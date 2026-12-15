import { getCryptoHistory, getCryptoMarkets } from '../api.js';
import { renderAreaChart } from '../chart.js';
import {
  escapeHtml,
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
} from '../format.js';
import { icons } from '../icons.js';
import {
  conversionBadgeHtml,
  emptyHtml,
  errorHtml,
  loadingHtml,
  sourceBadgeHtml,
  warningHtml,
} from '../ui.js';

// Devises de cotation proposées (MAD est converti côté backend via Frankfurter).
const VS_OPTIONS = ['usd', 'eur', 'gbp', 'chf', 'jpy', 'mad'];

export function mountCryptoPage(container, ctx) {
  let active = true;
  const decimals = ctx.preferences.decimals ?? 2;
  const preferredBase = String(ctx.preferences.baseCurrency || 'MAD').toLowerCase();
  const preferredVs = VS_OPTIONS.includes(preferredBase) ? preferredBase : 'usd';

  const state = {
    vsCurrency: preferredVs,
    cryptoData: null,
    loading: true,
    error: null,
    search: '',
    trendFilter: 'all',
    sortBy: 'rank-asc',
    selectedCoinId: 'bitcoin',
    historyDays: 7,
    history: null,
    historyLoading: false,
    historyError: null,
  };

  function getFilteredCryptos() {
    const items = state.cryptoData?.items || [];
    const q = state.search.trim().toLowerCase();

    const filtered = items.filter((coin) => {
      const chg = coin.price_change_percentage_24h;
      if (state.trendFilter === 'up' && (chg === null || chg < 0)) return false;
      if (state.trendFilter === 'down' && (chg === null || chg >= 0)) return false;
      if (!q) return true;
      return coin.name.toLowerCase().includes(q) || coin.symbol.toLowerCase().includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (state.sortBy === 'rank-asc') return (a.market_cap_rank || 999) - (b.market_cap_rank || 999);
      if (state.sortBy === 'price-desc') return (b.current_price || 0) - (a.current_price || 0);
      if (state.sortBy === 'price-asc') return (a.current_price || 0) - (b.current_price || 0);
      if (state.sortBy === 'change-desc') return (b.price_change_percentage_24h || -999) - (a.price_change_percentage_24h || -999);
      if (state.sortBy === 'cap-desc') return (b.market_cap || 0) - (a.market_cap || 0);
      if (state.sortBy === 'vol-desc') return (b.total_volume || 0) - (a.total_volume || 0);
      return 0;
    });
  }

  function renderTableBody(filtered) {
    const tableWrap = container.querySelector('#crypto-table-section');
    if (!tableWrap) return;

    if (filtered.length === 0) {
      tableWrap.innerHTML = emptyHtml(
        'Aucune cryptomonnaie trouvée',
        'Aucune cryptomonnaie ne correspond à vos critères.'
      );
      return;
    }

    const rowsHtml = filtered
      .map((coin) => {
        const chg = coin.price_change_percentage_24h;
        const isPos = chg !== null && chg >= 0;
        const isSelected = coin.id === state.selectedCoinId;
        return `
        <tr class="${isSelected ? 'selected-row' : ''}">
          <td class="muted" style="font-size: 12px; font-weight: 600;">${escapeHtml(coin.market_cap_rank || '—')}</td>
          <td>
            <div class="asset-cell">
              ${coin.image ? `<img src="${escapeHtml(coin.image)}" alt="${escapeHtml(coin.name)}" class="coin-img" />` : ''}
              <div>
                <p style="font-size: 14px; font-weight: 600;">${escapeHtml(coin.name)}</p>
                <p class="muted" style="font-size: 12px;">${escapeHtml(coin.symbol)}</p>
              </div>
            </div>
          </td>
          <td class="text-right tabular" style="font-weight: 600;">${escapeHtml(formatCurrency(coin.current_price, state.cryptoData.vs_currency, decimals))}</td>
          <td class="text-right tabular ${isPos ? 'positive' : 'negative'}" style="font-weight: 600;">${escapeHtml(formatPercent(chg))}</td>
          <td class="text-right tabular muted">${escapeHtml(formatCompactCurrency(coin.market_cap, state.cryptoData.vs_currency))}</td>
          <td class="text-right tabular muted">${escapeHtml(formatCompactCurrency(coin.total_volume, state.cryptoData.vs_currency))}</td>
          <td class="text-right">
            <button type="button" class="${isSelected ? 'btn-primary' : 'btn-secondary'}" style="padding: 4px 10px; font-size: 12px;" data-coin-btn="${escapeHtml(coin.id)}">${isSelected ? 'Affiché' : 'Voir'}</button>
          </td>
        </tr>`;
      })
      .join('');

    tableWrap.innerHTML = `
      <div class="card card-flush">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Actif</th>
                <th class="text-right">Prix</th>
                <th class="text-right">Variation 24h</th>
                <th class="text-right">Capitalisation</th>
                <th class="text-right">Volume 24h</th>
                <th class="text-right">Graphique</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="table-footer">
          ${sourceBadgeHtml({
            source: state.cryptoData.source,
            updatedAt: state.cryptoData.fetched_at,
            isStale: state.cryptoData.is_stale,
          })}
        </div>
      </div>
    `;

    tableWrap.querySelectorAll('[data-coin-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedCoinId = btn.getAttribute('data-coin-btn');
        loadHistory();
        render();
      });
    });
  }

  function render() {
    if (!active) return;
    const items = state.cryptoData?.items || [];
    const selectedCoin = items.find((c) => c.id === state.selectedCoinId);

    let bodyHtml = '';
    if (state.loading && !state.cryptoData) {
      bodyHtml = loadingHtml('Chargement des cryptomonnaies...');
    } else if (state.error && !state.cryptoData) {
      bodyHtml = errorHtml(state.error, { retryId: 'crypto-retry' });
    } else if (state.cryptoData) {
      const coinOptions = items
        .map(
          (c) =>
            `<option value="${escapeHtml(c.id)}" ${c.id === state.selectedCoinId ? 'selected' : ''}>${escapeHtml(c.name)} (${escapeHtml(c.symbol)})</option>`
        )
        .join('');

      bodyHtml = `
        ${warningHtml(state.cryptoData.warning)}

        <div class="card stack-md">
          <div class="row-between">
            <div class="row-center">
              <span style="color: var(--accent); display: inline-flex;">${icons.trendingUp(20)}</span>
              <h2 style="font-size: 16px; font-weight: 600;">
                Évolution ${selectedCoin ? `${escapeHtml(selectedCoin.name)} (${escapeHtml(selectedCoin.symbol)})` : escapeHtml(state.selectedCoinId)}
              </h2>
            </div>

            <div class="header-actions">
              <select id="crypto-coin-select" class="select" aria-label="Sélectionner une cryptomonnaie pour le graphique" style="font-size: 12px; padding: 6px 10px;">
                ${coinOptions}
              </select>
              <div class="segmented">
                ${[1, 7, 30, 90]
                  .map(
                    (d) =>
                      `<button type="button" class="seg-btn ${state.historyDays === d ? 'active' : ''}" data-crypto-days="${d}">${d}j</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div id="crypto-chart-box">
            ${
              state.historyLoading
                ? loadingHtml('Chargement du graphique crypto...')
                : state.historyError
                ? errorHtml(state.historyError, { retryId: 'crypto-hist-retry' })
                : ''
            }
          </div>
        </div>

        <div class="card toolbar">
          <div class="search-wrap">
            <span class="search-icon">${icons.search(16)}</span>
            <input type="text" id="crypto-search" class="input search-input" value="${escapeHtml(state.search)}"
              placeholder="Rechercher une cryptomonnaie (ex : Bitcoin, ETH, Solana)..." aria-label="Rechercher une cryptomonnaie" />
          </div>

          <div class="filter-group">
            <select id="crypto-trend-filter" class="select" aria-label="Filtrer par tendance 24h">
              <option value="all" ${state.trendFilter === 'all' ? 'selected' : ''}>Toutes les tendances</option>
              <option value="up" ${state.trendFilter === 'up' ? 'selected' : ''}>En hausse (24h)</option>
              <option value="down" ${state.trendFilter === 'down' ? 'selected' : ''}>En baisse (24h)</option>
            </select>
            <select id="crypto-sort" class="select" aria-label="Trier les cryptomonnaies">
              <option value="rank-asc" ${state.sortBy === 'rank-asc' ? 'selected' : ''}>Rang (1 → 50)</option>
              <option value="price-desc" ${state.sortBy === 'price-desc' ? 'selected' : ''}>Prix décroissant</option>
              <option value="price-asc" ${state.sortBy === 'price-asc' ? 'selected' : ''}>Prix croissant</option>
              <option value="change-desc" ${state.sortBy === 'change-desc' ? 'selected' : ''}>Meilleure variation 24h</option>
              <option value="cap-desc" ${state.sortBy === 'cap-desc' ? 'selected' : ''}>Capitalisation</option>
              <option value="vol-desc" ${state.sortBy === 'vol-desc' ? 'selected' : ''}>Volume 24h</option>
            </select>
          </div>
        </div>

        <div id="crypto-table-section"></div>
      `;
    } else {
      bodyHtml = errorHtml('Aucune donnée de cryptomonnaies reçue.', { retryId: 'crypto-retry' });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Cryptomonnaies</h1>
          <p class="page-subtitle">Cours, variations 24h, capitalisation et graphiques d'évolution</p>
        </div>

        <div class="header-actions">
          ${conversionBadgeHtml({
            convertedFrom: state.cryptoData?.converted_from,
            rate: state.cryptoData?.conversion_rate,
            source: state.cryptoData?.conversion_source,
          })}
          <label class="row-center" style="font-size: 12px; font-weight: 600;">
            <span class="muted">Devise :</span>
            <select id="crypto-vs-select" class="select" aria-label="Devise d'affichage crypto">
              ${VS_OPTIONS.map(
                (c) =>
                  `<option value="${c}" ${c === state.vsCurrency ? 'selected' : ''}>${c.toUpperCase()}</option>`
              ).join('')}
            </select>
          </label>
          <button type="button" id="crypto-refresh-btn" class="btn-primary" ${state.loading ? 'disabled' : ''}>
            <span class="${state.loading ? 'spin' : ''}" style="display: inline-flex;">${icons.refresh(16)}</span>
            Actualiser
          </button>
        </div>
      </div>
      ${bodyHtml}
    `;

    if (state.cryptoData) {
      if (!state.historyLoading && !state.historyError) {
        const chartBox = container.querySelector('#crypto-chart-box');
        const pts = (state.history?.points || []).map((p) => ({ label: p.label, price: p.price }));
        renderAreaChart(chartBox, pts, {
          valueKey: 'price',
          labelKey: 'label',
          unitLabel: state.vsCurrency.toUpperCase(),
          decimals,
          height: 250,
        });
      }

      renderTableBody(getFilteredCryptos());

      container.querySelector('#crypto-coin-select')?.addEventListener('change', (e) => {
        state.selectedCoinId = e.target.value;
        loadHistory();
        render();
      });

      container.querySelectorAll('[data-crypto-days]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.historyDays = Number(btn.getAttribute('data-crypto-days'));
          loadHistory();
        });
      });

      container.querySelector('#crypto-search')?.addEventListener('input', (e) => {
        state.search = e.target.value;
        renderTableBody(getFilteredCryptos());
      });

      container.querySelector('#crypto-trend-filter')?.addEventListener('change', (e) => {
        state.trendFilter = e.target.value;
        renderTableBody(getFilteredCryptos());
      });

      container.querySelector('#crypto-sort')?.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        renderTableBody(getFilteredCryptos());
      });

      container.querySelector('#crypto-hist-retry')?.addEventListener('click', loadHistory);
    }

    container.querySelector('#crypto-vs-select')?.addEventListener('change', (e) => {
      state.vsCurrency = e.target.value;
      loadMarkets();
      loadHistory();
    });

    container.querySelector('#crypto-refresh-btn')?.addEventListener('click', loadMarkets);
    container.querySelector('#crypto-retry')?.addEventListener('click', loadMarkets);
  }

  async function loadMarkets() {
    state.loading = true;
    state.error = null;
    render();
    try {
      state.cryptoData = await getCryptoMarkets(state.vsCurrency, 50);
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function loadHistory() {
    if (!state.selectedCoinId) return;
    state.historyLoading = true;
    state.historyError = null;
    render();
    try {
      state.history = await getCryptoHistory(state.selectedCoinId, state.vsCurrency, state.historyDays);
    } catch (err) {
      state.historyError = err.message;
      state.history = null;
    } finally {
      state.historyLoading = false;
      render();
    }
  }

  loadMarkets();
  loadHistory();

  return () => {
    active = false;
  };
}
