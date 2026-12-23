import Link from 'next/link';
import { pictureUrl } from '../lib/api';

export type NewsItem = { _id: string; slug: string; kind: string; title: string; summary: string; category: string; featured: boolean; publishedAt: string; imageUrl: string | null };

export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <section className="card" data-testid="news">
      {item.imageUrl && <img className="picture" src={pictureUrl(item.imageUrl)} alt="" loading="lazy" />}
      <h3><Link href={`/news/${item.slug}`}>{item.title}</Link></h3>
      <p>{item.summary}</p>
      <p className="muted"><span className="tag">{item.kind}</span> {item.category} · {new Date(item.publishedAt).toLocaleDateString()}</p>
    </section>
  );
}
