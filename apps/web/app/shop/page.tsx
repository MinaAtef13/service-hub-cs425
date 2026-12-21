'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Product = { _id: string; name: string; category: string; description: string; price: number; stock: number };
const CATEGORIES = ['plans', 'hardware', 'books', 'merch'];

export default function ShopPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [message, setMessage] = useState('');

  const search = useCallback(async (filters: { q?: string; category?: string; maxPrice?: string }) => {
    const query = new URLSearchParams();
    if (filters.q) query.set('q', filters.q);
    if (filters.category) query.set('category', filters.category);
    if (filters.maxPrice) query.set('maxPrice', String(Math.round(Number(filters.maxPrice) * 100)));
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

  return (
    <>
      <h1>Shop</h1>
      <p><Link href="/cart">My cart</Link> · <Link href="/orders">My orders</Link></p>
      <form className="card" onSubmit={(e) => { e.preventDefault(); void search({ q, category, maxPrice }); }}>
        <input placeholder="Search products" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" min="0" step="0.01" placeholder="Max price ($)" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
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
            <button onClick={() => void add(p)} disabled={!p.stock}>{p.stock ? 'Add to cart' : 'Out of stock'}</button>
          </section>
        ))}
      </div>
    </>
  );
}
