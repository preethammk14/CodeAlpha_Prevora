import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'dark' | 'light' | 'auto';
export type ResolvedTheme = 'dark' | 'light';

function resolveMode(pref: ThemePreference): ResolvedTheme {
  if (pref === 'auto') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return pref;
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem('prevora_theme_mode');
      if (saved === 'dark' || saved === 'light' || saved === 'auto') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return 'dark';
  });

  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveMode(preference));

  useEffect(() => {
    const apply = () => {
      const nextResolved = resolveMode(preference);
      setResolved(nextResolved);
      const root = document.documentElement;
      if (nextResolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    apply();

    try {
      localStorage.setItem('prevora_theme_mode', preference);
    } catch {
      // Ignore
    }

    if (preference === 'auto') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', apply);
      return () => mql.removeEventListener('change', apply);
    }
  }, [preference]);

  const toggleTheme = useCallback(() => {
    setPreference((prev) => {
      const current = resolveMode(prev);
      return current === 'dark' ? 'light' : 'dark';
    });
  }, []);

  return {
    theme: resolved,
    preference,
    setThemePreference: setPreference,
    toggleTheme,
  };
}
