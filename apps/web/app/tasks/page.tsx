import Link from 'next/link';

// SSG: this overview never changes between deployments, so it is pre-rendered once at build time.
export const dynamic = 'force-static';

export default function TasksOverview() {
  return (
    <>
      <h1>Tasks &amp; Notifications</h1>
      <p><span className="tag">SSG</span> Pre-rendered at build time.</p>
      <section className="card">
        <h2>Tasks Service</h2>
        <p>Owns work items (title, status, owner, optional project). Every create or update is broadcast over <b>WebSockets</b> (Socket.IO) as <code>task.created</code> / <code>task.updated</code>.</p>
        <p>Integrates with the <b>Projects Service</b>: a task created with a <code>projectId</code> is checked against that project.</p>
      </section>
      <section className="card">
        <h2>Notifications Service</h2>
        <p>The team inbox. Other members&apos; services post notices here (new comment, meeting scheduled, poll closed, ...).</p>
      </section>
      <section className="card">
        <h2>Pages</h2>
        <ul>
          <li><Link href="/tasks/live">Live board</Link>: CSR + WebSockets</li>
          <li><Link href="/tasks/board">My board</Link>: SSR, rendered per request with your token</li>
          <li><Link href="/tasks/stats">Statistics</Link>: ISR, regenerated every 30 seconds</li>
        </ul>
      </section>
    </>
  );
}
