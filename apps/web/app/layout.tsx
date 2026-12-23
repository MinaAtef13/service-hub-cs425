import './styles.css';
import Link from 'next/link';
import { MEMBERS } from '../lib/members';
import AdminLink from './admin-link';
import AuthLink from './auth-link';
import NotificationBell from './notification-bell';
import ThemeToggle from './theme-toggle';

export const metadata = { title: 'ServiceHub', description: 'CS425 service-oriented team collaboration system' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Runs before the first paint, so a dark page does not flash white. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('servicehub_theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}" }} />
        <header>
          <Link href="/" className="brand">ServiceHub</Link>
          <nav>
            {MEMBERS.map((m) => (
              <Link key={m.area} href={`/${m.area}`}>{m.title.split(' & ')[0]}</Link>
            ))}
            <Link href="/shop">Shop</Link>
            <Link href="/cart">Cart</Link>
            <Link href="/community">Community</Link>
            <Link href="/news">News</Link>
            <AdminLink />
            <NotificationBell />
            <ThemeToggle />
            <AuthLink />
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
