import { serverFetch } from '../../../lib/api';
import type { PollStats, VoteStats } from '../types';

// ISR: totals do not need to be live to the second. The page is cached as static HTML and
// regenerated in the background at most every 60 seconds, so it is fast and still fresh.
export const revalidate = 60;

export default async function PollsStats() {
  const [polls, votes] = await Promise.all([
    serverFetch<PollStats>('/polls/public/stats', { revalidate: 60 }),
    serverFetch<VoteStats>('/votes/public/stats', { revalidate: 60 }),
  ]);

  return (
    <>
      <h1>Poll statistics</h1>
      <p><span className="tag">ISR</span> Page generated at {new Date().toISOString()}; regenerated at most every 60 seconds.</p>
      <div className="grid">
        <section className="card">
          <h2>Polls</h2>
          {polls ? (
            <>
              <p className="big">{polls.total}</p>
              <p>Open: {polls.open}</p>
              <p>Closed: {polls.closed}</p>
              <p className="muted">Data from {polls.generatedAt}</p>
            </>
          ) : <p>Polls Service unavailable.</p>}
        </section>
        <section className="card">
          <h2>Votes</h2>
          {votes ? (
            <>
              <p className="big">{votes.totalBallots}</p>
              <p>Polls with votes: {votes.pollsWithVotes}</p>
              <p>Different voters: {votes.distinctVoters}</p>
              <p className="muted">Data from {votes.generatedAt}</p>
            </>
          ) : <p>Votes Service unavailable.</p>}
        </section>
      </div>
    </>
  );
}
