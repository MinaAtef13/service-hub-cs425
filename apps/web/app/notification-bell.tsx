'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AUTH_EVENT, GATEWAY_URL, getToken } from '../lib/api';

const POLL_MS = 5000;
/** Fired by the notifications page, so the number changes at once. */
export const NOTIFICATIONS_EVENT = 'servicehub-notifications';

/** Unread notifications of the logged-in user, checked every 5 s. */
export default function NotificationBell() {
  const [unread, setUnread] = useState<number | null>(null);

  useEffect(() => {
    const check = async () => {
      const token = getToken();
      if (!token) return setUnread(null);
      // Plain fetch, not apiFetch: a background check must not redirect the page to /login.
      const response = await fetch(`${GATEWAY_URL}/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (response?.ok) setUnread(((await response.json()) as { unread: number }).unread);
    };
    void check();
    const timer = setInterval(() => void check(), POLL_MS);
    window.addEventListener(AUTH_EVENT, check);
    window.addEventListener(NOTIFICATIONS_EVENT, check);
    return () => {
      clearInterval(timer);
      window.removeEventListener(AUTH_EVENT, check);
      window.removeEventListener(NOTIFICATIONS_EVENT, check);
    };
  }, []);

  if (unread === null) return null;
  return <Link href="/notifications" data-testid="bell" aria-label={`${unread} unread notifications`}>Alerts ({unread})</Link>;
}
