import {
  ArrowLeftRight,
  Bell,
  Bitcoin,
  Globe,
  LayoutDashboard,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'currencies', label: 'Devises', icon: Globe },
  { id: 'crypto', label: 'Cryptomonnaies', icon: Bitcoin },
  { id: 'converter', label: 'Convertisseur', icon: ArrowLeftRight },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

export default function Sidebar({ activePage, onSelectPage, triggeredCount = 0 }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <>
      {/* Sidebar verticale compacte (icônes uniquement) pour tablette & ordinateur */}
      <aside
        aria-label="Navigation principale"
        className="hidden md:flex md:sticky md:top-0 md:h-screen flex-col items-center justify-between w-16 shrink-0 py-4 border-r z-30 select-none"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex flex-col items-center gap-6 w-full">
          {/* Logo compact */}
          <button
            type="button"
            onClick={() => onSelectPage('dashboard')}
            title="Crypto&FX"
            aria-label="Crypto&FX Accueil"
            className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm tracking-tight cursor-pointer transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            C&amp;F
          </button>

          {/* Liens de navigation */}
          <nav className="flex flex-col items-center gap-2.5 w-full px-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <div key={item.id} className="relative group w-full flex justify-center">
                  <button
                    type="button"
                    onClick={() => onSelectPage(item.id)}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    data-testid={`nav-${item.id}`}
                    className="relative w-11 h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                            boxShadow: '0 4px 12px rgba(53, 185, 176, 0.35)',
                          }
                        : {
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.3 : 1.9} />
                    {item.id === 'notifications' && triggeredCount > 0 && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--coral)' }}
                        aria-label={`${triggeredCount} alerte(s) déclenchée(s)`}
                      />
                    )}
                  </button>

                  {/* Tooltip au survol */}
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shadow-lg z-50"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bouton de changement de thème en bas de la sidebar */}
        <div className="relative group flex justify-center w-full px-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}
            data-testid="sidebar-theme-toggle"
            className="w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-surface-2)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            {isDark ? 'Thème clair' : 'Thème sombre'}
          </span>
        </div>
      </aside>

      {/* Navigation mobile compacte en bas d'écran */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-1.5 flex items-center justify-around"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-color)',
        }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPage(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className="relative p-2.5 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              style={
                isActive
                  ? {
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Icon className="w-5 h-5" />
              {item.id === 'notifications' && triggeredCount > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--coral)' }}
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Thème clair' : 'Thème sombre'}
          aria-label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}
          className="p-2.5 rounded-xl flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </nav>
    </>
  );
}
