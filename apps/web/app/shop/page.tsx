'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, Page } from '../../lib/api';
import { availability, canOrder, Listing, Picture, Price } from '../listing-parts';
import Pager from '../pager';

type Review = { id: string; author: string; rating: number; title: string; body: string };
type Category = { _id: string; name: string; count: number };
const NO_FILTERS = { q: '', category: '', type: '', minPrice: '', maxPrice: '', minRating: '', inStock: '', onSale: '', sort: 'name' };
type Filters = typeof NO_FILTERS;

/** Filters as the API expects them: prices in cents, and nothing that is empty. */
function toQuery(filters: Filters, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, key === 'minPrice' || key === 'maxPrice' ? String(Math.round(Number(value) * 100)) : value);
  }
  query.set('page', String(page));
  return query;
}

export default function ShopPage() {
  const [result, setResult] = useState<Page<Listing> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  /** The filters of the list on the screen. The fields may already be different. */
  const [shown, setShown] = useState<Filters>(NO_FILTERS);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [mine, setMine] = useState({ rating: '5', body: '' });
  const [message, setMessage] = useState('');
  const set = (name: keyof Filters) => (e: { target: { value: string } }) => setFilters((f) => ({ ...f, [name]: e.target.value }));

  const search = useCallback(async (wanted: Filters, page = 1) => {
    setLoading(true);
    try {
      setResult(await apiFetch<Page<Listing>>(`/shop/public/catalogue?${toQuery(wanted, page)}`));
      setShown(wanted);
      setMessage('');
    } catch (e) { setMessage(errorText(e)); }
    setLoading(false);
  }, []);

  useEffect(() => {
    // Links such as /shop?category=Design open the shop with a filter.
    const wanted = { ...NO_FILTERS };
    for (const [key, value] of new URLSearchParams(window.location.search)) if (key in wanted) wanted[key as keyof Filters] = value;
    setFilters(wanted);
    void search(wanted);
    apiFetch<Category[]>('/shop/public/categories').then(setCategories).catch(() => setCategories([]));
  }, [search]);

  // Suggestions wait until the user pauses, so not every key sends a request.
  useEffect(() => {
    const q = filters.q.trim();
    if (q.length < 2) return setSuggestions([]);
    const timer = setTimeout(() => {
      apiFetch<Page<Listing>>(`/shop/public/catalogue?limit=6&sort=bestselling&q=${encodeURIComponent(q)}`).then((r) => setSuggestions(r.items.map((l) => l.name))).catch(() => setSuggestions([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  function clear() {
    setFilters(NO_FILTERS);
    void search(NO_FILTERS);
  }

  async function add(product: Listing) {
    if (!getToken()) return setMessage('Log in first to use the cart.');
    try {
      await apiFetch('/shop/cart/items', { method: 'POST', body: JSON.stringify({ productId: product._id, quantity: 1 }) });
      setMessage(`"${product.name}" was added to your cart.`);
    } catch (e) { setMessage(errorText(e)); }
  }

  async function wish(product: Listing) {
    if (!getToken()) return setMessage('Log in first to use the wishlist.');
    try {
      await apiFetch(`/shop/wishlist/${product._id}`, { method: 'PUT' });
      setMessage(`"${product.name}" was added to your wishlist.`);
    } catch (e) { setMessage(errorText(e)); }
  }

  async function showReviews(id: string) {
    if (openId === id) return setOpenId('');
    try {
      setReviews(await apiFetch<Review[]>(`/shop/public/products/${id}/reviews`));
      setOpenId(id);
    } catch (e) { setMessage(errorText(e)); }
  }

  async function review(event: React.FormEvent, id: string) {
    event.preventDefault();
    if (!getToken()) return setMessage('Log in first to write a review.');
    try {
      setReviews(await apiFetch<Review[]>(`/shop/products/${id}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(mine.rating), body: mine.body }) }));
      setMine({ rating: '5', body: '' });
      await search(shown, result?.page);
      setMessage('Thank you for your review.');
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>Shop</h1>
      <p><Link href="/cart">My cart</Link> · <Link href="/orders">My orders</Link> · <Link href="/wishlist">My wishlist</Link></p>
      <form className="card filters" onSubmit={(e) => { e.preventDefault(); void search(filters); }}>
        <input placeholder="Search products" aria-label="Search products and services" list="suggestions" maxLength={100} value={filters.q} onChange={set('q')} />
        <datalist id="suggestions">{suggestions.map((name) => <option key={name} value={name} />)}</datalist>
        <select aria-label="Category" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {categories.filter((c) => c.count > 0 || c.name === filters.category).map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
        </select>
        <select aria-label="Type" value={filters.type} onChange={set('type')}>
          <option value="">Services and products</option><option value="service">Services</option><option value="product">Products</option>
        </select>
        <input type="number" min="0" step="0.01" placeholder="Min price ($)" value={filters.minPrice} onChange={set('minPrice')} />
        <input type="number" min="0" step="0.01" placeholder="Max price ($)" value={filters.maxPrice} onChange={set('maxPrice')} />
        <select aria-label="Rating at least" value={filters.minRating} onChange={set('minRating')}>
          <option value="">Any rating</option>
          {['4', '3', '2'].map((n) => <option key={n} value={n}>{n} stars or more</option>)}
        </select>
        <select aria-label="Sort by" value={filters.sort} onChange={set('sort')}>
          <option value="name">Name</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="rating">Best rating</option>
          <option value="newest">Newest</option>
          <option value="bestselling">Most popular</option>
        </select>
        <label><input type="checkbox" checked={filters.inStock === 'true'} onChange={(e) => setFilters({ ...filters, inStock: e.target.checked ? 'true' : '' })} /> Available now</label>
        <label><input type="checkbox" checked={filters.onSale === 'true'} onChange={(e) => setFilters({ ...filters, onSale: e.target.checked ? 'true' : '' })} /> On sale</label>
        <button type="submit">Search</button>
        <button type="button" className="secondary" onClick={clear}>Clear filters</button>
      </form>
      {message && <p role="status">{message}</p>}
      {loading && !result && <p className="muted">Loading the catalogue...</p>}
      {result && result.total > 0 && <p className="muted" data-testid="result-count">{result.total} {result.total === 1 ? 'result' : 'results'}</p>}
      {result && !result.total && <p data-testid="no-results">No products match your search.</p>}
      <div className="grid" aria-busy={loading}>
        {result?.items.map((p) => (
          <section className="card" key={p._id} data-testid="product">
            <Link href={`/shop/${p._id}`} tabIndex={-1} aria-hidden="true"><Picture listing={p} /></Link>
            <h2><Link href={`/shop/${p._id}`}>{p.name}</Link></h2>
            <p><span className="tag">{p.category}</span> <Price listing={p} /></p>
            <p className="muted clamp">{p.description}</p>
            <p className="muted" data-testid="availability">{availability(p)}</p>
            <button onClick={() => void add(p)} disabled={!canOrder(p)}>{canOrder(p) ? 'Add to cart' : availability(p)}</button>{' '}
            <button className="small" aria-label={`Add ${p.name} to wishlist`} onClick={() => void wish(p)}>Wishlist</button>
            <button className="small" data-testid="reviews" onClick={() => void showReviews(p._id)}>{p.rating ? `${p.rating} / 5` : 'No rating'} ({p.reviewCount})</button>
            {openId === p._id && (
              <div>
                {reviews.map((r) => <div className="item" key={r.id} data-testid="review"><b>{r.rating} / 5</b> {r.author}: {r.body}</div>)}
                <form onSubmit={(e) => void review(e, p._id)}>
                  <select aria-label="Rating" value={mine.rating} onChange={(e) => setMine({ ...mine, rating: e.target.value })}>
                    {['5', '4', '3', '2', '1'].map((n) => <option key={n}>{n}</option>)}
                  </select>
                  <input placeholder="Your review" maxLength={500} value={mine.body} onChange={(e) => setMine({ ...mine, body: e.target.value })} required />
                  <button type="submit" className="small">Send review</button>
                </form>
              </div>
            )}
          </section>
        ))}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(page) => { void search(shown, page); window.scrollTo({ top: 0 }); }} />}
    </>
  );
}
