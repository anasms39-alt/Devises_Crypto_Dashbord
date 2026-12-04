import { Moon, RotateCcw, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function SettingsPage() {
  const { theme, preferences, toggleTheme, updatePreference, resetPreferences } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Paramètres</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          Personnalisez l&apos;apparence et les préférences d&apos;affichage (sauvegardées localement)
        </p>
      </div>

      {/* Thème */}
      <div className="theme-surface rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold">Apparence</h2>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Thème de l&apos;interface</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Thème actif : {isDark ? 'Sombre (Bleu marine & Turquoise)' : 'Clair'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => !isDark || toggleTheme()}
              data-testid="settings-theme-light"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={
                !isDark
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { backgroundColor: 'var(--bg-surface-2)', color: 'var(--text-secondary)' }
              }
            >
              <Sun className="w-4 h-4" />
              Clair
            </button>
            <button
              type="button"
              onClick={() => isDark || toggleTheme()}
              data-testid="settings-theme-dark"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={
                isDark
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : { backgroundColor: 'var(--bg-surface-2)', color: 'var(--text-secondary)' }
              }
            >
              <Moon className="w-4 h-4" />
              Sombre
            </button>
          </div>
        </div>
      </div>

      {/* Préférences d'affichage */}
      <div className="theme-surface rounded-2xl p-6 space-y-5">
        <h2 className="text-base font-semibold">Préférences d&apos;affichage</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <label htmlFor="pref-base-currency" className="text-sm font-medium">
              Devise de référence par défaut
            </label>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Utilisée par défaut sur le Dashboard, les Devises et les Cryptomonnaies
            </p>
          </div>
          <select
            id="pref-base-currency"
            value={preferences.baseCurrency}
            onChange={(e) => updatePreference('baseCurrency', e.target.value)}
            className="theme-input rounded-xl px-3 py-2 text-sm font-medium"
          >
            <option value="USD">USD — Dollar américain</option>
            <option value="EUR">EUR — Euro</option>
            <option value="GBP">GBP — Livre sterling</option>
            <option value="CHF">CHF — Franc suisse</option>
            <option value="JPY">JPY — Yen japonais</option>
          </select>
        </div>

        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-4 border-t"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <label htmlFor="pref-decimals" className="text-sm font-medium">
              Décimales affichées
            </label>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Nombre de décimales minimal pour les montants et cours
            </p>
          </div>
          <select
            id="pref-decimals"
            value={preferences.decimals}
            onChange={(e) => updatePreference('decimals', Number(e.target.value))}
            className="theme-input rounded-xl px-3 py-2 text-sm font-medium"
          >
            <option value={2}>2 décimales</option>
            <option value={4}>4 décimales</option>
            <option value={6}>6 décimales</option>
          </select>
        </div>

        <div
          className="flex items-center justify-between gap-4 pt-4 border-t"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <label htmlFor="pref-auto-alerts" className="text-sm font-medium">
              Vérification périodique des alertes locales
            </label>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Actualise l&apos;état des alertes toutes les 60 secondes tant que l&apos;application est ouverte
            </p>
          </div>
          <input
            id="pref-auto-alerts"
            type="checkbox"
            checked={Boolean(preferences.autoRefreshAlerts)}
            onChange={(e) => updatePreference('autoRefreshAlerts', e.target.checked)}
            className="w-5 h-5 accent-[#35B9B0] cursor-pointer"
          />
        </div>
      </div>

      {/* Réinitialisation */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={resetPreferences}
          className="px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface-2)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Réinitialiser les préférences
        </button>
      </div>
    </div>
  );
}
