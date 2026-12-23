'use client';

import Link from 'next/link';
import { money, pictureUrl } from '../lib/api';

export type Listing = {
  _id: string; name: string; category: string; type: 'service' | 'product'; description: string; price: number; originalPrice: number | null; stock: number | null;
  available: boolean; featured: boolean; rating: number | null; reviewCount: number; likeCount: number; sold: number; imageUrl: string | null; createdAt: string;
};

const SYMBOLS: Record<string, string> = {
  'IT Services': '💻', 'Technical Support': '🛠️', 'Cloud Services': '☁️', Design: '🎨', Marketing: '📣', Electronics: '🔌', Accessories: '🧰', Furniture: '🪑',
  plans: '📦', hardware: '🖱️', books: '📚', merch: '☕',
};

export const canOrder = (l: Pick<Listing, 'available' | 'stock'>) => l.available && l.stock !== 0;

/** Services have booking slots and products have pieces. */
export function availability(l: Pick<Listing, 'available' | 'stock' | 'type'>): string {
  if (!l.available) return 'Not available at the moment';
  if (l.stock === 0) return l.type === 'service' ? 'Fully booked' : 'Out of stock';
  if (l.stock === null) return 'Available';
  if (l.type === 'service') return `${l.stock} booking slots free`;
  return l.stock <= 5 ? `Only ${l.stock} left` : 'In stock';
}

/** The uploaded picture, or a symbol of the category. */
export function Picture({ listing, large = false }: { listing: Pick<Listing, 'imageUrl' | 'category' | 'name'>; large?: boolean }) {
  const className = large ? 'picture large' : 'picture';
  return listing.imageUrl
    ? <img className={className} src={pictureUrl(listing.imageUrl)} alt={listing.name} loading="lazy" />
    : <div className={className} aria-hidden="true">{SYMBOLS[listing.category] ?? '🏷️'}</div>;
}

export function Price({ listing }: { listing: Pick<Listing, 'price' | 'originalPrice'> }) {
  const reduced = listing.originalPrice !== null && listing.originalPrice > listing.price;
  return <><b data-testid="price">{money(listing.price)}</b>{reduced && <> <s className="muted">{money(listing.originalPrice!)}</s> <span className="tag sale">Sale</span></>}</>;
}

export const stars = (rating: number) => '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));

/** Small card that links to the details page. */
export function ListingTile({ listing }: { listing: Listing }) {
  return (
    <Link href={`/shop/${listing._id}`} className="card tile" data-testid="tile">
      <Picture listing={listing} />
      <b>{listing.name}</b>
      <span><Price listing={listing} /></span>
      <span className="muted">{listing.rating ? `${stars(listing.rating)} (${listing.reviewCount})` : 'No rating yet'}</span>
    </Link>
  );
}
