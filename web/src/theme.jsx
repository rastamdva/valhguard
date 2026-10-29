import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useT } from './i18n.jsx';

const STORAGE_KEY = 'valhguard.theme';

export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

export function ThemeToggle({ className = '' }) {
  const t = useT();
  const [theme, setTheme] = useState(getTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  const light = theme === 'light';
  const label = light ? t('Тёмная тема') : t('Светлая тема');
  return (
    <button
      type="button"
      onClick={() => setTheme(light ? 'dark' : 'light')}
      title={label}
      aria-label={label}
      className={`grid size-8 place-items-center rounded-xl border border-line bg-soft text-ink-300 transition hover:bg-soft-strong hover:text-ink-100 ${className}`}
    >
      {light ? <Moon className="size-4" /> : <Sun className="size-4" />}
    </button>
  );
}
