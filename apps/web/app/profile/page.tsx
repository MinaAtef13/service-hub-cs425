'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, clearToken, errorText, getToken, readAsDataUrl, saveToken } from '../../lib/api';
import { applyTheme } from '../theme-toggle';

type Profile = { email: string; name: string; phone: string; bio: string; avatar: string; role: string; status: string; theme: string; createdAt: string };
type Activity = Record<'reviews' | 'comments', { _id: string; productId: string; listing: string | null; body: string; rating?: number; createdAt: string }[]>;
const ROLE_NAMES: Record<string, string> = { member: 'Customer', content_manager: 'Content manager', admin: 'Administrator' };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState('');
  const [activity, setActivity] = useState<Activity | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    apiFetch<Profile>('/auth/profile').then(setProfile).catch((e) => setMessage(errorText(e)));
    apiFetch<Activity>('/shop/activity').then(setActivity).catch(() => undefined);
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
            <p className="muted"><span className="tag" data-testid="role">{ROLE_NAMES[profile.role] ?? profile.role}</span> <span className="tag" data-testid="account-status">{profile.status}</span> Member since {new Date(profile.createdAt).toLocaleDateString()}</p>
            <input aria-label="Name" placeholder="Name" maxLength={80} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required />
            <input aria-label="Phone" placeholder="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <input aria-label="Bio" placeholder="Bio" maxLength={500} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
            <button type="submit">Save profile</button>
            <p><label>Profile picture (PNG or JPEG, up to 1 MB){' '}
              <input type="file" data-testid="avatar-file" accept="image/png,image/jpeg"
                onChange={async (e) => { const file = e.target.files?.[0]; if (file) await save({ avatar: await readAsDataUrl(file) }); }} />
            </label></p>
          </form>
          <section className="card">
            <h2>Preferences</h2>
            <label>Design after login{' '}
              <select aria-label="Design" value={profile.theme || 'light'} onChange={async (e) => {
                const theme = e.target.value;
                await save({ theme });
                applyTheme(theme);
              }}><option value="light">Light</option><option value="dark">Dark</option></select>
            </label>
          </section>
          <section className="card">
            <h2>My activity</h2>
            <p><Link href="/orders">My orders and payments</Link> · <Link href="/wishlist">My wishlist</Link> · <Link href="/notifications">My notifications</Link></p>
            {activity && (['reviews', 'comments'] as const).map((kind) => (
              <div key={kind} data-testid={`my-${kind}`}>
                <h3>My {kind} ({activity[kind].length})</h3>
                {activity[kind].map((x) => <div className="item" key={x._id}>{x.listing ? <Link href={`/shop/${x.productId}`}>{x.listing}</Link> : 'Removed listing'}: {x.rating && `${x.rating} / 5, `}{x.body}</div>)}
              </div>
            ))}
          </section>
          <form className="card" onSubmit={changePassword}>
            <h2>Change password</h2>
            <input type="password" placeholder="Current password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} required />
            <input type="password" placeholder="New password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} required />
            <button type="submit">Change password</button>
          </form>
          <section className="card">
            <h2>Sessions</h2>
            <button onClick={() => { clearToken(); setProfile(null); setMessage('You are logged out.'); }}>Log out</button>{' '}
            <button onClick={() => void leave('logout-all')}>Log out on every device</button>
          </section>
          <form className="card" onSubmit={(e) => { e.preventDefault(); void leave('delete-account', { password: deletePassword }); }}>
            <h2>Delete account</h2>
            <p className="muted">Deletes your login and profile. This cannot be undone.</p>
            <input type="password" placeholder="Password to confirm" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} required />
            <button type="submit" className="danger">Delete my account</button>
          </form>
        </>
      ) : <p><Link href="/login">Log in</Link> or <Link href="/signup">create an account</Link> to have a profile.</p>}
    </>
  );
}
