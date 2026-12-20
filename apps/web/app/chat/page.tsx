import Link from 'next/link';

// SSG: this overview is the same for every visitor and only changes when the code changes,
// so it is rendered once at build time and served as static HTML.
export const dynamic = 'force-static';

export default function ChatOverview() {
  return (
    <>
      <h1>Chat &amp; Presence</h1>
      <p><span className="tag">SSG</span> Pre-rendered at build time: the content never depends on the user or on live data.</p>
      <section className="card">
        <h2>Chat Service</h2>
        <p>Chat channels, either one per project or free-standing, and their messages. New messages reach every open window through <b>HTTP long polling</b>: the browser asks &quot;anything newer than X?&quot; and the server holds that request open (up to 25 s) until a message arrives.</p>
        <p>Integrates with the <b>Projects Service</b> (houssenii): a channel created with a <code>projectId</code> is named after that project, and the project must exist.</p>
      </section>
      <section className="card">
        <h2>Presence Service</h2>
        <p>Tracks who is online. Every open chat page sends a <b>heartbeat</b> every 20 s; a user counts as online for 60 s after their last heartbeat. Chat uses it to show who is online in a channel.</p>
      </section>
      <section className="card">
        <h2>Pages</h2>
        <ul>
          <li><Link href="/chat/live">Live chat</Link>: CSR + long polling + presence heartbeat</li>
          <li><Link href="/chat/board">Channel board</Link>: SSR, rendered per request with your token</li>
          <li><Link href="/chat/stats">Statistics</Link>: ISR, regenerated at most every 60 seconds</li>
        </ul>
      </section>
    </>
  );
}
