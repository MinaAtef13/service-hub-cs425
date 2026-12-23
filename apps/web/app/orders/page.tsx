'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorText, getToken, money } from '../../lib/api';

type Order = {
  _id: string; receiptNumber: string; status: string; orderStatus: string; deliveryFee?: number; customer?: { name: string; phone: string; address: string; notes: string } | null; refundReason: string | null; paymentLabel: string; failureReason: string | null; createdAt: string;
  lines: { productId: string; name: string; quantity: number; lineTotal: number }[]; subtotal: number; discount?: number; coupon?: string | null; tax: number; total: number;
};

type Payment = { _id: string; reference: string; receiptNumber: string; label: string; amount: number; status: string; reason: string | null; demo: boolean; createdAt: string };

const STEPS = ['pending', 'confirmed', 'processing', 'completed'];

/** Where the order is on its way. A cancelled or failed order has no way left. */
function Progress({ status }: { status: string }) {
  if (!STEPS.includes(status)) return <p>Order: <span className="tag" data-testid="order-state">{status}</span></p>;
  return <ol className="steps" aria-label="Order status">{STEPS.map((s) => <li key={s} className={STEPS.indexOf(s) <= STEPS.indexOf(status) ? 'done' : ''} aria-current={s === status ? 'step' : undefined} data-testid={s === status ? 'order-state' : undefined}>{s}</li>)}</ol>;
}

/** The orders as a CSV file inside a link. Quotes are doubled, as CSV requires. */
const csvLink = (orders: Order[]) => {
  const rows = [['Receipt', 'Date', 'Status', 'Items', 'Total'], ...orders.map((o) => [
    o.receiptNumber, o.createdAt, o.status, o.lines.map((l) => `${l.quantity} x ${l.name}`).join('; '), (o.total / 100).toFixed(2),
  ])];
  return `data:text/csv;charset=utf-8,${encodeURIComponent(rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\r\n'))}`;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [openId, setOpenId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [newOrders, newPayments] = await Promise.all([apiFetch<Order[]>('/shop/orders'), apiFetch<Payment[]>('/shop/payments')]);
    setOrders(newOrders);
    setPayments(newPayments);
  }, []);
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

  async function act(path: string, done: string) {
    try {
      await apiFetch(`/shop/orders/${openId}/${path}`, { method: 'POST' });
      setMessage(done);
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
          <h2>{{ payment_failed: 'Payment failed', payment_pending: 'Waiting for the payment', payment_cancelled: 'Payment cancelled' }[open.status] ?? 'Order confirmation and receipt'}</h2>
          <p>Receipt <b data-testid="receipt-number">{open.receiptNumber}</b> · {new Date(open.createdAt).toLocaleString()} · <span className="tag" data-testid="order-status">{open.status}</span></p>
          <Progress status={open.orderStatus} />
          {open.lines.map((l) => <div className="item" key={l.productId}>{l.quantity} x {l.name}: {money(l.lineTotal)}</div>)}
          <p>Subtotal {money(open.subtotal)} {open.discount ? `· Discount -${money(open.discount)} (${open.coupon}) ` : ''}· Tax {money(open.tax)} {open.deliveryFee ? `· Delivery ${money(open.deliveryFee)} ` : ''}· Total <b data-testid="receipt-total">{money(open.total)}</b> · {open.paymentLabel}</p>
          {open.failureReason && <p>{open.failureReason}</p>}
          {open.customer && <p className="muted">{[open.customer.name, open.customer.phone, open.customer.address, open.customer.notes].filter(Boolean).join(' · ')}</p>}
          <button onClick={() => window.print()}>Print receipt</button>
          {open.status === 'payment_pending' && <button onClick={() => void act('verify-payment', 'The payment was checked.')}>Check payment</button>}
          {['pending', 'confirmed'].includes(open.orderStatus) && <button className="danger" onClick={() => { if (window.confirm('Cancel this order?')) void act('cancel', 'Your order was cancelled.'); }}>Cancel order</button>}
          {open.status === 'paid' && (
            <form onSubmit={(e) => void refund(e, open._id)}>
              <input placeholder="Refund reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required />
              <button type="submit">Request refund</button>
            </form>
          )}
        </section>
      )}
      {orders.length > 0 && <p><a data-testid="csv" download="servicehub-orders.csv" href={csvLink(orders)}>Download orders (CSV)</a></p>}
      <section className="card">
        {orders.map((o) => (
          <div className="item" key={o._id}>
            {o.receiptNumber} · {new Date(o.createdAt).toLocaleDateString()} · {money(o.total)} · <span className="tag">{o.status}</span> <span className="tag">{o.orderStatus}</span>{' '}
            <button className="small" onClick={() => setOpenId(o._id)}>View</button>
          </div>
        ))}
        {!orders.length && <p className="muted">No orders yet. <Link href="/shop">Go to the shop</Link></p>}
      </section>
      {payments.length > 0 && (
        <section className="card" data-testid="payments">
          <h2>My payments</h2>
          <table>
            <thead><tr><th>Date</th><th>Order</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>{payments.map((p) => <tr key={p._id}><td>{new Date(p.createdAt).toLocaleDateString()}</td><td>{p.receiptNumber}{p.demo && <span className="tag">sample</span>}</td><td>{p.label}</td><td>{money(p.amount)}</td><td title={p.reason ?? undefined}>{p.status}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  );
}
