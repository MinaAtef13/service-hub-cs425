import Link from 'next/link';

// SSG: this overview is stable, so it can be prepared once at build time.
export const dynamic = 'force-static';

export default function DocumentsOverview() {
  return (
    <>
      <h1>Documents &amp; Activity</h1>
      <p><span className="tag">SSG</span> This guide is pre-rendered at build time because its links and feature description rarely change.</p>
      <section className="card">
        <h2>Documents Service</h2>
        <p>Stores markdown documents attached to projects, tracks their authors, and increments a version each time content is edited.</p>
      </section>
      <section className="card">
        <h2>Activity Service</h2>
        <p>Combines document events with task changes. The live feed uses HTTP short polling every five seconds rather than holding a request open.</p>
      </section>
      <section className="card">
        <h2>Pages</h2>
        <ul>
          <li><Link href="/documents/live">Live workspace</Link>: CSR document editing and the short-polled feed</li>
          <li><Link href="/documents/board">Document board</Link>: SSR list rendered with the signed-in user&apos;s token</li>
          <li><Link href="/documents/stats">Statistics</Link>: ISR public counts revalidated every 60 seconds</li>
        </ul>
      </section>
    </>
  );
}
