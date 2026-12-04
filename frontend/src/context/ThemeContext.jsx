import { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from '../utils/storage';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [preferences, setPreferences] = useState(() => loadPreferences());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    savePreferences(preferences);
  }, [preferences]);

  const toggleTheme = () => {
    setPreferences((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const updatePreference = (key, value) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const resetPreferences = () => {
    setPreferences(DEFAULT_PREFERENCES);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme: preferences.theme,
        preferences,
        toggleTheme,
        updatePreference,
        resetPreferences,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
