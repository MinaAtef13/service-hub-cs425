import Link from 'next/link';
import { serverFetch } from '../../../lib/api';

// SSR: the channel list is private (needs the token cookie) and should be current on every visit,
// so it is rendered on the server for each request.
export const dynamic = 'force-dynamic';

type Channel = {
  _id: string;
  name: string;
  projectId: string | null;
  createdBy: string;
  messageCount: number;
  lastMessage: { body: string; senderId: string; createdAt: string } | null;
};
type Online = { email: string; lastSeen: string };

export default async function ChatBoard() {
  const [channels, online] = await Promise.all([
    serverFetch<Channel[]>('/chat/channels', { auth: true, cache: 'no-store' }),
    serverFetch<Online[]>('/presence/online', { auth: true, cache: 'no-store' }),
  ]);

  if (!channels) {
    return (
      <>
        <h1>Channel board</h1>
        <p><span className="tag">SSR</span> Could not load channels. <Link href="/login">Log in</Link> first, then reload (or the Chat Service is not running).</p>
      </>
    );
  }

  return (
    <>
      <h1>Channel board</h1>
      <p><span className="tag">SSR</span> Rendered on the server at {new Date().toISOString()} with your token.</p>
      <section className="card">
        <h2>Channels ({channels.length})</h2>
        <table>
          <thead><tr><th>Channel</th><th>Type</th><th>Messages</th><th>Last message</th></tr></thead>
          <tbody>
            {channels.map((c) => (
              <tr key={c._id}>
                <td><b>{c.name}</b><div className="muted">by {c.createdBy}</div></td>
                <td>{c.projectId ? <span className="tag">project</span> : <span className="tag">free</span>}</td>
                <td>{c.messageCount}</td>
                <td>
                  {c.lastMessage ? (
                    <>
                      {c.lastMessage.body.length > 80 ? `${c.lastMessage.body.slice(0, 80)}...` : c.lastMessage.body}
                      <div className="muted">{c.lastMessage.senderId}, {new Date(c.lastMessage.createdAt).toLocaleString()}</div>
                    </>
                  ) : <span className="muted">no messages yet</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {channels.length === 0 && <p className="muted">No channels yet. Create one on the <Link href="/chat/live">live chat</Link> page.</p>}
      </section>
      <section className="card">
        <h2>Online now ({online?.length ?? 0})</h2>
        {online === null ? <p className="muted">Presence Service unavailable.</p> : online.map((u) => <span key={u.email} className="tag" style={{ marginRight: 6 }}>{u.email}</span>)}
      </section>
    </>
  );
}
