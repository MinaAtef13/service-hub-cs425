'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Product = { _id: string; name: string; category: string; description: string; price: number; stock: number; rating: number | null; reviewCount: number };
type Review = { id: string; author: string; rating: number; body: string };
const CATEGORIES = ['plans', 'hardware', 'books', 'merch'];

export default function ShopPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('name');
  const [openId, setOpenId] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [mine, setMine] = useState({ rating: '5', body: '' });
  const [message, setMessage] = useState('');

  const search = useCallback(async (filters: { q?: string; category?: string; maxPrice?: string; sort?: string }) => {
    const query = new URLSearchParams();
    if (filters.q) query.set('q', filters.q);
    if (filters.category) query.set('category', filters.category);
    if (filters.maxPrice) query.set('maxPrice', String(Math.round(Number(filters.maxPrice) * 100)));
    if (filters.sort) query.set('sort', filters.sort);
    try {
      setProducts(await apiFetch<Product[]>(`/shop/public/products?${query}`));
      setMessage('');
    } catch (e) { setMessage(errorText(e)); }
  }, []);
  useEffect(() => { void search({}); }, [search]);

  async function add(product: Product) {
    if (!getToken()) return setMessage('Log in first to use the cart.');
    try {
      await apiFetch('/shop/cart/items', { method: 'POST', body: JSON.stringify({ productId: product._id, quantity: 1 }) });
      setMessage(`"${product.name}" was added to your cart.`);
    } catch (e) { setMessage(errorText(e)); }
  }

  async function wish(product: Product) {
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
      await search({ q, category, maxPrice, sort });
      setMessage('Thank you for your review.');
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>Shop</h1>
      <p><Link href="/cart">My cart</Link> · <Link href="/orders">My orders</Link> · <Link href="/wishlist">My wishlist</Link></p>
      <form className="card" onSubmit={(e) => { e.preventDefault(); void search({ q, category, maxPrice, sort }); }}>
        <input placeholder="Search products" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" min="0" step="0.01" placeholder="Max price ($)" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Name</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="rating">Best rating</option>
        </select>
        <button type="submit">Search</button>
      </form>
      {message && <p role="status">{message}</p>}
      {products && !products.length && <p data-testid="no-results">No products match your search.</p>}
      <div className="grid">
        {products?.map((p) => (
          <section className="card" key={p._id} data-testid="product">
            <h2>{p.name}</h2>
            <p><span className="tag">{p.category}</span> <b>{money(p.price)}</b></p>
            <p className="muted">{p.description}</p>
            <button onClick={() => void add(p)} disabled={!p.stock}>{p.stock ? 'Add to cart' : 'Out of stock'}</button>{' '}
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
    </>
  );
}
