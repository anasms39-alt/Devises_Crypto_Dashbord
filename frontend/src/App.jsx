import { useCallback, useEffect, useMemo, useState } from 'react';
import { checkNotifications } from './api/client';
import Sidebar from './components/Sidebar';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import ConverterPage from './pages/ConverterPage';
import CryptoPage from './pages/CryptoPage';
import CurrenciesPage from './pages/CurrenciesPage';
import DashboardPage from './pages/DashboardPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import { loadAlerts, saveAlerts } from './utils/storage';

function AppShell() {
  const { preferences } = useTheme();
  const [activePage, setActivePage] = useState('dashboard');
  const [alerts, setAlertsState] = useState(() => loadAlerts());
  const [checkResults, setCheckResults] = useState(null);
  const [checking, setChecking] = useState(false);

  const setAlerts = (nextAlerts) => {
    setAlertsState(nextAlerts);
    saveAlerts(nextAlerts);
    if (!nextAlerts.some((a) => a.enabled)) {
      setCheckResults(null);
    }
  };

  const handleCheckAlerts = useCallback(async (targetAlerts = alerts) => {
    const activeOnes = targetAlerts.filter((a) => a.enabled);
    if (activeOnes.length === 0) {
      setCheckResults(null);
      return;
    }
    setChecking(true);
    try {
      const res = await checkNotifications(activeOnes);
      setCheckResults(res);
    } catch {
      // Conserver le dernier état connu si la vérification périodique échoue
    } finally {
      setChecking(false);
    }
  }, [alerts]);

  useEffect(() => {
    if (alerts.some((a) => a.enabled)) {
      handleCheckAlerts(alerts);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!preferences.autoRefreshAlerts || !alerts.some((a) => a.enabled)) {
      return undefined;
    }
    const timer = setInterval(() => {
      handleCheckAlerts(alerts);
    }, 60000);
    return () => clearInterval(timer);
  }, [preferences.autoRefreshAlerts, alerts, handleCheckAlerts]);

  const triggeredCount = useMemo(() => {
    if (!checkResults?.results) return 0;
    const activeIds = new Set(alerts.filter((a) => a.enabled).map((a) => a.id));
    return checkResults.results.filter((r) => r.triggered && activeIds.has(r.id)).length;
  }, [checkResults, alerts]);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'currencies':
        return <CurrenciesPage />;
      case 'crypto':
        return <CryptoPage />;
      case 'converter':
        return <ConverterPage />;
      case 'notifications':
        return (
          <NotificationsPage
            alerts={alerts}
            setAlerts={setAlerts}
            checkResults={checkResults}
            onCheckNow={handleCheckAlerts}
            checking={checking}
          />
        );
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        triggeredCount={triggeredCount}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto">{renderPage()}</div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}
