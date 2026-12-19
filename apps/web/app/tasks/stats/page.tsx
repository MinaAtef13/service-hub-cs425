import { serverFetch } from '../../../lib/api';

// ISR: statistics do not need to be live; the page is cached and regenerated at most every 30 seconds.
export const revalidate = 30;

type TaskStats = { total: number; byStatus: Record<string, number>; generatedAt: string };
type NoticeStats = { total: number; unread: number; bySource: Record<string, number>; generatedAt: string };

export default async function TasksStats() {
  const [tasks, notices] = await Promise.all([
    serverFetch<TaskStats>('/tasks/public/stats', { revalidate: 30 }),
    serverFetch<NoticeStats>('/notifications/public/stats', { revalidate: 30 }),
  ]);

  return (
    <>
      <h1>Statistics</h1>
      <p><span className="tag">ISR</span> Page generated at {new Date().toISOString()}; revalidated every 30 seconds.</p>
      <div className="grid">
        <section className="card">
          <h2>Tasks</h2>
          {tasks ? (
            <>
              <p className="big">{tasks.total}</p>
              {Object.entries(tasks.byStatus).map(([status, count]) => <p key={status}>{status}: {count}</p>)}
            </>
          ) : <p>Tasks Service unavailable.</p>}
        </section>
        <section className="card">
          <h2>Notifications</h2>
          {notices ? (
            <>
              <p className="big">{notices.total}</p>
              <p>Unread: {notices.unread}</p>
              {Object.entries(notices.bySource).map(([source, count]) => <p key={source}>{source}: {count}</p>)}
            </>
          ) : <p>Notifications Service unavailable.</p>}
        </section>
      </div>
    </>
  );
}
