'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, errorText } from '../../lib/api';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const token = new URLSearchParams(window.location.search).get('token') || '';
    try {
      setMessage((await apiFetch<{ message: string }>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })).message);
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>Choose a new password</h1>
      <form className="card" onSubmit={submit}>
        <input type="password" placeholder="New password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit">Save password</button>
        {message && <p role="status">{message}</p>}
        <Link href="/login">Back to login</Link>
      </form>
    </>
  );
}
