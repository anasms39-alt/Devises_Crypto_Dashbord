import { checkNotifications } from './api.js';
import { escapeHtml } from './format.js';
import { icons } from './icons.js';
import { mountConverterPage } from './pages/converter.js';
import { mountCryptoPage } from './pages/crypto.js';
import { mountCurrenciesPage } from './pages/currencies.js';
import { mountDashboardPage } from './pages/dashboard.js';
import { mountNotificationsPage } from './pages/notifications.js';
import { mountSettingsPage } from './pages/settings.js';
import {
  DEFAULT_PREFERENCES,
  loadAlerts,
  loadPreferences,
  saveAlerts,
  savePreferences,
} from './storage.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: icons.layoutDashboard },
  { id: 'currencies', label: 'Devises', icon: icons.globe },
  { id: 'crypto', label: 'Cryptomonnaies', icon: icons.bitcoin },
  { id: 'converter', label: 'Convertisseur', icon: icons.arrowLeftRight },
  { id: 'notifications', label: 'Notifications', icon: icons.bell },
  { id: 'settings', label: 'Paramètres', icon: icons.settings },
];

const appState = {
  activePage: 'dashboard',
  preferences: loadPreferences(),
  alerts: loadAlerts(),
  checkResults: null,
  checking: false,
  autoTimer: null,
  currentPageHandle: null,
};

function applyTheme() {
  document.documentElement.setAttribute('data-theme', appState.preferences.theme);
  savePreferences(appState.preferences);
}

function getTriggeredCount() {
  if (!appState.checkResults?.results) return 0;
  const activeIds = new Set(appState.alerts.filter((a) => a.enabled).map((a) => a.id));
  return appState.checkResults.results.filter((r) => r.triggered && activeIds.has(r.id)).length;
}

function renderNavigation() {
  const sidebar = document.getElementById('sidebar');
  const mobileNav = document.getElementById('mobile-nav');
  const isDark = appState.preferences.theme === 'dark';
  const triggeredCount = getTriggeredCount();

  if (sidebar) {
    const navHtml = NAV_ITEMS.map((item) => {
      const isActive = appState.activePage === item.id;
      const badge =
        item.id === 'notifications' && triggeredCount > 0
          ? `<span class="alert-dot" aria-label="${triggeredCount} alerte(s) déclenchée(s)"></span>`
          : '';
      return `
        <div class="nav-item-wrap">
          <button type="button" class="nav-btn ${isActive ? 'active' : ''}"
            data-nav-page="${item.id}" data-testid="nav-${item.id}"
            aria-label="${escapeHtml(item.label)}" ${isActive ? 'aria-current="page"' : ''}>
            ${item.icon(20)}
            ${badge}
          </button>
          <span role="tooltip" class="nav-tooltip">${escapeHtml(item.label)}</span>
        </div>
      `;
    }).join('');

    sidebar.innerHTML = `
      <div class="sidebar-top">
        <a href="#" id="brand-home-btn" class="brand-link" title="Crypto&amp;FX" aria-label="Crypto&amp;FX Accueil">
          <img src="favicon-v2.png?v=2" alt="Crypto&FX" class="brand-logo" />
        </a>
        <nav class="sidebar-nav">${navHtml}</nav>
      </div>
      <div class="nav-item-wrap">
        <button type="button" id="sidebar-theme-toggle" data-testid="sidebar-theme-toggle" class="theme-toggle-btn"
          aria-label="${isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}">
          ${isDark ? icons.sun(20) : icons.moon(20)}
        </button>
        <span role="tooltip" class="nav-tooltip">${isDark ? 'Thème clair' : 'Thème sombre'}</span>
      </div>
    `;

    sidebar.querySelector('#brand-home-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      navigate('dashboard');
    });
    sidebar.querySelector('#sidebar-theme-toggle')?.addEventListener('click', toggleTheme);
    sidebar.querySelectorAll('[data-nav-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav-page')));
    });
  }

  if (mobileNav) {
    const mobItems = NAV_ITEMS.map((item) => {
      const isActive = appState.activePage === item.id;
      const badge =
        item.id === 'notifications' && triggeredCount > 0
          ? `<span class="alert-dot"></span>`
          : '';
      return `
        <button type="button" class="nav-btn ${isActive ? 'active' : ''}"
          data-mob-page="${item.id}" title="${escapeHtml(item.label)}"
          aria-label="${escapeHtml(item.label)}" ${isActive ? 'aria-current="page"' : ''}>
          ${item.icon(20)}
          ${badge}
        </button>
      `;
    }).join('');

    mobileNav.innerHTML = `
      ${mobItems}
      <button type="button" id="mobile-theme-toggle" class="nav-btn"
        title="${isDark ? 'Thème clair' : 'Thème sombre'}"
        aria-label="${isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}">
        ${isDark ? icons.sun(20) : icons.moon(20)}
      </button>
    `;

    mobileNav.querySelector('#mobile-theme-toggle')?.addEventListener('click', toggleTheme);
    mobileNav.querySelectorAll('[data-mob-page]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-mob-page')));
    });
  }
}

function toggleTheme() {
  const next = appState.preferences.theme === 'dark' ? 'light' : 'dark';
  updatePreference('theme', next);
}

function updatePreference(key, value) {
  appState.preferences = { ...appState.preferences, [key]: value };
  applyTheme();
  renderNavigation();
  if (key === 'autoRefreshAlerts') {
    setupAutoAlertCheck();
  }
  if (appState.currentPageHandle && typeof appState.currentPageHandle.rerender === 'function') {
    appState.currentPageHandle.rerender();
  }
}

function resetPreferences() {
  appState.preferences = { ...DEFAULT_PREFERENCES };
  applyTheme();
  renderNavigation();
  setupAutoAlertCheck();
  if (appState.currentPageHandle && typeof appState.currentPageHandle.rerender === 'function') {
    appState.currentPageHandle.rerender();
  }
}

function setAlerts(nextAlerts) {
  appState.alerts = nextAlerts;
  saveAlerts(nextAlerts);
  if (!nextAlerts.some((a) => a.enabled)) {
    appState.checkResults = null;
  }
  renderNavigation();
  setupAutoAlertCheck();
}

async function checkAlerts(targetAlerts = appState.alerts) {
  const activeOnes = targetAlerts.filter((a) => a.enabled);
  if (activeOnes.length === 0) {
    appState.checkResults = null;
    renderNavigation();
    if (appState.currentPageHandle && typeof appState.currentPageHandle.rerender === 'function') {
      appState.currentPageHandle.rerender();
    }
    return;
  }

  appState.checking = true;
  if (appState.activePage === 'notifications' && appState.currentPageHandle?.rerender) {
    appState.currentPageHandle.rerender();
  }

  try {
    appState.checkResults = await checkNotifications(activeOnes);
  } catch {
    // Conserver le dernier état connu en cas d'erreur temporaire
  } finally {
    appState.checking = false;
    renderNavigation();
    if (appState.activePage === 'notifications' && appState.currentPageHandle?.rerender) {
      appState.currentPageHandle.rerender();
    }
  }
}

function setupAutoAlertCheck() {
  if (appState.autoTimer) {
    clearInterval(appState.autoTimer);
    appState.autoTimer = null;
  }
  if (appState.preferences.autoRefreshAlerts && appState.alerts.some((a) => a.enabled)) {
    appState.autoTimer = setInterval(() => {
      checkAlerts(appState.alerts);
    }, 60000);
  }
}

function navigate(pageId) {
  if (appState.currentPageHandle) {
    if (typeof appState.currentPageHandle === 'function') {
      appState.currentPageHandle();
    } else if (typeof appState.currentPageHandle.cleanup === 'function') {
      appState.currentPageHandle.cleanup();
    }
    appState.currentPageHandle = null;
  }

  appState.activePage = pageId;
  renderNavigation();

  const container = document.getElementById('page-container');
  if (!container) return;

  const ctx = {
    get preferences() {
      return appState.preferences;
    },
    navigate,
    updatePreference,
    resetPreferences,
    getAlerts: () => appState.alerts,
    setAlerts,
    getCheckResults: () => appState.checkResults,
    isCheckingAlerts: () => appState.checking,
    checkAlerts,
  };

  switch (pageId) {
    case 'currencies':
      appState.currentPageHandle = mountCurrenciesPage(container, ctx);
      break;
    case 'crypto':
      appState.currentPageHandle = mountCryptoPage(container, ctx);
      break;
    case 'converter':
      appState.currentPageHandle = mountConverterPage(container, ctx);
      break;
    case 'notifications':
      appState.currentPageHandle = mountNotificationsPage(container, ctx);
      break;
    case 'settings':
      appState.currentPageHandle = mountSettingsPage(container, ctx);
      break;
    case 'dashboard':
    default:
      appState.activePage = 'dashboard';
      appState.currentPageHandle = mountDashboardPage(container, ctx);
      break;
  }
}

// Initialisation de l'application
applyTheme();
renderNavigation();
navigate('dashboard');
if (appState.alerts.some((a) => a.enabled)) {
  checkAlerts(appState.alerts);
}
setupAutoAlertCheck();
