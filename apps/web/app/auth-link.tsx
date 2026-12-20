'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AUTH_EVENT, getToken } from '../lib/api';

/** Email inside the saved JWT (display only: the services verify the signature themselves). */
function emailFromToken(token: string): string {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(part)) as { email?: string }).email || '';
  } catch {
    return '';
  }
}

/** The header's login link. It reads the token after mounting, so the static pages stay static. */
export default function AuthLink() {
  const [email, setEmail] = useState('');

  useEffect(() => {
    const update = () => setEmail(getToken() ? emailFromToken(getToken()) || 'Logged in' : '');
    update();
    window.addEventListener(AUTH_EVENT, update);
    window.addEventListener('storage', update); // other tabs
    return () => {
      window.removeEventListener(AUTH_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return (
    <Link href="/login" className={email ? 'login signed-in' : 'login'} title={email ? 'Log out or switch user' : undefined}>
      {email || 'Login'}
    </Link>
  );
}
