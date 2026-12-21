'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Order = {
  _id: string; receiptNumber: string; status: string; paymentLabel: string; failureReason: string | null; createdAt: string;
  lines: { productId: string; name: string; quantity: number; lineTotal: number }[]; subtotal: number; tax: number; total: number;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [openId, setOpenId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => setOrders(await apiFetch<Order[]>('/shop/orders')), []);
  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    setOpenId(new URLSearchParams(window.location.search).get('id') || '');
    load().catch((e) => setMessage(errorText(e)));
  }, [load]);

  async function refund(event: React.FormEvent, id: string) {
    event.preventDefault();
    try {
      await apiFetch(`/shop/orders/${id}/refund`, { method: 'POST', body: JSON.stringify({ reason }) });
      setReason('');
      setMessage('Your order was refunded.');
      await load();
    } catch (e) { setMessage(errorText(e)); }
  }

  const open = orders.find((o) => o._id === openId);
  return (
    <>
      <h1>My orders</h1>
      {message && <p role="status">{message}</p>}
      {open && (
        <section className="card" data-testid="receipt">
          <h2>{open.status === 'payment_failed' ? 'Payment failed' : 'Order confirmation and receipt'}</h2>
          <p>Receipt <b data-testid="receipt-number">{open.receiptNumber}</b> · {new Date(open.createdAt).toLocaleString()} · <span className="tag" data-testid="order-status">{open.status}</span></p>
          {open.lines.map((l) => <div className="item" key={l.productId}>{l.quantity} x {l.name}: {money(l.lineTotal)}</div>)}
          <p>Subtotal {money(open.subtotal)} · Tax {money(open.tax)} · Total <b data-testid="receipt-total">{money(open.total)}</b> · {open.paymentLabel}</p>
          {open.failureReason && <p>{open.failureReason}</p>}
          <button onClick={() => window.print()}>Print receipt</button>
          {open.status === 'paid' && (
            <form onSubmit={(e) => void refund(e, open._id)}>
              <input placeholder="Refund reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required />
              <button type="submit">Request refund</button>
            </form>
          )}
        </section>
      )}
      <section className="card">
        {orders.map((o) => (
          <div className="item" key={o._id}>
            {o.receiptNumber} · {money(o.total)} · <span className="tag">{o.status}</span>{' '}
            <button className="small" onClick={() => setOpenId(o._id)}>View</button>
          </div>
        ))}
        {!orders.length && <p className="muted">No orders yet. <Link href="/shop">Go to the shop</Link></p>}
      </section>
    </>
  );
}
