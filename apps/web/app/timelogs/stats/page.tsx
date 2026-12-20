import { serverFetch } from '../../../lib/api';

export const revalidate = 60;

type Stats = { totalHours: number; entries: number; activeTimers: number; generatedAt: string };
type LatestReport = { totalHours: number; byUser: { userId: string; hours: number }[]; byTask: { taskId: string; taskTitle: string; hours: number }[]; createdAt: string };

export default async function TimelogsStats() {
  const [stats, latest] = await Promise.all([
    serverFetch<Stats>('/timelogs/public/stats', { revalidate: 60 }),
    serverFetch<LatestReport>('/reports/public/latest', { revalidate: 60 }),
  ]);
  return (
    <>
      <h1>Time statistics</h1>
      <p><span className="tag">ISR</span> Revalidated every 60 seconds because totals are useful but do not need real-time updates.</p>
      <div className="grid">
        <section className="card">
          <h2>Timelogs</h2>
          {stats ? <><p className="big">{stats.totalHours} hours</p><p>{stats.entries} entries</p><p>{stats.activeTimers} active timers</p></> : <p>Timelogs unavailable.</p>}
        </section>
        <section className="card">
          <h2>Latest report</h2>
          {latest ? <><p className="big">{latest.totalHours} hours</p>{latest.byTask.map((item) => <p key={item.taskId}>{item.taskTitle}: {item.hours}h</p>)}</> : <p>No report available.</p>}
        </section>
      </div>
    </>
  );
}
