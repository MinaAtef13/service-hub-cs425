import Link from 'next/link';
import { serverFetch } from '../../../lib/api';
import type { Ballot, Poll } from '../types';

// SSR: rendered on the server for every request with the token cookie, because the content is
// personal (my polls, my votes) and must always be current.
export const dynamic = 'force-dynamic';

export default async function PollsBoard() {
  const [myPolls, myBallots, allPolls] = await Promise.all([
    serverFetch<Poll[]>('/polls?mine=true', { auth: true, cache: 'no-store' }),
    serverFetch<Ballot[]>('/votes/mine', { auth: true, cache: 'no-store' }),
    serverFetch<Poll[]>('/polls', { auth: true, cache: 'no-store' }),
  ]);

  if (!myPolls) {
    return (
      <>
        <h1>My polls</h1>
        <p><span className="tag">SSR</span> Could not load your polls. <Link href="/login">Log in</Link> first, then reload.</p>
      </>
    );
  }

  const pollsById = new Map((allPolls ?? []).map((p) => [p._id, p]));
  const optionText = (poll: Poll | undefined, optionId: string) => poll?.options.find((o) => o.id === optionId)?.text ?? optionId;

  return (
    <>
      <h1>My polls</h1>
      <p><span className="tag">SSR</span> Rendered on the server at {new Date().toISOString()} with your token.</p>

      <section className="card">
        <h2>Polls I created ({myPolls.length})</h2>
        {myPolls.length === 0 ? (
          <p className="muted">You have not created a poll yet. <Link href="/polls/live">Create one</Link>.</p>
        ) : (
          <table>
            <thead><tr><th>Question</th><th>Options</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {myPolls.map((p) => (
                <tr key={p._id}>
                  <td><Link href={`/polls/live?pollId=${p._id}`}>{p.question}</Link></td>
                  <td>{p.options.length}</td>
                  <td><span className="tag">{p.status}</span></td>
                  <td className="muted">{new Date(p.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>Polls I voted in ({myBallots?.length ?? 0})</h2>
        {myBallots === null && <p className="muted">Votes Service unavailable.</p>}
        {myBallots?.length === 0 && <p className="muted">No votes yet.</p>}
        {myBallots && myBallots.length > 0 && (
          <table>
            <thead><tr><th>Question</th><th>My answer</th><th>Status</th><th>Voted</th></tr></thead>
            <tbody>
              {myBallots.map((b) => {
                const poll = pollsById.get(b.pollId);
                return (
                  <tr key={b._id}>
                    <td><Link href={`/polls/live?pollId=${b.pollId}`}>{poll?.question ?? b.pollId}</Link></td>
                    <td>{optionText(poll, b.optionId)}</td>
                    <td>{poll ? <span className="tag">{poll.status}</span> : '-'}</td>
                    <td className="muted">{new Date(b.createdAt).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
