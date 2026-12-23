'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money, pictureUrl } from '../../lib/api';

type Line = { productId: string; name: string; unitPrice: number; oldPrice: number | null; quantity: number; lineTotal: number; imageUrl: string | null };
type Cart = {
  lines: Line[]; unavailable: { productId: string; name: string; reason: string }[]; needsDelivery: boolean;
  subtotal: number; discount: number; coupon: string | null; tax: number; deliveryFee: number; total: number;
};

/** Quantity as a number field. The new value is sent when the user leaves the field or presses Enter. */
function Quantity({ line, onChange }: { line: Line; onChange: (quantity: number) => void }) {
  const [value, setValue] = useState(String(line.quantity));
  useEffect(() => setValue(String(line.quantity)), [line]);
  const send = () => {
    const quantity = Number(value);
    if (value === '' || quantity === line.quantity) return setValue(String(line.quantity));
    onChange(quantity);
  };
  return <input type="number" min={1} max={20} className="quantity" aria-label={`Quantity of ${line.name}`} value={value} onChange={(e) => setValue(e.target.value)} onBlur={send} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [message, setMessage] = useState('');
  const [method, setMethod] = useState('card');
  const [card, setCard] = useState({ number: '', month: '', year: '', cvc: '' });
  const [paypalEmail, setPaypalEmail] = useState('');
  const [code, setCode] = useState('');
  const [paying, setPaying] = useState(false);
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', notes: '' });
  /** Stays the same when one payment is sent twice, so the server creates only one order. */
  const [attempt, setAttempt] = useState(() => (typeof window === 'undefined' ? '' : crypto.randomUUID()));

  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    apiFetch<Cart>('/shop/cart').then(setCart).catch((e) => setMessage(errorText(e)));
    // Demo logins have no profile, so an error only means that nothing is filled in.
    apiFetch<{ name: string; phone: string }>('/auth/profile').then(({ name, phone }) => setCustomer((c) => ({ ...c, name: c.name || name, phone: c.phone || phone }))).catch(() => undefined);
  }, []);

  async function change(productId: string, quantity: number, remove = quantity === 0) {
    try {
      setCart(await apiFetch<Cart>(`/shop/cart/items/${productId}`, remove
        ? { method: 'DELETE' }
        : { method: 'PATCH', body: JSON.stringify({ quantity }) }));
      setMessage('');
    } catch (e) {
      setMessage(errorText(e));
      setCart((c) => c && { ...c, lines: c.lines.map((l) => ({ ...l })) }); // shows the saved quantity again
    }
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
    // Contact details are needed for products; for services they are sent when the user filled them in.
    const details = Object.fromEntries(Object.entries(customer).filter(([, value]) => value.trim()));
    const body = { ...payment, ...(cart?.needsDelivery || (details.name && details.phone) ? { customer: details } : {}) };
    try {
      const order = await apiFetch<{ _id: string }>('/shop/orders', { method: 'POST', headers: { 'Idempotency-Key': attempt }, body: JSON.stringify(body) });
      window.location.assign(`/orders?id=${order._id}`);
    } catch (e) {
      setMessage(`Payment failed: ${errorText(e)}`);
      setAttempt(crypto.randomUUID());
      setPaying(false);
    }
  }

  return (
    <>
      <h1>My cart</h1>
      {message && <p role="alert">{message}</p>}
      {!cart && !message && <p className="muted">Loading your cart...</p>}
      {cart && cart.unavailable.length > 0 && (
        <section className="card warning" data-testid="unavailable">
          <h2>Not available any more</h2>
          <p>Remove these items before you pay. They are not part of the total.</p>
          {cart.unavailable.map((u) => <div className="item" key={u.productId}>{u.name}: {u.reason}{' '}<button className="small" onClick={() => void change(u.productId, 0)}>Remove {u.name}</button></div>)}
        </section>
      )}
      {cart && !cart.lines.length && !cart.unavailable.length && <p data-testid="empty-cart">Your cart is empty. <Link href="/shop">Go to the shop</Link></p>}
      {cart && cart.lines.length > 0 && (
        <>
          <section className="card">
            <h2>Order summary</h2>
            <table>
              <thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Total</th><th></th></tr></thead>
              <tbody>
                {cart.lines.map((l) => (
                  <tr key={l.productId} data-testid="cart-line">
                    <td>{l.imageUrl && <img className="thumb" src={pictureUrl(l.imageUrl)} alt="" />}<Link href={`/shop/${l.productId}`}>{l.name}</Link></td>
                    <td>{money(l.unitPrice)}{l.oldPrice !== null && <span className="muted"> (was {money(l.oldPrice)})</span>}</td>
                    <td>
                      <button className="small" aria-label={`Less ${l.name}`} onClick={() => void change(l.productId, l.quantity - 1)}>-</button>
                      <Quantity line={l} onChange={(quantity) => void change(l.productId, quantity, false)} />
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
            <p><Link href="/shop">Continue shopping</Link></p>
            <p>Subtotal: <b data-testid="subtotal">{money(cart.subtotal)}</b> · {cart.discount > 0 && <>Discount ({cart.coupon}): <b data-testid="discount">-{money(cart.discount)}</b> · </>}Tax (14%): <b data-testid="tax">{money(cart.tax)}</b> · {cart.needsDelivery && <>Delivery: <b data-testid="delivery">{cart.deliveryFee ? money(cart.deliveryFee) : 'free'}</b> · </>}Total: <b data-testid="total">{money(cart.total)}</b></p>
          </section>
          <form className="card" onSubmit={pay}>
            <h2>{cart.needsDelivery ? 'Delivery details' : 'Contact details (optional)'}</h2>
            <p>
              <input placeholder="Full name" autoComplete="name" maxLength={80} value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} required={cart.needsDelivery} />
              <input placeholder="Phone number" autoComplete="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} required={cart.needsDelivery} />
              {cart.needsDelivery && <input placeholder="Delivery address" className="wide" autoComplete="street-address" maxLength={300} value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} required />}
              <input placeholder="Notes for this order" className="wide" maxLength={500} value={customer.notes} onChange={(e) => setCustomer({ ...customer, notes: e.target.value })} />
            </p>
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
            <button type="submit" disabled={paying || cart.unavailable.length > 0}>Pay {money(cart.total)}</button>
            {paying && <span className="muted"> Your payment is being checked...</span>}
            <details><summary>Test payments</summary>
              <p className="muted">No real money moves. Use any future date and any CVC.</p>
              <table><tbody>
                {[['4242 4242 4242 4242', 'succeeds'], ['4000 0000 0000 0002', 'declined'], ['4000 0000 0000 9995', 'not enough money'], ['4000 0000 0000 3220', 'stays pending'], ['4000 0000 0000 5126', 'cancelled'], ['4000 0000 0000 0119', 'no answer in time']].map(([number, result]) => <tr key={number}><td><code>{number}</code></td><td>{result}</td></tr>)}
              </tbody></table>
            </details>
          </form>
        </>
      )}
    </>
  );
}
