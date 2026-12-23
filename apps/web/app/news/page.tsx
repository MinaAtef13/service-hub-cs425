'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, Page } from '../../lib/api';
import { NewsCard, NewsItem } from '../news-card';
import Pager from '../pager';

const KINDS: [string, string][] = [['', 'All'], ['announcement', 'Announcements'], ['article', 'Guides'], ['promotion', 'Offers']];

export default function NewsPage() {
  const [kind, setKind] = useState('');
  const [result, setResult] = useState<Page<NewsItem> | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async (page: number) => {
    try {
      setResult(await apiFetch<Page<NewsItem>>(`/social/public/content?page=${page}${kind && `&kind=${kind}`}`));
      setMessage('');
    } catch (e) { setMessage(errorText(e)); }
  }, [kind]);
  useEffect(() => { void load(1); }, [load]);

  return (
    <>
      <h1>News</h1>
      <p>{KINDS.map(([value, label]) => <button key={value} className={value === kind ? 'small' : 'small secondary'} aria-pressed={value === kind} onClick={() => setKind(value)}>{label}</button>)}</p>
      {message && <p role="alert">{message}</p>}
      {!result && !message && <p className="muted">Loading...</p>}
      <div className="grid">{result?.items.map((n) => <NewsCard key={n._id} item={n} />)}</div>
      {result && !result.total && <p className="muted">Nothing here yet.</p>}
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
