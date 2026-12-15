import { getCryptoHistory, getFiatHistory, getMarketSummary } from '../api.js';
import { renderAreaChart } from '../chart.js';
import {
  escapeHtml,
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../format.js';
import { icons } from '../icons.js';
import {
  conversionBadgeHtml,
  errorHtml,
  loadingHtml,
  sourceBadgeHtml,
  warningHtml,
} from '../ui.js';

export function mountDashboardPage(container, ctx) {
  let active = true;
  const baseCurrency = ctx.preferences.baseCurrency || 'USD';
  const decimals = ctx.preferences.decimals ?? 2;
  // Paire fiat pour le graphique : MAD/USD si base=MAD, sinon base/EUR (ou base/USD si base=EUR)
  const quoteCurrency = baseCurrency === 'MAD' ? 'USD' : (baseCurrency === 'EUR' ? 'USD' : 'EUR');

  const state = {
    summary: null,
    summaryFromCache: false,
    loading: true,
    error: null,
    chartMode: 'crypto', // 'crypto' | 'fiat'
    chartDays: 7,
    chartPoints: [],
    chartLoading: false,
    chartError: null,
  };

  // Cache local (sessionStorage) du dernier résumé réussi : au retour sur le
  // Dashboard, les données s'affichent immédiatement pendant l'actualisation.
  const summaryCacheKey = `cryptofx_summary_${baseCurrency}`;

  function readSummaryCache() {
    try {
      const raw = sessionStorage.getItem(summaryCacheKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeSummaryCache(data) {
    try {
      sessionStorage.setItem(summaryCacheKey, JSON.stringify(data));
    } catch {
      // Ignorer une éventuelle erreur de quota de stockage
    }
  }

  state.summary = readSummaryCache();
  state.summaryFromCache = Boolean(state.summary);

  function render() {
    if (!active) return;

    const fiat = state.summary?.fiat;
    const crypto = state.summary?.crypto;
    const stats = crypto?.stats;

    let bodyHtml = '';
    if (state.loading && !state.summary) {
      bodyHtml = loadingHtml();
    } else if (state.error && !state.summary) {
      bodyHtml = errorHtml(state.error, { retryId: 'dash-retry' });
    } else if (state.summary) {
      const warnMsg =
        (state.loading && state.summaryFromCache
          ? 'Données en cache local affichées, actualisation en cours…'
          : '') ||
        state.summary.fiat_error?.message ||
        state.summary.crypto_error?.message ||
        fiat?.warning ||
        crypto?.warning ||
        state.error ||
        '';

      const fiatRows = fiat
        ? fiat.featured
            .map(
              (item) => `
          <div class="list-row">
            <div>
              <p style="font-size: 14px; font-weight: 600;">${escapeHtml(item.code)}</p>
              <p class="muted" style="font-size: 12px;">${escapeHtml(item.name)}</p>
            </div>
            <div class="text-right">
              <p class="tabular" style="font-size: 14px; font-weight: 600;">${escapeHtml(formatNumber(item.rate, 4))} ${escapeHtml(item.code)}</p>
              <p class="muted" style="font-size: 12px;">${escapeHtml(item.date || fiat.market_date || '—')}</p>
            </div>
          </div>`
            )
            .join('')
        : `<p class="muted" style="font-size: 14px;">Données des devises indisponibles.</p>`;

      const cryptoRows = crypto
        ? crypto.featured
            .map((coin) => {
              const chg = coin.price_change_percentage_24h;
              const isPos = chg !== null && chg >= 0;
              return `
          <div class="list-row">
            <div class="asset-cell">
              ${coin.image ? `<img src="${escapeHtml(coin.image)}" alt="${escapeHtml(coin.name)}" class="coin-img" />` : ''}
              <div style="min-width: 0;">
                <p style="font-size: 14px; font-weight: 600;">${escapeHtml(coin.name)}</p>
                <p class="muted" style="font-size: 12px;">${escapeHtml(coin.symbol)} &bull; #${escapeHtml(coin.market_cap_rank || '—')}</p>
              </div>
            </div>
            <div class="text-right" style="flex-shrink: 0;">
              <p class="tabular" style="font-size: 14px; font-weight: 600;">${escapeHtml(formatCurrency(coin.current_price, crypto.vs_currency, decimals))}</p>
              <p class="tabular ${isPos ? 'positive' : 'negative'}" style="font-size: 12px; font-weight: 600;">${escapeHtml(formatPercent(chg))}</p>
            </div>
          </div>`;
            })
            .join('')
        : `<p class="muted" style="font-size: 14px;">Données des cryptomonnaies indisponibles.</p>`;

      bodyHtml = `
        ${warningHtml(warnMsg)}

        <div class="grid-4">
          <div class="card">
            <div class="kpi-label">
              <span>Capitalisation Top 25 Crypto</span>
              <span style="color: var(--accent);">${icons.bitcoin(16)}</span>
            </div>
            <p class="kpi-value">${stats ? escapeHtml(formatCompactCurrency(stats.total_market_cap, crypto.vs_currency)) : '—'}</p>
            <p class="kpi-sub">Volume 24h : ${stats ? escapeHtml(formatCompactCurrency(stats.total_volume_24h, crypto.vs_currency)) : '—'}</p>
          </div>

          <div class="card">
            <div class="kpi-label">
              <span>Meilleure hausse 24h</span>
              <span class="positive">${icons.arrowUpRight(16)}</span>
            </div>
            <p class="kpi-value">${stats?.top_gainer ? escapeHtml(`${stats.top_gainer.name} (${stats.top_gainer.symbol})`) : '—'}</p>
            <p class="kpi-sub positive" style="font-weight: 600;">${stats?.top_gainer ? escapeHtml(formatPercent(stats.top_gainer.price_change_percentage_24h)) : '—'}</p>
          </div>

          <div class="card">
            <div class="kpi-label">
              <span>Plus forte baisse 24h</span>
              <span class="negative">${icons.arrowDownRight(16)}</span>
            </div>
            <p class="kpi-value">${stats?.top_loser ? escapeHtml(`${stats.top_loser.name} (${stats.top_loser.symbol})`) : '—'}</p>
            <p class="kpi-sub negative" style="font-weight: 600;">${stats?.top_loser ? escapeHtml(formatPercent(stats.top_loser.price_change_percentage_24h)) : '—'}</p>
          </div>

          <div class="card">
            <div class="kpi-label">
              <span>Actifs suivis</span>
              <span style="color: var(--accent);">${icons.globe(16)}</span>
            </div>
            <p class="kpi-value">${escapeHtml((fiat?.total_currencies || 0) + (stats?.tracked_count || 0))}</p>
            <p class="kpi-sub">${escapeHtml(fiat?.total_currencies || 0)} devises &bull; ${escapeHtml(stats?.tracked_count || 0)} cryptos</p>
          </div>
        </div>

        <div class="card stack-md">
          <div class="row-between">
            <div class="row-center">
              <span style="color: var(--accent); display: inline-flex;">${icons.trendingUp(20)}</span>
              <h2 style="font-size: 16px; font-weight: 600;">
                ${
                  state.chartMode === 'crypto'
                    ? `Évolution Bitcoin (${escapeHtml(crypto?.vs_currency || baseCurrency)})`
                    : `Évolution ${escapeHtml(baseCurrency)} / ${escapeHtml(quoteCurrency)}`
                }
              </h2>
            </div>

            <div class="header-actions">
              <div class="segmented">
                <button type="button" class="seg-btn ${state.chartMode === 'crypto' ? 'active' : ''}" data-chart-mode="crypto">Bitcoin</button>
                <button type="button" class="seg-btn ${state.chartMode === 'fiat' ? 'active' : ''}" data-chart-mode="fiat">${escapeHtml(baseCurrency)}/${escapeHtml(quoteCurrency)}</button>
              </div>
              <div class="segmented">
                ${[7, 30, 90]
                  .map(
                    (d) =>
                      `<button type="button" class="seg-btn ${state.chartDays === d ? 'active' : ''}" data-chart-days="${d}">${d}j</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div id="dash-chart-box">
            ${
              state.chartLoading
                ? loadingHtml('Chargement du graphique...')
                : state.chartError
                ? errorHtml(state.chartError, { retryId: 'dash-chart-retry' })
                : ''
            }
          </div>
        </div>

        <div class="grid-2">
          <div class="card stack-md">
            <div class="row-between">
              <h2 style="font-size: 16px; font-weight: 600;">Principales devises (1 ${escapeHtml(baseCurrency)})</h2>
              <button type="button" class="btn-link" data-nav="currencies">Voir tout</button>
            </div>
            <div class="list-divider">${fiatRows}</div>
            ${fiat ? sourceBadgeHtml({ source: fiat.source, updatedAt: fiat.fetched_at, isStale: fiat.is_stale }) : ''}
          </div>

          <div class="card stack-md">
            <div class="row-between">
              <h2 style="font-size: 16px; font-weight: 600;">Principales cryptomonnaies</h2>
              <button type="button" class="btn-link" data-nav="crypto">Voir tout</button>
            </div>
            <div class="list-divider">${cryptoRows}</div>
            ${
              crypto
                ? `<div class="source-footer">
                     ${sourceBadgeHtml({ source: crypto.source, updatedAt: crypto.fetched_at, isStale: crypto.is_stale })}
                     ${conversionBadgeHtml({
                       convertedFrom: crypto.converted_from,
                       rate: crypto.conversion_rate,
                       source: crypto.conversion_source,
                     })}
                   </div>`
                : ''
            }
          </div>
        </div>
      `;
    } else {
      bodyHtml = errorHtml('Aucune donnée reçue depuis le serveur.', { retryId: 'dash-retry' });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-subtitle">Vue d'ensemble des devises et cryptomonnaies (base ${escapeHtml(baseCurrency)})</p>
        </div>
        <button type="button" id="dash-refresh-btn" class="btn-primary" ${state.loading ? 'disabled' : ''}>
          <span class="${state.loading ? 'spin' : ''}" style="display: inline-flex;">${icons.refresh(16)}</span>
          Actualiser
        </button>
      </div>
      ${bodyHtml}
    `;

    // Dessiner le graphique SVG si prêt
    if (state.summary && !state.chartLoading && !state.chartError) {
      const chartBox = container.querySelector('#dash-chart-box');
      renderAreaChart(chartBox, state.chartPoints, {
        valueKey: 'value',
        labelKey: 'label',
        unitLabel: state.chartMode === 'crypto' ? (crypto?.vs_currency || baseCurrency) : quoteCurrency,
        decimals: state.chartMode === 'crypto' ? decimals : 4,
        height: 260,
      });
    }

    // Écouteurs d'événements
    container.querySelector('#dash-refresh-btn')?.addEventListener('click', () => {
      loadSummary();
      loadChart();
    });
    container.querySelector('#dash-retry')?.addEventListener('click', loadSummary);
    container.querySelector('#dash-chart-retry')?.addEventListener('click', loadChart);

    container.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.chartMode = btn.getAttribute('data-chart-mode');
        loadChart();
      });
    });

    container.querySelectorAll('[data-chart-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.chartDays = Number(btn.getAttribute('data-chart-days'));
        loadChart();
      });
    });

    container.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.navigate(btn.getAttribute('data-nav'));
      });
    });
  }

  async function loadSummary() {
    state.loading = true;
    state.error = null;
    render();
    try {
      const data = await getMarketSummary(baseCurrency);
      state.summary = data;
      state.summaryFromCache = false;
      state.error = null;
      writeSummaryCache(data);
    } catch (err) {
      state.error = err?.message || 'Impossible de charger le tableau de bord.';
    } finally {
      state.loading = false;
      render();
    }
  }

  async function loadChart() {
    state.chartLoading = true;
    state.chartError = null;
    render();
    try {
      if (state.chartMode === 'crypto') {
        const res = await getCryptoHistory('bitcoin', baseCurrency.toLowerCase(), state.chartDays);
        state.chartPoints = (res.points || []).map((p) => ({ label: p.label, value: p.price }));
      } else {
        const res = await getFiatHistory(baseCurrency, quoteCurrency, Math.max(7, state.chartDays));
        state.chartPoints = (res.points || []).map((p) => ({ label: p.date, value: p.rate }));
      }
    } catch (err) {
      state.chartError = err.message;
      state.chartPoints = [];
    } finally {
      state.chartLoading = false;
      render();
    }
  }

  loadSummary();
  loadChart();

  return () => {
    active = false;
  };
}
