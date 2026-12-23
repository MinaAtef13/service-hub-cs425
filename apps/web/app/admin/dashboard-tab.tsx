'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, errorText, money } from '../../lib/api';

type Counts = Record<string, number>;
type ShopStats = {
  listings: Counts; categories: number; orders: Counts; payments: Counts; revenue: number;
  recentOrders: { _id: string; receiptNumber: string; userId: string; total: number; orderStatus: string; createdAt: string }[];
  popular: { _id: string; name: string; type: string; sold: number; rating: number | null }[];
  recentReviews: { _id: string; listing: string; userId: string; rating: number; body: string; createdAt: string }[];
};

function Numbers({ title, items }: { title: string; items: [string, number | string][] }) {
  return <><h3>{title}</h3><div className="numbers">{items.map(([label, value]) => <div className="card" key={label}><div className="big" data-testid={`number-${label}`}>{value}</div>{label}</div>)}</div></>;
}

/** Every number comes from the databases of the services at the moment of the request. */
export default function DashboardTab() {
  const [users, setUsers] = useState<Counts | null>(null);
  const [shop, setShop] = useState<ShopStats | null>(null);
  const [social, setSocial] = useState<Counts | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    // Each service is asked alone, so one that is down does not hide the others.
    const failed = (name: string) => (e: unknown) => setErrors((all) => [...all, `${name}: ${errorText(e)}`]);
    apiFetch<Counts>('/auth/admin/stats').then(setUsers).catch(failed('Users'));
    apiFetch<ShopStats>('/shop/admin/stats').then(setShop).catch(failed('Shop'));
    apiFetch<Counts>('/social/admin/stats').then(setSocial).catch(failed('Content'));
  }, []);

  return (
    <>
      {errors.map((e) => <p role="alert" key={e}>{e}</p>)}
      {!users && !shop && !social && !errors.length && <p className="muted">Loading...</p>}
      {users && <Numbers title="Users" items={[['Registered users', users.total], ['Active users', users.active], ['Logged in within 30 days', users.recentlyActive], ['Suspended users', users.suspended], ['Administrators', users.admins], ['Content managers', users.contentManagers]]} />}
      {shop && (
        <>
          <Numbers title="Catalogue" items={[['Listings', shop.listings.total], ['Products', shop.listings.products], ['Services', shop.listings.services], ['Drafts', shop.listings.draft], ['Categories', shop.categories]]} />
          <Numbers title="Orders" items={[['Orders', shop.orders.total], ['Pending orders', shop.orders.pending], ['Confirmed orders', shop.orders.confirmed], ['Processing orders', shop.orders.processing], ['Completed orders', shop.orders.completed], ['Cancelled orders', shop.orders.cancelled], ['Failed orders', shop.orders.failed]]} />
          <Numbers title="Payments (sandbox, no real money)" items={[['Payments', shop.payments.total], ['Successful payments', shop.payments.succeeded], ['Pending payments', shop.payments.pending], ['Failed payments', shop.payments.failed], ['Refunded payments', shop.payments.refunded], ['Sum of successful payments', money(shop.revenue)]]} />
        </>
      )}
      {social && <Numbers title="Content" items={[['Published pages', social.published], ['Draft pages', social.drafts], ['Community posts', social.posts], ['Reported posts', social.reportedPosts]]} />}
      {shop && (
        <div className="grid">
          <section className="card"><h3>Recent orders</h3>{shop.recentOrders.map((o) => <div className="item" key={o._id}>{o.receiptNumber} · {money(o.total)} · <span className="tag">{o.orderStatus}</span><br /><span className="muted">{o.userId}, {new Date(o.createdAt).toLocaleString()}</span></div>)}</section>
          <section className="card"><h3>Popular listings</h3>{shop.popular.map((p) => <div className="item" key={p._id}><Link href={`/shop/${p._id}`}>{p.name}</Link>: {p.sold} sold{p.rating && `, ${p.rating} / 5`}</div>)}{!shop.popular.length && <p className="muted">Nothing sold yet.</p>}</section>
          <section className="card"><h3>Recent reviews</h3>{shop.recentReviews.map((r) => <div className="item" key={r._id}>{r.rating} / 5 {r.listing}: {r.body}<br /><span className="muted">{r.userId}</span></div>)}{!shop.recentReviews.length && <p className="muted">No reviews yet.</p>}</section>
        </div>
      )}
    </>
  );
}
