'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Cart = { lines: { productId: string; name: string; unitPrice: number; quantity: number; lineTotal: number }[]; subtotal: number; discount: number; coupon: string | null; tax: number; total: number };

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [message, setMessage] = useState('');
  const [method, setMethod] = useState('card');
  const [card, setCard] = useState({ number: '', month: '', year: '', cvc: '' });
  const [paypalEmail, setPaypalEmail] = useState('');
  const [code, setCode] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    apiFetch<Cart>('/shop/cart').then(setCart).catch((e) => setMessage(errorText(e)));
  }, []);

  async function change(productId: string, quantity: number) {
    try {
      setCart(await apiFetch<Cart>(`/shop/cart/items/${productId}`, quantity
        ? { method: 'PATCH', body: JSON.stringify({ quantity }) }
        : { method: 'DELETE' }));
      setMessage('');
    } catch (e) { setMessage(errorText(e)); }
  }

  async function edit(path: string, method: string, body?: object) {
    try {
      setCart(await apiFetch<Cart>(`/shop/cart${path}`, { method, body: body && JSON.stringify(body) }));
      setMessage('');
      setCode('');
    } catch (e) { setMessage(errorText(e)); }
  }

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setPaying(true);
    const payment = method === 'paypal' ? { method, paypalEmail } : {
      method,
      card: { number: card.number.replace(/\s/g, ''), expMonth: Number(card.month), expYear: Number(card.year), cvc: card.cvc },
    };
    try {
      const order = await apiFetch<{ _id: string }>('/shop/orders', { method: 'POST', body: JSON.stringify(payment) });
      window.location.assign(`/orders?id=${order._id}`);
    } catch (e) {
      setMessage(`Payment failed: ${errorText(e)}`);
      setPaying(false);
    }
  }

  return (
    <>
      <h1>My cart</h1>
      {message && <p role="alert">{message}</p>}
      {cart && !cart.lines.length && <p data-testid="empty-cart">Your cart is empty. <Link href="/shop">Go to the shop</Link></p>}
      {cart && cart.lines.length > 0 && (
        <>
          <section className="card">
            <h2>Order summary</h2>
            <table>
              <thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Total</th><th></th></tr></thead>
              <tbody>
                {cart.lines.map((l) => (
                  <tr key={l.productId} data-testid="cart-line">
                    <td>{l.name}</td><td>{money(l.unitPrice)}</td>
                    <td>
                      <button className="small" aria-label={`Less ${l.name}`} onClick={() => void change(l.productId, l.quantity - 1)}>-</button>{l.quantity}{' '}
                      <button className="small" aria-label={`More ${l.name}`} onClick={() => void change(l.productId, l.quantity + 1)}>+</button>
                    </td>
                    <td>{money(l.lineTotal)}</td>
                    <td><button className="small" onClick={() => void change(l.productId, 0)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form onSubmit={(e) => { e.preventDefault(); void edit('/coupon', 'POST', { code }); }}>
              <input placeholder="Coupon code" maxLength={30} value={code} onChange={(e) => setCode(e.target.value)} required />
              <button type="submit" className="small">Apply coupon</button>
              {cart.coupon && <button type="button" className="small" onClick={() => void edit('/coupon', 'DELETE')}>Remove coupon</button>}
              <button type="button" className="small" onClick={() => void edit('', 'DELETE')}>Empty cart</button>
            </form>
            <p>Subtotal: <b data-testid="subtotal">{money(cart.subtotal)}</b> · {cart.discount > 0 && <>Discount ({cart.coupon}): <b data-testid="discount">-{money(cart.discount)}</b> · </>}Tax (14%): <b data-testid="tax">{money(cart.tax)}</b> · Total: <b data-testid="total">{money(cart.total)}</b></p>
          </section>
          <form className="card" onSubmit={pay}>
            <h2>Payment <span className="tag">sandbox: test cards only</span></h2>
            <label><input type="radio" name="method" value="card" checked={method === 'card'} onChange={() => setMethod('card')} />Credit card</label>
            <label><input type="radio" name="method" value="paypal" checked={method === 'paypal'} onChange={() => setMethod('paypal')} />PayPal</label>
            {method === 'card' ? (
              <p>
                <input placeholder="Card number" autoComplete="off" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} required />
                <input placeholder="MM" size={3} value={card.month} onChange={(e) => setCard({ ...card, month: e.target.value })} required />
                <input placeholder="YYYY" size={5} value={card.year} onChange={(e) => setCard({ ...card, year: e.target.value })} required />
                <input placeholder="CVC" size={4} autoComplete="off" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} required />
              </p>
            ) : <p><input type="email" placeholder="PayPal sandbox email" value={paypalEmail} onChange={(e) => setPaypalEmail(e.target.value)} required /></p>}
            <button type="submit" disabled={paying}>Pay {money(cart.total)}</button>
          </form>
        </>
      )}
    </>
  );
}
