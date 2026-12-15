import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';

export interface FirmEnvironment {
  firmName: string;
  tagline: string;
  industry: string;
  contactEmail: string;
  address: string;
  taxId: string;
  currency: string;
  theme: Theme;
  fiscalYearStart: string;
  enabledModules: {
    sales: boolean;
    inventory: boolean;
    purchasing: boolean;
    people: boolean;
    accounting: boolean;
  };
}

const DEFAULT_ENVIRONMENT: FirmEnvironment = {
  firmName: 'UnifiedBiz',
  tagline: 'Unified Business Operations',
  industry: 'General',
  contactEmail: 'admin@unifiedbiz.local',
  address: '',
  taxId: '',
  currency: 'PKR',
  theme: 'light',
  fiscalYearStart: '07',
  enabledModules: {
    sales: true,
    inventory: true,
    purchasing: true,
    people: true,
    accounting: true,
  },
};

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  currency: string;
  setCurrency: (c: string) => void;
  environment: FirmEnvironment;
  applyEnvironment: (env: FirmEnvironment) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [environment, setEnvironment] = useState<FirmEnvironment>(() => {
    try {
      const raw = localStorage.getItem('unifiedbiz_env');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FirmEnvironment>;
        return {
          ...DEFAULT_ENVIRONMENT,
          ...parsed,
          enabledModules: {
            ...DEFAULT_ENVIRONMENT.enabledModules,
            ...(parsed.enabledModules || {}),
          },
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_ENVIRONMENT;
  });

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return (localStorage.getItem('unifiedbiz_theme') as Theme) || environment.theme || 'light';
    } catch {
      return 'light';
    }
  });

  const [currency, setCurrencyState] = useState<string>(() => {
    try {
      return localStorage.getItem('unifiedbiz_currency') || environment.currency || 'PKR';
    } catch {
      return 'PKR';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('unifiedbiz_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const setCurrency = (c: string) => {
    setCurrencyState(c);
    try {
      localStorage.setItem('unifiedbiz_currency', c);
    } catch {
      // ignore
    }
  };

  const applyEnvironment = (env: FirmEnvironment) => {
    setEnvironment(env);
    if (env.theme) setTheme(env.theme);
    if (env.currency) setCurrency(env.currency);
    try {
      localStorage.setItem('unifiedbiz_env', JSON.stringify(env));
    } catch {
      // ignore
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, currency, setCurrency, environment, applyEnvironment }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
