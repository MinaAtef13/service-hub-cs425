'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GATEWAY_URL, clearToken, getToken, saveToken } from '../../lib/api';
import Captcha, { CaptchaValue } from '../captcha';
import { applyTheme } from '../theme-toggle';

export default function LoginPage() {
  const [email, setEmail] = useState('member@servicehub.dev');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [needsCaptcha, setNeedsCaptcha] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValue>();
  const [round, setRound] = useState(0);

  useEffect(() => {
    setLoggedIn(Boolean(getToken()));
    if (new URLSearchParams(window.location.search).has('expired')) setMessage('Your session expired. Log in again.');
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`${GATEWAY_URL}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, ...(needsCaptcha ? captcha : {}) }),
    });
    if (response.status === 428) setNeedsCaptcha(true);
    if (!response.ok) {
      setRound((r) => r + 1);
      const error = (await response.json().catch(() => ({}))) as { message?: string | string[] };
      const wrongLogin = response.status === 401 || Array.isArray(error.message);
      return setMessage(wrongLogin ? 'Login failed. Check the email and password.' : (error.message as string) || 'Login failed. Try again later.');
    }
    const { accessToken } = await response.json();
    saveToken(accessToken);
    setLoggedIn(true);
    setNeedsCaptcha(false);
    setMessage('Logged in. Your token is saved for every page.');
    // The design that the user chose in the profile. Demo logins have no profile.
    const profile = await fetch(`${GATEWAY_URL}/auth/profile`, { headers: { Authorization: `Bearer ${accessToken}` } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (profile?.theme) applyTheme(profile.theme);
  }

  return (
    <>
      <h1>Login</h1>
      <section className="card">
        {loggedIn && (
          <p>
            You are logged in. <Link href="/profile">My profile</Link>{' '}
            <button onClick={() => { clearToken(); setLoggedIn(false); setMessage('Logged out.'); }}>Log out</button>
          </p>
        )}
        <form onSubmit={submit}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
          {needsCaptcha && <Captcha round={round} onChange={setCaptcha} />}
          <button type="submit">Log in</button>
        </form>
        {message && <p role="status">{message}</p>}
        <p><Link href="/signup">Create an account</Link> · <Link href="/forgot-password">Forgot password?</Link></p>
        <p className="muted">Demo password: <code>password</code></p>
      </section>
    </>
  );
}
