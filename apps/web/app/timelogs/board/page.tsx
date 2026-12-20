import Link from 'next/link';
import { serverFetch } from '../../../lib/api';

export const dynamic = 'force-dynamic';

type Entry = { _id: string; taskTitle: string; startedAt: string; endedAt?: string | null; durationSeconds?: number | null };

export default async function TimelogsBoard() {
  const now = new Date();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const entries = await serverFetch<Entry[]>(`/timelogs?from=${encodeURIComponent(monday.toISOString())}&to=${encodeURIComponent(now.toISOString())}`, { auth: true, cache: 'no-store' });
  const totalSeconds = (entries ?? []).reduce((sum, entry) => sum + (entry.durationSeconds || 0), 0);

  if (!entries) {
    return <><h1>My time board</h1><p><span className="tag">SSR</span> Timelogs unavailable. <Link href="/login">Log in</Link> and reload.</p></>;
  }

  return (
    <>
      <h1>My time board</h1>
      <p><span className="tag">SSR</span> Rendered for this request at {now.toISOString()}; it shows entries from Monday through now.</p>
      <section className="card">
        <p className="big">{(totalSeconds / 3600).toFixed(2)} hours</p>
        <h2>This week's entries ({entries.length})</h2>
        {entries.length === 0 ? <p className="muted">No entries this week.</p> : entries.map((entry) => (
          <div className="item" key={entry._id}>
            <b>{entry.taskTitle}</b>
            <p className="small">{new Date(entry.startedAt).toLocaleString()} - {entry.endedAt ? `${((entry.durationSeconds || 0) / 3600).toFixed(2)} hours` : 'Running'}</p>
          </div>
        ))}
      </section>
    </>
  );
}
