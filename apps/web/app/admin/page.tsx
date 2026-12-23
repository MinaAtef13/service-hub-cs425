'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isStaff } from '../../lib/api';
import { useSession } from '../use-session';
import CategoriesTab from './categories-tab';
import ContentTab from './content-tab';
import DashboardTab from './dashboard-tab';
import ListingsTab from './listings-tab';
import ModerationTab from './moderation-tab';
import OrdersTab from './orders-tab';
import PaymentsTab from './payments-tab';
import UsersTab from './users-tab';

const TABS = {
  dashboard: { label: 'Dashboard', roles: ['admin'], View: DashboardTab },
  users: { label: 'Users', roles: ['admin'], View: UsersTab },
  listings: { label: 'Listings', roles: ['admin'], View: ListingsTab },
  categories: { label: 'Categories', roles: ['admin'], View: CategoriesTab },
  orders: { label: 'Orders', roles: ['admin'], View: OrdersTab },
  payments: { label: 'Payments', roles: ['admin'], View: PaymentsTab },
  content: { label: 'Content', roles: ['admin', 'content_manager'], View: ContentTab },
  moderation: { label: 'Moderation', roles: ['admin', 'content_manager'], View: ModerationTab },
};
type Tab = keyof typeof TABS;

export default function AdminPage() {
  const { ready, role } = useSession();
  const [chosen, setChosen] = useState<Tab | null>(null);
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && Object.hasOwn(TABS, tab)) setChosen(tab as Tab);
  }, []);

  if (!ready) return <h1>Administration</h1>;
  if (!isStaff(role)) return <><h1>Administration</h1><p role="alert">You are not allowed to see this page.</p><p><Link href="/login">Log in</Link> with an administrator account.</p></>;

  const allowed = (Object.keys(TABS) as Tab[]).filter((t) => TABS[t].roles.includes(role));
  const tab = chosen && allowed.includes(chosen) ? chosen : allowed[0];
  const { label, View } = TABS[tab];
  return (
    <>
      <h1>Administration</h1>
      <div className="tabs" role="tablist" aria-label="Administration">
        {allowed.map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} className={t === tab ? '' : 'secondary'} onClick={() => { setChosen(t); window.history.replaceState(null, '', `/admin?tab=${t}`); }}>{TABS[t].label}</button>
        ))}
      </div>
      <section role="tabpanel" aria-label={label}><h2>{label}</h2><View /></section>
    </>
  );
}
