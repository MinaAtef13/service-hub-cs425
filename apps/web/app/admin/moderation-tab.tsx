'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText } from '../../lib/api';
import Pager from '../pager';
import { useList } from './use-list';

type Text = { _id: string; listing: string; userId: string; rating?: number; title?: string; body: string; status: string; reports: string[]; createdAt: string };
type Post = { _id: string; authorId: string; body: string; hidden: boolean; reports: { reason: string }[] };

function Texts({ kind, reported }: { kind: 'reviews' | 'comments'; reported: boolean }) {
  const { result, message, load, act } = useList<Text>(`/shop/admin/${kind}${reported ? '?reported=true' : ''}`);
  return (
    <section className="card" data-testid={`moderate-${kind}`}>
      <h3>{kind === 'reviews' ? 'Reviews' : 'Comments on listings'}</h3>
      {message && <p role="status">{message}</p>}
      {result?.items.map((t) => (
        <div className="item" key={t._id}>
          <b>{t.listing}</b> {t.rating && `${t.rating} / 5`} {t.title} <span className="tag">{t.status}</span><br />{t.body}<br /><span className="muted">{t.userId}, {new Date(t.createdAt).toLocaleDateString()}</span>
          {t.reports.length > 0 && <p><b>Reported:</b> {t.reports.join(' · ')}</p>}
          <p>
            {(t.status !== 'visible' || t.reports.length > 0) && <button className="small" onClick={() => void act(`/shop/admin/${kind}/${t._id}`, 'PATCH', { status: 'visible' }, 'The text is visible.')}>{t.status === 'visible' ? 'Keep it' : 'Show again'}</button>}
            {t.status === 'visible' && <button className="small danger" onClick={() => void act(`/shop/admin/${kind}/${t._id}`, 'PATCH', { status: 'hidden' }, 'The text is hidden.')}>Hide</button>}
          </p>
        </div>
      ))}
      {result && !result.total && <p className="muted">{reported ? 'Nothing was reported.' : 'Nothing here yet.'}</p>}
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </section>
  );
}

function Posts() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => setPosts(await apiFetch<Post[]>('/social/admin/posts')), []);
  useEffect(() => { load().catch((e) => setMessage(errorText(e))); }, [load]);

  async function decide(id: string, hidden: boolean) {
    try {
      await apiFetch(`/social/admin/posts/${id}`, { method: 'PATCH', body: JSON.stringify({ hidden }) });
      await load();
      setMessage(hidden ? 'The post is hidden.' : 'The post is visible.');
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <section className="card" data-testid="moderate-posts">
      <h3>Reported and hidden community posts</h3>
      {message && <p role="status">{message}</p>}
      {posts?.map((p) => (
        <div className="item" key={p._id}>{p.body} <span className="muted">{p.authorId}</span> {p.hidden && <span className="tag">hidden</span>}
          {p.reports.length > 0 && <p><b>Reported:</b> {p.reports.map((r) => r.reason).join(' · ')}</p>}
          <p><button className="small" onClick={() => void decide(p._id, false)}>{p.hidden ? 'Show again' : 'Keep it'}</button>{!p.hidden && <button className="small danger" onClick={() => void decide(p._id, true)}>Hide</button>}</p>
        </div>
      ))}
      {posts && !posts.length && <p className="muted">Nothing was reported.</p>}
    </section>
  );
}

export default function ModerationTab() {
  const [reported, setReported] = useState(false);
  return (
    <>
      <label><input type="checkbox" checked={reported} onChange={(e) => setReported(e.target.checked)} /> Only reported reviews and comments</label>
      <Texts kind="reviews" reported={reported} /><Texts kind="comments" reported={reported} /><Posts />
    </>
  );
}
