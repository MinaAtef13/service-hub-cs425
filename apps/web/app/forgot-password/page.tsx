'use client';

import { useState } from 'react';
import { apiFetch, errorText } from '../../lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      setMessage((await apiFetch<{ message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })).message);
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>Forgot password</h1>
      <form className="card" onSubmit={submit}>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button type="submit">Send reset link</button>
        {message && <p role="status">{message}</p>}
      </form>
    </>
  );
}
