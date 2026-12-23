'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, Page } from '../lib/api';
import { Listing, ListingTile } from './listing-parts';
import { NewsCard, NewsItem } from './news-card';

type Highlights = Record<'featured' | 'newest' | 'popular' | 'discounted', Listing[]>;
const GROUPS: [keyof Highlights, string, string][] = [
  ['featured', 'Featured', '/shop'], ['popular', 'Popular', '/shop?sort=bestselling'], ['discounted', 'On sale', '/shop?onSale=true'], ['newest', 'New', '/shop?sort=newest'],
];

/** Search, news and listings on the home page. A part without data is left out, so the page works when a service is down. */
export default function HomeHighlights() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [listings, setListings] = useState<Highlights | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    apiFetch<Highlights>('/shop/public/highlights').then(setListings).catch(() => undefined);
    apiFetch<Page<NewsItem>>('/social/public/content?featured=true&limit=3').then((r) => setNews(r.items)).catch(() => undefined);
  }, []);

  return (
    <>
      <form className="card" role="search" onSubmit={(e) => { e.preventDefault(); router.push(`/shop?q=${encodeURIComponent(q)}`); }}>
        <input className="wide" placeholder="What do you need? For example: website, router, design" aria-label="Search the marketplace" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit">Search the shop</button>
      </form>
      {news.length > 0 && <><h2>News and offers</h2><div className="grid">{news.map((n) => <NewsCard key={n._id} item={n} />)}</div></>}
      {listings && GROUPS.filter(([key]) => listings[key].length > 0).map(([key, title, href]) => (
        <section key={key} data-testid={`group-${key}`}>
          <h2>{title} <Link className="more" href={href}>See all</Link></h2>
          <div className="tiles">{listings[key].map((l) => <ListingTile key={l._id} listing={l} />)}</div>
        </section>
      ))}
    </>
  );
}
