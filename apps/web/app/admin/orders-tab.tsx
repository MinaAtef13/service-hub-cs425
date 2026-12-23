'use client';

import { useState } from 'react';
import { money } from '../../lib/api';
import Pager from '../pager';
import { useList } from './use-list';

type Order = { _id: string; receiptNumber: string; userId: string; lines: { productId: string; name: string; quantity: number }[]; total: number; status: string; orderStatus: string; customer: { name: string; phone: string; address: string; notes: string } | null; demo: boolean; createdAt: string };
/** The same steps that the shop service allows. */
const NEXT: Record<string, [status: string, label: string][]> = {
  pending: [['cancelled', 'Cancel']], confirmed: [['processing', 'Start processing'], ['cancelled', 'Cancel']], processing: [['completed', 'Complete'], ['cancelled', 'Cancel']],
};

export default function OrdersTab() {
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [query, setQuery] = useState('');
  const { result, message, load, act } = useList<Order>(`/shop/admin/orders?${query}`);

  function change(order: Order, orderStatus: string) {
    if (orderStatus === 'cancelled' && !window.confirm(`Cancel order ${order.receiptNumber}? A paid order is refunded.`)) return;
    void act(`/shop/admin/orders/${order._id}`, 'PATCH', { orderStatus }, `Order ${order.receiptNumber} is now ${orderStatus}.`);
  }

  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setQuery(new URLSearchParams(Object.entries({ q, orderStatus: state }).filter(([, v]) => v)).toString()); }}>
        <input placeholder="Receipt number or email" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Order status" value={state} onChange={(e) => setState(e.target.value)}><option value="">Every status</option>{['pending', 'confirmed', 'processing', 'completed', 'cancelled', 'failed'].map((s) => <option key={s}>{s}</option>)}</select>
        <button type="submit">Find orders</button>
      </form>
      {message && <p role="status">{message}</p>}
      <div className="card scroll">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {result?.items.map((o) => (
              <tr key={o._id} data-testid="order">
                <td>{o.receiptNumber}{o.demo && <span className="tag">sample</span>}<br /><span className="muted">{new Date(o.createdAt).toLocaleString()}</span></td>
                <td>{o.customer?.name && <>{o.customer.name}, {o.customer.phone}<br />{o.customer.address}<br /></>}<span className="muted">{o.userId}</span>{o.customer?.notes && <><br />{o.customer.notes}</>}</td>
                <td>{o.lines.map((l) => <div key={l.productId}>{l.quantity} x {l.name}</div>)}</td><td>{money(o.total)}</td><td>{o.status}</td><td><span className="tag">{o.orderStatus}</span></td>
                <td>{(NEXT[o.orderStatus] ?? []).map(([status, label]) => <button key={status} className={status === 'cancelled' ? 'small danger' : 'small'} onClick={() => change(o, status)}>{label}</button>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {result && !result.total && <p className="muted">No orders found.</p>}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
