'use client';

import { useEffect, useState } from 'react';

const THEME_EVENT = 'servicehub-theme';

/** Shows a design now and remembers it in this browser. */
export function applyTheme(theme: string) {
  document.documentElement.dataset.theme = theme;
  window.localStorage.setItem('servicehub_theme', theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Switches between the light and the dark design. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const update = () => setDark(document.documentElement.dataset.theme === 'dark');
    update();
    window.addEventListener(THEME_EVENT, update);
    return () => window.removeEventListener(THEME_EVENT, update);
  }, []);

  return <button className="small" data-testid="theme" aria-pressed={dark} onClick={() => applyTheme(dark ? 'light' : 'dark')}>{dark ? 'Light mode' : 'Dark mode'}</button>;
}
