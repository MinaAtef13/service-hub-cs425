import Link from 'next/link';
import { serverFetch } from '../../lib/api';
import type { PublicPoll } from './types';

// SSG: the description of the area and the list of open polls are fetched once, at build time.
// The page is plain HTML on the CDN, so it loads instantly and needs no login.
export const dynamic = 'force-static';

export default async function PollsOverview() {
  const openPolls = await serverFetch<PublicPoll[]>('/polls/public/open', { cache: 'force-cache' });

  return (
    <>
      <h1>Polls &amp; Votes</h1>
      <p>
        <span className="tag">SSG</span> Pre-rendered at build time ({new Date().toISOString()}). Chosen because this overview only changes
        when the site is deployed again.
      </p>

      <div className="grid">
        <section className="card">
          <h2>Polls Service</h2>
          <p>Team polls: a question with 2 to 6 options, an optional project and an <b>open / closed</b> status.</p>
          <p>When a poll is closed it asks the Votes Service for the final tally, picks the winner and notifies the creator through the
            <b> Notifications Service</b>.</p>
        </section>
        <section className="card">
          <h2>Votes Service</h2>
          <p>Stores ballots, one per user per poll, and counts the results.</p>
          <p>Streams the live results to the browser with <b>Server-Sent Events</b> (<code>/votes/stream/:pollId</code>).</p>
        </section>
      </div>

      <section className="card">
        <h2>Open polls at build time</h2>
        {openPolls === null && <p className="muted">The polls service was not reachable when this page was built.</p>}
        {openPolls?.length === 0 && <p className="muted">No open polls yet. Create one on the live page.</p>}
        {openPolls?.map((poll) => (
          <div className="item" key={poll._id}>
            <b>{poll.question}</b>{' '}
            <span className="muted">({poll.options.map((o) => o.text).join(' · ')})</span>{' '}
            <Link href={`/polls/live?pollId=${poll._id}`} className="tag">vote</Link>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Pages</h2>
        <ul>
          <li><Link href="/polls/live">Live polls</Link>: CSR + Server-Sent Events. Create, vote and watch the bars move.</li>
          <li><Link href="/polls/board">My polls</Link>: SSR, rendered per request with your token.</li>
          <li><Link href="/polls/stats">Statistics</Link>: ISR, regenerated at most every 60 seconds.</li>
        </ul>
      </section>
    </>
  );
}
