'use client';

import { useState } from 'react';
import Pager from '../pager';
import { useSession } from '../use-session';
import { useList } from './use-list';

type User = { _id: string; email: string; name: string; role: string; status: string; createdAt: string; lastLoginAt: string | null };
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : 'never');

export default function UsersTab() {
  const { email } = useSession();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const { result, message, load, act } = useList<User>(`/auth/admin/users?q=${encodeURIComponent(query)}`);

  function change(user: User, body: { role?: string; status?: string }, question: string) {
    if (window.confirm(`${question}\n${user.email}\nThe user must log in again.`)) void act(`/auth/admin/users/${user._id}`, 'PATCH', body, `${user.email} was updated.`);
  }

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setQuery(q); }}><input placeholder="Name or email" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} /><button type="submit">Find users</button></form>
      {message && <p role="status">{message}</p>}
      <div className="card scroll">
        <table>
          <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Created</th><th>Last login</th><th></th></tr></thead>
          <tbody>
            {result?.items.map((u) => {
              const self = u.email === email;
              return (
                <tr key={u._id} data-testid="user">
                  <td>{u.name}<br /><span className="muted">{u.email}</span></td>
                  <td><select aria-label={`Role of ${u.email}`} value={u.role} disabled={self} onChange={(e) => change(u, { role: e.target.value }, `Change the role to "${e.target.selectedOptions[0].text}"?`)}>
                    <option value="member">Customer</option><option value="content_manager">Content manager</option><option value="admin">Administrator</option>
                  </select></td>
                  <td><span className="tag">{u.status}</span></td><td>{date(u.createdAt)}</td><td>{date(u.lastLoginAt)}</td>
                  <td>{!self && (u.status === 'active'
                    ? <button className="small danger" onClick={() => change(u, { status: 'suspended' }, 'Suspend this account?')}>Suspend</button>
                    : <button className="small" onClick={() => change(u, { status: 'active' }, 'Activate this account?')}>Activate</button>)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {result && !result.total && <p className="muted">No users found.</p>}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
