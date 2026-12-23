'use client';

import { useState } from 'react';
import { money } from '../../lib/api';
import Pager from '../pager';
import { useList } from './use-list';

type Payment = { _id: string; reference: string; receiptNumber: string; userId: string; provider: string; label: string; amount: number; status: string; reason: string | null; demo: boolean; createdAt: string };

export default function PaymentsTab() {
  const [status, setStatus] = useState('');
  const { result, message, load } = useList<Payment>(`/shop/admin/payments${status && `?status=${status}`}`);
  return (
    <>
      <p>All payments are made in the sandbox. No real money moves, and no card numbers are saved.</p>
      <select aria-label="Payment status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Every status</option>{['succeeded', 'pending', 'failed', 'cancelled', 'refunded'].map((s) => <option key={s}>{s}</option>)}</select>
      {message && <p role="status">{message}</p>}
      <div className="card scroll">
        <table>
          <thead><tr><th>Payment</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Reason</th></tr></thead>
          <tbody>
            {result?.items.map((p) => (
              <tr key={p._id} data-testid="payment"><td>{p.reference}{p.demo && <span className="tag">sample</span>}<br /><span className="muted">{new Date(p.createdAt).toLocaleString()}</span></td><td>{p.userId}</td><td>{p.label} ({p.provider})</td><td>{money(p.amount)}</td><td><span className="tag">{p.status}</span></td><td>{p.reason}</td></tr>
            ))}
          </tbody>
        </table>
        {result && !result.total && <p className="muted">No payments found.</p>}
      </div>
      {result && <Pager page={result.page} pages={result.pages} onPage={(p) => void load(p)} />}
    </>
  );
}
