'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, errorText, pictureUrl, readAsDataUrl } from '../../lib/api';
import Pager from '../pager';
import { useList } from './use-list';

type Row = { _id: string; slug: string; kind: string; title: string; summary: string; category: string; featured: boolean; status: string; publishedAt: string | null; updatedAt: string; imageUrl: string | null; history: { at: string; by: string; action: string }[] };
type Full = Row & { body: string };
const EMPTY = { kind: 'announcement', title: '', summary: '', body: '', category: '', featured: false, image: undefined as string | undefined };

export default function ContentTab() {
  const [filter, setFilter] = useState({ kind: '', status: '' });
  const { result, message, setMessage, load, act } = useList<Row>(`/social/admin/content?${new URLSearchParams(Object.entries(filter).filter(([, v]) => v))}`);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, setPreview] = useState<Full | null>(null);

  async function open(id: string, use: (item: Full) => void) {
    try { use(await apiFetch<Full>(`/social/admin/content/${id}`)); } catch (e) { setMessage(errorText(e)); }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const ok = editing === 'new' ? await act('/social/admin/content', 'POST', form, 'Saved as a draft. Look at the preview, then publish it.') : await act(`/social/admin/content/${editing}`, 'PATCH', form, 'The page was saved.');
    if (ok) setEditing(null);
  }

  function publish(item: Row) {
    const notify = item.kind === 'announcement' && window.confirm('Also send a notification to every user?');
    void act(`/social/admin/content/${item._id}/publish`, 'POST', { notify }, `"${item.title}" is online.`);
  }

  return (
    <>
      <p>
        <select aria-label="Kind of content" value={filter.kind} onChange={(e) => setFilter({ ...filter, kind: e.target.value })}><option value="">Every kind</option><option value="announcement">Announcements</option><option value="article">Guides</option><option value="promotion">Offers</option></select>
        <select aria-label="Publication status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="">Every status</option><option value="published">Published</option><option value="draft">Draft</option></select>
        <button onClick={() => { setForm(EMPTY); setEditing('new'); }}>New page</button>
      </p>
      {message && <p role="status">{message}</p>}
      {editing && (
        <form className="card" onSubmit={save} data-testid="content-form">
          <h3>{editing === 'new' ? 'New page' : 'Edit page'}</h3>
          <div className="form-grid">
            <label>Kind<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="announcement">Announcement</option><option value="article">Guide</option><option value="promotion">Offer</option></select></label>
            <label>Title<input maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
            <label>Category<input maxLength={50} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
          </div>
          <label>Summary<input className="wide" maxLength={300} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required /></label>
          <label>Text<textarea maxLength={10000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></label>
          <p><label><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured on the home page</label></p>
          <p><label>Picture (PNG, JPEG or GIF, up to 1 MB) <input type="file" accept="image/png,image/jpeg,image/gif" onChange={async (e) => { const file = e.target.files?.[0]; setForm({ ...form, image: file ? await readAsDataUrl(file) : undefined }); }} /></label>
            {editing !== 'new' && <button type="button" className="small secondary" onClick={() => setForm({ ...form, image: '' })}>{form.image === '' ? 'Picture will be removed' : 'Remove picture'}</button>}</p>
          <button type="submit">Save page</button> <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
        </form>
      )}
      {preview && (
        <article className="card" data-testid="preview">
          <p className="muted">Preview, {preview.status} <button className="small secondary" onClick={() => setPreview(null)}>Close preview</button></p>
          <h2>{preview.title}</h2><p><span className="tag">{preview.kind}</span> {preview.category}</p>
          {preview.imageUrl && <img src={pictureUrl(preview.imageUrl)} alt="" style={{ maxWidth: '100%', maxHeight: 320 }} />}
          <p><b>{preview.summary}</b></p><p style={{ whiteSpace: 'pre-wrap' }}>{preview.body}</p>
          <h3>History</h3>{preview.history.map((h, i) => <div className="item" key={i}>{new Date(h.at).toLocaleString()}: {h.action} <span className="muted">{h.by}</span></div>)}
        </article>
      )}
      <div className="card scroll">
        <table>
          <thead><tr><th>Page</th><th>Kind</th><th>Status</th><th>Changed</th><th></th></tr></thead>
          <tbody>
            {result?.items.map((c) => (
              <tr key={c._id} data-testid="content">
                <td>{c.status === 'published' ? <Link href={`/news/${c.slug}`}>{c.title}</Link> : c.title}{c.featured && <span className="tag">featured</span>}</td><td>{c.kind}</td><td><span className="tag">{c.status}</span></td><td>{new Date(c.updatedAt).toLocaleDateString()}</td>
                <td>
                  <button className="small secondary" onClick={() => void open(c._id, setPreview)}>Preview</button>
                  <button className="small" onClick={() => void open(c._id, ({ kind, title, summary, body, category, featured }) => { setForm({ kind, title, summary, body, category, featured, image: undefined }); setEditing(c._id); })}>Edit</button>
                  {c.status === 'draft' ? <button className="small" onClick={() => publish(c)}>Publish</button> : <button className="small secondary" onClick={() => void act(`/social/admin/content/${c._id}/unpublish`, 'POST', undefined, `"${c.title}" is a draft again.`)}>Unpublish</button>}
                  <button className="small danger" onClick={() => { if (window.confirm(`Delete "${c.title}"? This cannot be undone.`)) void act(`/social/admin/content/${c._id}`, 'DELETE', undefined, `"${c.title}" was deleted.`); }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result && !result.total && <p className="muted">Nothing here yet.</p>}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
