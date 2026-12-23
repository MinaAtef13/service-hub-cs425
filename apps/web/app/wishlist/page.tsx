'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Product = { _id: string; name: string; price: number; orderable: boolean };

export default function WishlistPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    apiFetch<Product[]>('/shop/wishlist').then(setItems).catch((e) => setMessage(errorText(e)));
  }, []);

  async function remove(product: Product) {
    try { setItems(await apiFetch<Product[]>(`/shop/wishlist/${product._id}`, { method: 'DELETE' })); } catch (e) { setMessage(errorText(e)); }
  }

  async function moveToCart(product: Product) {
    try {
      await apiFetch('/shop/cart/items', { method: 'POST', body: JSON.stringify({ productId: product._id, quantity: 1 }) });
      await remove(product);
      setMessage(`"${product.name}" was moved to your cart.`);
    } catch (e) { setMessage(errorText(e)); }
  }

  return (
    <>
      <h1>My wishlist</h1>
      {message && <p role="status">{message}</p>}
      {items && (
        <section className="card">
          {items.map((p) => (
            <div className="item" key={p._id} data-testid="wish">
              <Link href={`/shop/${p._id}`}>{p.name}</Link> · {money(p.price)}{' '}
              <button className="small" disabled={!p.orderable} onClick={() => void moveToCart(p)}>Move to cart</button>
              <button className="small" onClick={() => void remove(p)}>Remove</button>
            </div>
          ))}
          {!items.length && <p className="muted">Your wishlist is empty. <Link href="/shop">Go to the shop</Link></p>}
        </section>
      )}
    </>
  );
}
