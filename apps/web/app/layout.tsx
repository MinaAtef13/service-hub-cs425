import './styles.css';
import Link from 'next/link';
import { MEMBERS } from '../lib/members';
import AuthLink from './auth-link';
import NotificationBell from './notification-bell';

export const metadata = { title: 'ServiceHub', description: 'CS425 service-oriented team collaboration system' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">ServiceHub</Link>
          <nav>
            {MEMBERS.map((m) => (
              <Link key={m.area} href={`/${m.area}`}>{m.title.split(' & ')[0]}</Link>
            ))}
            <Link href="/shop">Shop</Link>
            <Link href="/community">Community</Link>
            <NotificationBell />
            <AuthLink />
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
