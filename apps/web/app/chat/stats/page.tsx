import { serverFetch } from '../../../lib/api';

// ISR: totals do not need to be live to the second. The page is cached and regenerated
// in the background at most once every 60 seconds, so it is fast and cheap to serve.
export const revalidate = 60;

type ChatStats = { channels: number; projectChannels: number; messages: number; messagesLast24h: number; senders: number; generatedAt: string };
type PresenceStats = { online: number; knownUsers: number; onlineWindowSeconds: number; generatedAt: string };

export default async function ChatStatsPage() {
  const [chat, presence] = await Promise.all([
    serverFetch<ChatStats>('/chat/public/stats', { revalidate: 60 }),
    serverFetch<PresenceStats>('/presence/public/stats', { revalidate: 60 }),
  ]);

  return (
    <>
      <h1>Chat statistics</h1>
      <p><span className="tag">ISR</span> Page generated at {new Date().toISOString()}; regenerated at most every 60 seconds.</p>
      <div className="grid">
        <section className="card">
          <h2>Chat</h2>
          {chat ? (
            <>
              <p className="big">{chat.messages}</p>
              <p>messages in total, {chat.messagesLast24h} in the last 24 h</p>
              <p>Channels: {chat.channels} ({chat.projectChannels} linked to a project)</p>
              <p>People who have written: {chat.senders}</p>
              <p className="muted">Data from {chat.generatedAt}</p>
            </>
          ) : <p>Chat Service unavailable.</p>}
        </section>
        <section className="card">
          <h2>Presence</h2>
          {presence ? (
            <>
              <p className="big">{presence.online}</p>
              <p>online now (heartbeat in the last {presence.onlineWindowSeconds} s)</p>
              <p>Users seen at least once: {presence.knownUsers}</p>
              <p className="muted">Data from {presence.generatedAt}</p>
            </>
          ) : <p>Presence Service unavailable.</p>}
        </section>
      </div>
    </>
  );
}
