import { getFiatHistory, getFiatRates } from '../api.js';
import { renderAreaChart } from '../chart.js';
import { escapeHtml, formatNumber } from '../format.js';
import { icons } from '../icons.js';
import { emptyHtml, errorHtml, loadingHtml, sourceBadgeHtml, warningHtml } from '../ui.js';

const MAJOR_FIAT = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY', 'MAD'];

export function mountCurrenciesPage(container, ctx) {
  let active = true;
  const initialBase = ctx.preferences.baseCurrency || 'MAD';

  const state = {
    base: initialBase,
    fiatData: null,
    loading: true,
    error: null,
    search: '',
    filterGroup: 'all',
    sortBy: 'code-asc',
    selectedQuote: initialBase === 'EUR' ? 'USD' : 'EUR',
    historyDays: 30,
    history: null,
    historyLoading: false,
    historyError: null,
  };

  function getFilteredRates() {
    const list = state.fiatData?.rates || [];
    const q = state.search.trim().toLowerCase();

    const filtered = list.filter((item) => {
      if (state.filterGroup === 'major' && !MAJOR_FIAT.includes(item.code)) return false;
      if (!q) return true;
      return item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (state.sortBy === 'code-asc') return a.code.localeCompare(b.code);
      if (state.sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (state.sortBy === 'rate-desc') return (b.rate || 0) - (a.rate || 0);
      if (state.sortBy === 'rate-asc') return (a.rate || 0) - (b.rate || 0);
      return 0;
    });
  }

  function renderTableBody(filtered) {
    const tableWrap = container.querySelector('#fiat-table-section');
    if (!tableWrap) return;

    if (filtered.length === 0) {
      tableWrap.innerHTML = emptyHtml(
        'Aucune devise trouvée',
        'Aucune devise ne correspond à votre recherche.'
      );
      return;
    }

    const rowsHtml = filtered
      .map((item) => {
        const isSelected = item.code === state.selectedQuote;
        return `
        <tr class="${isSelected ? 'selected-row' : ''}">
          <td style="font-weight: 600;">${escapeHtml(item.code)}</td>
          <td>${escapeHtml(item.name)}</td>
          <td class="muted">${escapeHtml(item.symbol)}</td>
          <td class="text-right tabular" style="font-weight: 600;">${escapeHtml(formatNumber(item.rate, 4))}</td>
          <td class="text-right muted" style="font-size: 12px;">${escapeHtml(item.date || state.fiatData.market_date || '—')}</td>
          <td class="text-right">
            ${
              item.code !== state.base
                ? `<button type="button" class="${isSelected ? 'btn-primary' : 'btn-secondary'}" style="padding: 4px 10px; font-size: 12px;" data-quote-btn="${escapeHtml(item.code)}">${isSelected ? 'Affiché' : 'Voir'}</button>`
                : `<span class="muted" style="font-size: 12px;">Base</span>`
            }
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
                <th>Code</th>
                <th>Devise</th>
                <th>Symbole</th>
                <th class="text-right">Taux (1 ${escapeHtml(state.base)})</th>
                <th class="text-right">Date marché</th>
                <th class="text-right">Graphique</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="table-footer">
          ${sourceBadgeHtml({
            source: state.fiatData.source,
            updatedAt: state.fiatData.fetched_at,
            isStale: state.fiatData.is_stale,
          })}
        </div>
      </div>
    `;

    tableWrap.querySelectorAll('[data-quote-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedQuote = btn.getAttribute('data-quote-btn');
        loadHistory();
        render();
      });
    });
  }

  function getBaseCodes() {
    const codes = new Set((state.fiatData?.rates || []).map((r) => r.code));
    if (state.base) codes.add(state.base);
    if (codes.size === 0) return [...MAJOR_FIAT];

    // Devises principales en premier (dont MAD), puis les autres par ordre alphabétique.
    const majors = MAJOR_FIAT.filter((code) => codes.has(code));
    const others = [...codes]
      .filter((code) => !MAJOR_FIAT.includes(code))
      .sort((a, b) => a.localeCompare(b));
    return [...majors, ...others];
  }

  function render() {
    if (!active) return;
    const rates = state.fiatData?.rates || [];
    const baseCodes = getBaseCodes();

    let bodyHtml = '';
    if (state.loading && !state.fiatData) {
      bodyHtml = loadingHtml('Chargement des taux de change...');
    } else if (state.error && !state.fiatData) {
      bodyHtml = errorHtml(state.error, { retryId: 'fiat-retry' });
    } else if (state.fiatData) {
      const quoteOptions = rates
        .filter((r) => r.code !== state.base)
        .map(
          (r) =>
            `<option value="${escapeHtml(r.code)}" ${r.code === state.selectedQuote ? 'selected' : ''}>${escapeHtml(r.code)} — ${escapeHtml(r.name)}</option>`
        )
        .join('');

      bodyHtml = `
        ${warningHtml(state.fiatData.warning)}

        <div class="card stack-md">
          <div class="row-between">
            <div class="row-center">
              <span style="color: var(--accent); display: inline-flex;">${icons.trendingUp(20)}</span>
              <h2 style="font-size: 16px; font-weight: 600;">Historique ${escapeHtml(state.base)} / ${escapeHtml(state.selectedQuote)}</h2>
            </div>

            <div class="header-actions">
              <select id="fiat-quote-select" class="select" aria-label="Devise cible pour le graphique" style="font-size: 12px; padding: 6px 10px;">
                ${quoteOptions}
              </select>
              <div class="segmented">
                ${[7, 30, 90, 365]
                  .map(
                    (d) =>
                      `<button type="button" class="seg-btn ${state.historyDays === d ? 'active' : ''}" data-fiat-days="${d}">${d}j</button>`
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div id="fiat-chart-box">
            ${
              state.historyLoading
                ? loadingHtml("Chargement de l'historique...")
                : state.historyError
                ? errorHtml(state.historyError, { retryId: 'fiat-hist-retry' })
                : ''
            }
          </div>
        </div>

        <div class="card toolbar">
          <div class="search-wrap">
            <span class="search-icon">${icons.search(16)}</span>
            <input type="text" id="fiat-search" class="input search-input" value="${escapeHtml(state.search)}"
              placeholder="Rechercher une devise (ex : EUR, Dollar, MAD)..." aria-label="Rechercher une devise" />
          </div>

          <div class="filter-group">
            <select id="fiat-filter" class="select" aria-label="Filtrer les devises">
              <option value="all" ${state.filterGroup === 'all' ? 'selected' : ''}>Toutes les devises</option>
              <option value="major" ${state.filterGroup === 'major' ? 'selected' : ''}>Principales devises</option>
            </select>
            <select id="fiat-sort" class="select" aria-label="Trier les devises">
              <option value="code-asc" ${state.sortBy === 'code-asc' ? 'selected' : ''}>Code (A → Z)</option>
              <option value="name-asc" ${state.sortBy === 'name-asc' ? 'selected' : ''}>Nom (A → Z)</option>
              <option value="rate-desc" ${state.sortBy === 'rate-desc' ? 'selected' : ''}>Taux décroissant</option>
              <option value="rate-asc" ${state.sortBy === 'rate-asc' ? 'selected' : ''}>Taux croissant</option>
            </select>
          </div>
        </div>

        <div id="fiat-table-section"></div>
      `;
    } else {
      bodyHtml = errorHtml('Aucune donnée de devises reçue.', { retryId: 'fiat-retry' });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Devises</h1>
          <p class="page-subtitle">Taux de change internationaux et évolution historique</p>
        </div>

        <div class="header-actions">
          <label class="row-center" style="font-size: 12px; font-weight: 600;">
            <span class="muted">Base :</span>
            <select id="fiat-base-select" class="select" aria-label="Devise de base">
              ${baseCodes
                .map((c) => `<option value="${escapeHtml(c)}" ${c === state.base ? 'selected' : ''}>${escapeHtml(c)}</option>`)
                .join('')}
            </select>
          </label>
          <button type="button" id="fiat-refresh-btn" class="btn-primary" ${state.loading ? 'disabled' : ''}>
            <span class="${state.loading ? 'spin' : ''}" style="display: inline-flex;">${icons.refresh(16)}</span>
            Actualiser
          </button>
        </div>
      </div>
      ${bodyHtml}
    `;

    if (state.fiatData) {
      if (!state.historyLoading && !state.historyError) {
        const chartBox = container.querySelector('#fiat-chart-box');
        const pts = (state.history?.points || []).map((p) => ({ label: p.date, rate: p.rate }));
        renderAreaChart(chartBox, pts, {
          valueKey: 'rate',
          labelKey: 'label',
          unitLabel: state.selectedQuote,
          decimals: 4,
          height: 240,
        });
      }

      renderTableBody(getFilteredRates());

      container.querySelector('#fiat-quote-select')?.addEventListener('change', (e) => {
        state.selectedQuote = e.target.value;
        loadHistory();
        render();
      });

      container.querySelectorAll('[data-fiat-days]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.historyDays = Number(btn.getAttribute('data-fiat-days'));
          loadHistory();
        });
      });

      container.querySelector('#fiat-search')?.addEventListener('input', (e) => {
        state.search = e.target.value;
        renderTableBody(getFilteredRates());
      });

      container.querySelector('#fiat-filter')?.addEventListener('change', (e) => {
        state.filterGroup = e.target.value;
        renderTableBody(getFilteredRates());
      });

      container.querySelector('#fiat-sort')?.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        renderTableBody(getFilteredRates());
      });

      container.querySelector('#fiat-hist-retry')?.addEventListener('click', loadHistory);
    }

    container.querySelector('#fiat-base-select')?.addEventListener('change', (e) => {
      state.base = e.target.value;
      if (state.selectedQuote === state.base) {
        state.selectedQuote = state.base === 'EUR' ? 'USD' : 'EUR';
      }
      loadRates();
      loadHistory();
    });

    container.querySelector('#fiat-refresh-btn')?.addEventListener('click', loadRates);
    container.querySelector('#fiat-retry')?.addEventListener('click', loadRates);
  }

  async function loadRates() {
    state.loading = true;
    state.error = null;
    render();
    try {
      state.fiatData = await getFiatRates(state.base);
    } catch (err) {
      state.error = err.message;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function loadHistory() {
    if (!state.selectedQuote || state.selectedQuote === state.base) return;
    state.historyLoading = true;
    state.historyError = null;
    render();
    try {
      state.history = await getFiatHistory(state.base, state.selectedQuote, state.historyDays);
    } catch (err) {
      state.historyError = err.message;
      state.history = null;
    } finally {
      state.historyLoading = false;
      render();
    }
  }

  loadRates();
  loadHistory();

  return () => {
    active = false;
  };
}
