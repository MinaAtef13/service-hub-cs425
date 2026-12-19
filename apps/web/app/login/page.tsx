'use client';
import { useEffect, useState } from 'react';
import { GATEWAY_URL, clearToken, getToken, saveToken } from '../../lib/api';

export default function LoginPage() {
  const [email, setEmail] = useState('member@servicehub.dev');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => setLoggedIn(Boolean(getToken())), []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`${GATEWAY_URL}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) return setMessage('Login failed. Check the email and password.');
    const { accessToken } = await response.json();
    saveToken(accessToken);
    setLoggedIn(true);
    setMessage('Logged in. Your token is saved for every page.');
  }

  return (
    <>
      <h1>Login</h1>
      <section className="card">
        {loggedIn && (
          <p>
            You are logged in.{' '}
            <button onClick={() => { clearToken(); setLoggedIn(false); setMessage('Logged out.'); }}>Log out</button>
          </p>
        )}
        <form onSubmit={submit}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
          <button type="submit">Log in</button>
        </form>
        <p className="muted">Demo password: <code>password</code></p>
        {message && <p>{message}</p>}
      </section>
    </>
  );
}
