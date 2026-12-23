'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, money, readAsDataUrl } from '../../lib/api';
import { availability, Listing } from '../listing-parts';
import Pager from '../pager';
import { useList } from './use-list';

type AdminListing = Listing & { sku: string; status: string };
const EMPTY = { name: '', description: '', category: '', type: 'service', price: '', originalPrice: '', stock: '', available: true, featured: false, image: undefined as string | undefined };
const cents = (dollars: string) => Math.round(Number(dollars) * 100);
const dollars = (value: number | null) => (value === null ? '' : (value / 100).toFixed(2));

export default function ListingsTab() {
  const [filter, setFilter] = useState({ q: '', status: '' });
  const [query, setQuery] = useState('');
  const { result, message, setMessage, load, act } = useList<AdminListing>(`/shop/admin/products?${query}`);
  const [categories, setCategories] = useState<string[]>([]);
  const [form, setForm] = useState(EMPTY);
  /** null: closed, "new": new listing, otherwise the id of the listing that is edited. */
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => { apiFetch<{ name: string }[]>('/shop/public/categories').then((all) => setCategories(all.map((c) => c.name))).catch(() => setMessage('The categories could not be loaded.')); }, [setMessage]);

  function edit(l: AdminListing) {
    setForm({ name: l.name, description: l.description, category: l.category, type: l.type, price: dollars(l.price), originalPrice: dollars(l.originalPrice), stock: l.stock === null ? '' : String(l.stock), available: l.available, featured: l.featured, image: undefined });
    setEditing(l._id);
    window.scrollTo({ top: 0 });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const body = {
      name: form.name, description: form.description, category: form.category, type: form.type, price: cents(form.price), available: form.available, featured: form.featured,
      originalPrice: form.originalPrice ? cents(form.originalPrice) : null, stock: form.stock === '' ? null : Number(form.stock), ...(form.image === undefined ? {} : { image: form.image }),
    };
    const ok = editing === 'new'
      ? await act('/shop/admin/products', 'POST', body, `"${form.name}" was created as a draft. Publish it to show it in the shop.`)
      : await act(`/shop/admin/products/${editing}`, 'PATCH', body, `"${form.name}" was saved.`);
    if (ok) setEditing(null);
  }

  const setStatus = (l: AdminListing, status: string) => act(`/shop/admin/products/${l._id}`, 'PATCH', { status }, `"${l.name}" is now ${status}.`);

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setQuery(new URLSearchParams(Object.entries(filter).filter(([, v]) => v)).toString()); }}>
        <input placeholder="Name or SKU" maxLength={100} value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        <select aria-label="Publication status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="">Every status</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select>
        <button type="submit">Find listings</button> <button type="button" onClick={() => { setForm({ ...EMPTY, category: categories[0] ?? '' }); setEditing('new'); }}>New listing</button>
      </form>
      {message && <p role="status">{message}</p>}
      {editing && (
        <form className="card" onSubmit={save} data-testid="listing-form">
          <h3>{editing === 'new' ? 'New listing' : 'Edit listing'}</h3>
          <div className="form-grid">
            <label>Name<input maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Type<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="service">Service</option><option value="product">Product</option></select></label>
            <label>Price ($)<input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
            <label>Price before the discount ($)<input type="number" min="0.01" step="0.01" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} /></label>
            <label>{form.type === 'product' ? 'Pieces in stock' : 'Free booking slots (empty: no limit)'}<input type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required={form.type === 'product'} /></label>
          </div>
          <label>Description<textarea maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></label>
          <p>
            <label><input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} /> Can be ordered</label>{' '}
            <label><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured on the home page</label>
          </p>
          <p><label>Picture (PNG, JPEG or GIF, up to 1 MB) <input type="file" accept="image/png,image/jpeg,image/gif" onChange={async (e) => { const file = e.target.files?.[0]; setForm({ ...form, image: file ? await readAsDataUrl(file) : undefined }); }} /></label>
            {editing !== 'new' && <button type="button" className="small secondary" onClick={() => setForm({ ...form, image: '' })}>{form.image === '' ? 'Picture will be removed' : 'Remove picture'}</button>}</p>
          <button type="submit">Save listing</button> <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
        </form>
      )}
      <div className="card scroll">
        <table>
          <thead><tr><th>Listing</th><th>Category</th><th>Price</th><th>Availability</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {result?.items.map((l) => (
              <tr key={l._id} data-testid="listing">
                <td>{l.status === 'published' ? <Link href={`/shop/${l._id}`}>{l.name}</Link> : l.name}<br /><span className="muted">{l.type}, {l.sku}{l.featured && ', featured'}</span></td>
                <td>{l.category}</td><td>{money(l.price)}</td><td>{availability(l)}{l.type === 'product' && ` (${l.stock})`}</td><td><span className="tag">{l.status}</span></td>
                <td>
                  <button className="small" onClick={() => edit(l)}>Edit</button>
                  {l.status === 'published' ? <button className="small secondary" onClick={() => void setStatus(l, 'draft')}>Unpublish</button> : <button className="small" onClick={() => void setStatus(l, 'published')}>Publish</button>}
                  {l.status !== 'archived' && <button className="small secondary" onClick={() => void setStatus(l, 'archived')}>Archive</button>}
                  <button className="small danger" onClick={() => { if (window.confirm(`Delete "${l.name}"? This cannot be undone.`)) void act(`/shop/admin/products/${l._id}`, 'DELETE', undefined, `"${l.name}" was deleted.`); }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result && !result.total && <p className="muted">No listings found.</p>}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
