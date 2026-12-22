'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, emailFromToken, errorText, getToken } from '../../lib/api';

type Notification = { _id: string; message: string; source: string; link?: string; read: boolean; createdAt: string };

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return setMessage('Log in first.');
    setItems(await apiFetch<Notification[]>(`/notifications?recipientId=${encodeURIComponent(emailFromToken(token))}`));
  }, []);
  useEffect(() => { load().catch((e) => setMessage(errorText(e))); }, [load]);

  async function markRead(id: string) {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      await load();
    } catch (e) { setMessage(errorText(e)); }
  }

  async function markAll() {
    try {
      await Promise.all(items.filter((n) => !n.read).map((n) => apiFetch(`/notifications/${n._id}/read`, { method: 'PATCH' })));
      await load();
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>Notifications</h1>
      {message && <p role="alert">{message}</p>}
      {items.some((n) => !n.read) && <button onClick={() => void markAll()}>Mark all as read</button>}
      <section className="card">
        {items.map((n) => (
          <div className="item" key={n._id} data-testid="notification">
            <span className="tag">{n.source}</span> {n.read ? n.message : <b>{n.message}</b>}{' '}
            {n.link?.startsWith('/') && !n.link.startsWith('//') && <Link href={n.link}>Open</Link>}{' '}
            {!n.read && <button className="small" onClick={() => void markRead(n._id)}>Mark as read</button>}
          </div>
        ))}
        {!items.length && <p className="muted">No notifications.</p>}
      </section>
    </>
  );
}
