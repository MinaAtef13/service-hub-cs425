'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText } from '../../lib/api';

type Category = { _id: string; name: string; description: string; count: number };
const EMPTY = { id: '', name: '', description: '' };

export default function CategoriesTab() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => setCategories(await apiFetch<Category[]>('/shop/public/categories')), []);
  useEffect(() => { load().catch((e) => setMessage(errorText(e))); }, [load]);

  async function act(path: string, method: string, body: object | undefined, done: string) {
    try {
      await apiFetch(`/shop/admin/categories${path}`, { method, body: body && JSON.stringify(body) });
      await load();
      setForm(EMPTY);
      setMessage(done);
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      {message && <p role="status">{message}</p>}
      <form className="card" onSubmit={(e) => { e.preventDefault(); const { id, ...body } = form; void act(id && `/${id}`, id ? 'PATCH' : 'POST', body, id ? 'The category was saved.' : 'The category was created.'); }}>
        <h3>{form.id ? 'Edit category' : 'New category'}</h3>
        <input placeholder="Category name" maxLength={50} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="Short description" className="wide" maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button type="submit">{form.id ? 'Save category' : 'Create category'}</button>{form.id && <button type="button" className="secondary" onClick={() => setForm(EMPTY)}>Cancel</button>}
      </form>
      <section className="card">
        {categories.map((c) => (
          <div className="item" key={c._id} data-testid="category"><b>{c.name}</b> ({c.count} published) <span className="muted">{c.description}</span>{' '}
            <button className="small" onClick={() => setForm({ id: c._id, name: c.name, description: c.description })}>Edit</button>
            <button className="small danger" onClick={() => { if (window.confirm(`Delete the category "${c.name}"?`)) void act(`/${c._id}`, 'DELETE', undefined, 'The category was deleted.'); }}>Delete</button>
          </div>
        ))}
      </section>
    </>
  );
}
