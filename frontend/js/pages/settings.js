import { escapeHtml } from '../format.js';
import { icons } from '../icons.js';

export function mountSettingsPage(container, ctx) {
  let active = true;

  function render() {
    if (!active) return;
    const prefs = ctx.preferences;
    const isDark = prefs.theme === 'dark';

    container.innerHTML = `
      <div class="max-w-md-box stack-lg">
        <div>
          <h1 class="page-title">Paramètres</h1>
          <p class="page-subtitle">Personnalisez l'apparence et les préférences d'affichage (sauvegardées localement)</p>
        </div>

        <div class="card stack-md">
          <h2 style="font-size: 16px; font-weight: 600;">Apparence</h2>
          <div class="row-between">
            <div>
              <p style="font-size: 14px; font-weight: 500;">Thème de l'interface</p>
              <p class="muted" style="font-size: 12px; margin-top: 2px;">
                Thème actif : ${isDark ? 'Sombre (Bleu marine & Turquoise)' : 'Clair'}
              </p>
            </div>
            <div class="row-center">
              <button type="button" id="settings-theme-light" data-testid="settings-theme-light"
                class="${!isDark ? 'btn-primary' : 'btn-secondary'}" style="font-size: 12px; padding: 8px 14px;">
                ${icons.sun(16)}
                Clair
              </button>
              <button type="button" id="settings-theme-dark" data-testid="settings-theme-dark"
                class="${isDark ? 'btn-primary' : 'btn-secondary'}" style="font-size: 12px; padding: 8px 14px;">
                ${icons.moon(16)}
                Sombre
              </button>
            </div>
          </div>
        </div>

        <div class="card stack-md">
          <h2 style="font-size: 16px; font-weight: 600;">Préférences d'affichage</h2>

          <div class="row-between">
            <div>
              <label for="pref-base-currency" style="font-size: 14px; font-weight: 500;">Devise de référence par défaut</label>
              <p class="muted" style="font-size: 12px;">Utilisée par défaut sur le Dashboard, les Devises et les Cryptomonnaies</p>
            </div>
            <select id="pref-base-currency" class="select" style="font-weight: 500;">
              ${[
                ['USD', 'USD — Dollar américain'],
                ['EUR', 'EUR — Euro'],
                ['GBP', 'GBP — Livre sterling'],
                ['CHF', 'CHF — Franc suisse'],
                ['JPY', 'JPY — Yen japonais'],
                ['MAD', 'MAD — Dirham marocain'],
              ]
                .map(
                  ([code, label]) =>
                    `<option value="${code}" ${prefs.baseCurrency === code ? 'selected' : ''}>${escapeHtml(label)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="row-between divider-top">
            <div>
              <label for="pref-decimals" style="font-size: 14px; font-weight: 500;">Décimales affichées</label>
              <p class="muted" style="font-size: 12px;">Nombre de décimales minimal pour les montants et cours</p>
            </div>
            <select id="pref-decimals" class="select" style="font-weight: 500;">
              <option value="2" ${Number(prefs.decimals) === 2 ? 'selected' : ''}>2 décimales</option>
              <option value="4" ${Number(prefs.decimals) === 4 ? 'selected' : ''}>4 décimales</option>
              <option value="6" ${Number(prefs.decimals) === 6 ? 'selected' : ''}>6 décimales</option>
            </select>
          </div>

          <div class="row-between divider-top">
            <div>
              <label for="pref-auto-alerts" style="font-size: 14px; font-weight: 500;">Vérification périodique des alertes locales</label>
              <p class="muted" style="font-size: 12px;">Actualise l'état des alertes toutes les 60 secondes tant que l'application est ouverte</p>
            </div>
            <input id="pref-auto-alerts" type="checkbox" class="checkbox-accent"
              ${prefs.autoRefreshAlerts ? 'checked' : ''} />
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end;">
          <button type="button" id="reset-prefs-btn" class="btn-secondary" style="font-size: 12px;">
            ${icons.rotateCcw(14)}
            Réinitialiser les préférences
          </button>
        </div>
      </div>
    `;

    container.querySelector('#settings-theme-light')?.addEventListener('click', () => {
      ctx.updatePreference('theme', 'light');
      render();
    });
    container.querySelector('#settings-theme-dark')?.addEventListener('click', () => {
      ctx.updatePreference('theme', 'dark');
      render();
    });
    container.querySelector('#pref-base-currency')?.addEventListener('change', (e) => {
      ctx.updatePreference('baseCurrency', e.target.value);
    });
    container.querySelector('#pref-decimals')?.addEventListener('change', (e) => {
      ctx.updatePreference('decimals', Number(e.target.value));
    });
    container.querySelector('#pref-auto-alerts')?.addEventListener('change', (e) => {
      ctx.updatePreference('autoRefreshAlerts', e.target.checked);
    });
    container.querySelector('#reset-prefs-btn')?.addEventListener('click', () => {
      ctx.resetPreferences();
      render();
    });
  }

  render();

  return {
    rerender: () => {
      if (active) render();
    },
    cleanup: () => {
      active = false;
    },
  };
}
