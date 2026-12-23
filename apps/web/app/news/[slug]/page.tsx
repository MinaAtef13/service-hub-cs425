'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, errorText, pictureUrl } from '../../../lib/api';
import type { NewsItem } from '../../news-card';

export default function NewsItemPage() {
  const { slug } = useParams<{ slug: string }>();
  const [item, setItem] = useState<(NewsItem & { body: string }) | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => { apiFetch<NewsItem & { body: string }>(`/social/public/content/${encodeURIComponent(slug)}`).then(setItem).catch((e) => setMessage(errorText(e))); }, [slug]);

  return (
    <article>
      <p><Link href="/news">All news</Link></p>
      <h1>{item?.title ?? 'News'}</h1>
      {message && <p role="alert">{message}</p>}
      {item && (
        <>
          <p className="muted"><span className="tag">{item.kind}</span> {item.category} · {new Date(item.publishedAt).toLocaleDateString()}</p>
          {item.imageUrl && <p><img src={pictureUrl(item.imageUrl)} alt="" style={{ maxWidth: '100%', maxHeight: 420 }} /></p>}
          <p><b>{item.summary}</b></p>
          <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.body}</p>
        </>
      )}
    </article>
  );
}
