import Link from 'next/link';
import { MEMBERS } from '../lib/members';
import HomeHighlights from './home-highlights';

// SSG: the team overview is generated once at build time.
export const dynamic = 'force-static';

export default function Home() {
  return (
    <>
      <h1>ServiceHub</h1>
      <p>Services, products and team work in one place.</p>
      <HomeHighlights />
      <h2>Team work</h2>
      <p>Delivered through independently deployable NestJS microservices behind one API Gateway.</p>
      <p><Link href="/login">Log in</Link> first; every area below uses the same token.</p>
      <div className="grid">
        {MEMBERS.map((m) => (
          <section className="card" key={m.area}>
            <h2><Link href={`/${m.area}`}>{m.title}</Link></h2>
            <p>Services: {m.services.map((s) => <code key={s}>{s}</code>)}</p>
            <p><span className="tag">{m.realtime}</span></p>
            <p className="muted">
              <Link href={`/${m.area}`}>SSG</Link> · <Link href={`/${m.area}/live`}>CSR</Link> ·{' '}
              <Link href={`/${m.area}/board`}>SSR</Link> · <Link href={`/${m.area}/stats`}>ISR</Link>
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
