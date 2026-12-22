'use client';

import { useEffect, useState } from 'react';

/** Switches between the light and the dark design and remembers the choice in this browser. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => { setDark(document.documentElement.dataset.theme === 'dark'); }, []);

  function toggle() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('servicehub_theme', theme);
    setDark(!dark);
  }

  return <button className="small" data-testid="theme" aria-pressed={dark} onClick={toggle}>{dark ? 'Light mode' : 'Dark mode'}</button>;
}
