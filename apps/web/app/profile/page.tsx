'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, clearToken, errorText, getToken, readAsDataUrl, saveToken } from '../../lib/api';

type Profile = { email: string; name: string; phone: string; bio: string; avatar: string };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    apiFetch<Profile>('/auth/profile').then(setProfile).catch((e) => setMessage(errorText(e)));
  }, []);

  async function save(changes: Partial<Profile>) {
    try {
      setProfile(await apiFetch<Profile>('/auth/profile', { method: 'PATCH', body: JSON.stringify(changes) }));
      setMessage('Profile saved.');
    } catch (e) { setMessage(errorText(e)); }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await apiFetch<{ message: string; accessToken: string }>('/auth/change-password', { method: 'POST', body: JSON.stringify(passwords) });
      saveToken(result.accessToken);
      setMessage(result.message);
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (e) { setMessage(errorText(e)); }
  }

  /** Ends the session on the server first, then forgets the token of this browser. */
  async function leave(path: string, body?: object) {
    try {
      const result = await apiFetch<{ message: string }>(`/auth/${path}`, { method: 'POST', body: body && JSON.stringify(body) });
      clearToken();
      setProfile(null);
      setMessage(result.message);
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>My profile</h1>
      {message && <p role="status">{message}</p>}
      {profile ? (
        <>
          <form className="card" onSubmit={(e) => { e.preventDefault(); void save({ name: profile.name, phone: profile.phone, bio: profile.bio }); }}>
            {profile.avatar && <p><img data-testid="avatar" src={profile.avatar} alt="Profile picture" width={96} height={96} style={{ borderRadius: '50%', objectFit: 'cover' }} /></p>}
            <p>Email: <b data-testid="email">{profile.email}</b></p>
            <input aria-label="Name" placeholder="Name" maxLength={80} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required />
            <input aria-label="Phone" placeholder="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <input aria-label="Bio" placeholder="Bio" maxLength={500} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
            <button type="submit">Save profile</button>
            <p><label>Profile picture (PNG or JPEG, up to 1 MB){' '}
              <input type="file" data-testid="avatar-file" accept="image/png,image/jpeg"
                onChange={async (e) => { const file = e.target.files?.[0]; if (file) await save({ avatar: await readAsDataUrl(file) }); }} />
            </label></p>
          </form>
          <form className="card" onSubmit={changePassword}>
            <h2>Change password</h2>
            <input type="password" placeholder="Current password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} required />
            <input type="password" placeholder="New password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} required />
            <button type="submit">Change password</button>
          </form>
          <section className="card">
            <h2>Sessions</h2>
            <button onClick={() => void leave('logout-all')}>Log out on every device</button>
          </section>
          <form className="card" onSubmit={(e) => { e.preventDefault(); void leave('delete-account', { password: deletePassword }); }}>
            <h2>Delete account</h2>
            <p className="muted">Deletes your login and profile. This cannot be undone.</p>
            <input type="password" placeholder="Password to confirm" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required />
            <button type="submit">Delete my account</button>
          </form>
        </>
      ) : <p><Link href="/login">Log in</Link> or <Link href="/signup">create an account</Link> to have a profile.</p>}
    </>
  );
}
