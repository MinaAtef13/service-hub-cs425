'use client';

import Link from 'next/link';
import { useSession } from './use-session';

/** The header's login link. */
export default function AuthLink() {
  const { email } = useSession();
  return (
    <Link href="/login" className={email ? 'login signed-in' : 'login'} title={email ? 'Log out or switch user' : undefined}>
      {email || 'Login'}
    </Link>
  );
}
