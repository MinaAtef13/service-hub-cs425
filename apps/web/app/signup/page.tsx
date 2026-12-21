'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, errorText, saveToken } from '../../lib/api';
import Captcha, { CaptchaValue } from '../captcha';

export default function SignupPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [captcha, setCaptcha] = useState<CaptchaValue>();
  const [round, setRound] = useState(0);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const field = (name: keyof typeof form) => ({
    value: form[name], required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const { accessToken } = await apiFetch<{ accessToken: string }>('/auth/signup', { method: 'POST', body: JSON.stringify({ ...form, ...captcha }) });
      saveToken(accessToken);
      setDone(true);
      setMessage('Your account is ready and you are logged in.');
    } catch (e) {
      setMessage(errorText(e));
      setRound((r) => r + 1);
    }
  }

  return (
    <>
      <h1>Create an account</h1>
      <section className="card">
        {!done && (
          <form onSubmit={submit}>
            <input placeholder="Full name" maxLength={80} {...field('name')} />
            <input type="email" placeholder="Email" {...field('email')} />
            <input type="password" placeholder="Password" autoComplete="new-password" {...field('password')} />
            <Captcha round={round} onChange={setCaptcha} />
            <button type="submit">Sign up</button>
          </form>
        )}
        {message && <p role="status">{message}</p>}
        {done ? <Link href="/profile">Open my profile</Link> : <p className="muted">At least 8 characters with a letter and a digit.</p>}
      </section>
    </>
  );
}
