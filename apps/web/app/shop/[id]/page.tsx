'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken } from '../../../lib/api';
import { availability, canOrder, Listing, ListingTile, Picture, Price, stars } from '../../listing-parts';

type Review = { id: string; author: string; rating: number; title: string; body: string; createdAt: string };
type Comment = { id: string; author: string; body: string; createdAt: string };
type Mine = { liked: boolean; review: { _id: string; rating: number; title: string; body: string; status: string } | null; commentIds: string[]; canReview: boolean };
const EMPTY_REVIEW = { rating: '5', title: '', body: '' };
const day = (iso: string) => new Date(iso).toLocaleDateString();

export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const [listing, setListing] = useState<(Listing & { related: Listing[] }) | null>(null);
  const [missing, setMissing] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [mine, setMine] = useState<Mine | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [form, setForm] = useState(EMPTY_REVIEW);
  const [editingReview, setEditingReview] = useState(false);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [newListing, newReviews, newComments, newMine] = await Promise.all([
      apiFetch<Listing & { related: Listing[] }>(`/shop/public/products/${id}`), apiFetch<Review[]>(`/shop/public/products/${id}/reviews`),
      apiFetch<Comment[]>(`/shop/public/products/${id}/comments`), getToken() ? apiFetch<Mine>(`/shop/products/${id}/mine`) : null,
    ]);
    setListing(newListing);
    setReviews(newReviews);
    setComments(newComments);
    setMine(newMine);
  }, [id]);
  useEffect(() => { load().catch((e) => setMissing(errorText(e))); }, [load]);

  /** Sends one change, then reloads the page data. Returns whether it worked. */
  async function act(path: string, method: string, body?: object, done = '') {
    if (!getToken()) { setMessage('Log in first.'); return false; }
    try {
      const answer = await apiFetch<{ message?: string }>(`/shop${path}`, { method, body: body && JSON.stringify(body) });
      await load();
      setMessage(done || answer.message || '');
      return true;
    } catch (e) {
      setMessage(errorText(e));
      return false;
    }
  }

  async function share() {
    const data = { title: listing!.name, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        setMessage('The link was copied.');
      }
    } catch (e) {
      // Closing the share window is no problem.
      if ((e as Error).name !== 'AbortError') setMessage(`Copy this link: ${data.url}`);
    }
  }

  function report(kind: 'review' | 'comment', targetId: string) {
    const reason = window.prompt('Why should our team look at this?');
    if (reason?.trim()) void act('/reports', 'POST', { kind, targetId, reason });
  }

  if (missing) return <><h1>Listing not found</h1><p role="alert">{missing}</p><p><Link href="/shop">Back to the shop</Link></p></>;
  if (!listing) return <><h1>Listing</h1><p className="muted">Loading...</p></>;

  return (
    <>
      <p><Link href="/shop">Shop</Link> · <Link href={`/shop?category=${encodeURIComponent(listing.category)}`}>{listing.category}</Link></p>
      <h1>{listing.name}</h1>
      {message && <p role="status">{message}</p>}
      <section className="card details">
        <Picture listing={listing} large />
        <div>
          <p className="big"><Price listing={listing} /></p>
          <p><span className="tag">{listing.type}</span> <span data-testid="availability">{availability(listing)}</span></p>
          <p data-testid="rating">{listing.rating ? `${stars(listing.rating)} ${listing.rating} / 5 (${listing.reviewCount} reviews)` : 'No rating yet'}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{listing.description}</p>
          <form onSubmit={(e) => { e.preventDefault(); void act('/cart/items', 'POST', { productId: id, quantity: Number(quantity) }, `"${listing.name}" was added to your cart.`); }}>
            <label>Quantity <input type="number" min={1} max={20} aria-label="Quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
            <button type="submit" disabled={!canOrder(listing)}>{canOrder(listing) ? 'Add to cart' : availability(listing)}</button>
          </form>
          <button className="small" data-testid="like" aria-pressed={mine?.liked ?? false} onClick={() => void act(`/products/${id}/like`, 'POST')}>{mine?.liked ? 'Unlike' : 'Like'} ({listing.likeCount})</button>
          <button className="small" onClick={() => void act(`/wishlist/${id}`, 'PUT', undefined, 'Added to your wishlist.')}>Wishlist</button>
          <button className="small" onClick={() => void share()}>Share</button> <Link href="/cart">Go to my cart</Link>
        </div>
      </section>

      <section className="card">
        <h2>Reviews</h2>
        {reviews.map((r) => {
          const own = mine?.review?._id === r.id;
          return (
            <div className="item" key={r.id} data-testid="review">
              <span title={`${r.rating} of 5`}>{stars(r.rating)}</span> {r.title && <b>{r.title}</b>} <span className="muted">{r.author} · {day(r.createdAt)}</span>
              <p>{r.body}</p>
              {own ? (
                <>
                  <button className="small" onClick={() => { setForm({ rating: String(r.rating), title: r.title, body: r.body }); setEditingReview(true); }}>Edit review</button>
                  <button className="small danger" onClick={() => { if (window.confirm('Delete your review?')) void act(`/reviews/${r.id}`, 'DELETE', undefined, 'Your review was deleted.'); }}>Delete review</button>
                </>
              ) : mine && <button className="small secondary" onClick={() => report('review', r.id)}>Report</button>}
            </div>
          );
        })}
        {!reviews.length && <p className="muted">Nobody reviewed this yet.</p>}
        {mine?.review?.status === 'hidden' && <p className="muted">Our team hid your review.</p>}
        {(mine?.canReview || editingReview) ? (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const body = { rating: Number(form.rating), title: form.title, body: form.body };
            const ok = editingReview ? await act(`/reviews/${mine!.review!._id}`, 'PATCH', body, 'Your review was changed.') : await act(`/products/${id}/reviews`, 'POST', body, 'Thank you for your review.');
            if (ok) { setForm(EMPTY_REVIEW); setEditingReview(false); }
          }}>
            <h3>{editingReview ? 'Change your review' : 'Write a review'}</h3>
            <select aria-label="Rating" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })}>{['5', '4', '3', '2', '1'].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
            <input placeholder="Title (optional)" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input placeholder="Your review" className="wide" maxLength={500} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
            <button type="submit">{editingReview ? 'Save review' : 'Send review'}</button>
            {editingReview && <button type="button" className="secondary" onClick={() => { setEditingReview(false); setForm(EMPTY_REVIEW); }}>Cancel</button>}
          </form>
        ) : !mine?.review && <p className="muted">You can write a review after you bought this.</p>}
      </section>

      <section className="card">
        <h2>Questions and comments</h2>
        <form onSubmit={async (e) => { e.preventDefault(); if (await act(`/products/${id}/comments`, 'POST', { body: comment }, 'Your comment is online.')) setComment(''); }}>
          <input placeholder="Write a comment" className="wide" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} required />
          <button type="submit">Comment</button>
        </form>
        {comments.map((c) => (
          <div className="item" key={c.id} data-testid="comment">
            {editing?.id === c.id ? (
              <form onSubmit={async (e) => { e.preventDefault(); if (await act(`/comments/${c.id}`, 'PATCH', { body: editing.body }, 'Your comment was changed.')) setEditing(null); }}>
                <input aria-label="Edit comment" className="wide" maxLength={500} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} required />
                <button type="submit" className="small">Save comment</button><button type="button" className="small secondary" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : <>{c.body} <span className="muted">{c.author} · {day(c.createdAt)}</span>{' '}</>}
            {mine?.commentIds.includes(c.id) ? (
              <>
                <button className="small" onClick={() => setEditing({ id: c.id, body: c.body })}>Edit</button>
                <button className="small danger" onClick={() => { if (window.confirm('Delete your comment?')) void act(`/comments/${c.id}`, 'DELETE', undefined, 'Your comment was deleted.'); }}>Delete</button>
              </>
            ) : mine && <button className="small secondary" onClick={() => report('comment', c.id)}>Report</button>}
          </div>
        ))}
        {!comments.length && <p className="muted">No comments yet.</p>}
      </section>

      {listing.related.length > 0 && <><h2>Related</h2><div className="tiles">{listing.related.map((l) => <ListingTile key={l._id} listing={l} />)}</div></>}
    </>
  );
}
