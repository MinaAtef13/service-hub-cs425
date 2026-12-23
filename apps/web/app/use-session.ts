'use client';

import { useEffect, useState } from 'react';
import { AUTH_EVENT, emailFromToken, getToken, roleFromToken } from '../lib/api';

/** Email and role of the logged-in user, updated after a login or logout in any tab. Read after mounting, so static pages stay static. */
export function useSession() {
  const [session, setSession] = useState({ ready: false, email: '', role: '' });

  useEffect(() => {
    let shownToken = getToken();
    const update = () => {
      shownToken = getToken();
      setSession({ ready: true, email: shownToken ? emailFromToken(shownToken) || 'Logged in' : '', role: shownToken ? roleFromToken(shownToken) : '' });
    };
    // The Back button can bring back a page from the browser's memory. If the user changed since then, its private data must go.
    const restored = (event: PageTransitionEvent) => { if (event.persisted && getToken() !== shownToken) window.location.reload(); };
    update();
    window.addEventListener(AUTH_EVENT, update);
    window.addEventListener('storage', update); // other tabs
    window.addEventListener('pageshow', restored);
    return () => {
      window.removeEventListener(AUTH_EVENT, update);
      window.removeEventListener('storage', update);
      window.removeEventListener('pageshow', restored);
    };
  }, []);

  return session;
}
