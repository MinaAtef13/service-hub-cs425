import Link from 'next/link';
import { serverFetch } from '../../../lib/api';

// SSR: rendered on the server for every request, using the token cookie, so it always shows current data.
export const dynamic = 'force-dynamic';

type Task = { _id: string; title: string; status: string; projectName?: string | null };
type Notice = { _id: string; message: string; source: string; read: boolean; createdAt: string };

export default async function TasksBoard() {
  const [tasks, notices] = await Promise.all([
    serverFetch<Task[]>('/tasks', { auth: true, cache: 'no-store' }),
    serverFetch<Notice[]>('/notifications', { auth: true, cache: 'no-store' }),
  ]);

  if (!tasks) {
    return (
      <>
        <h1>My board</h1>
        <p><span className="tag">SSR</span> Could not load tasks. <Link href="/login">Log in</Link> first, then reload.</p>
      </>
    );
  }

  return (
    <>
      <h1>My board</h1>
      <p><span className="tag">SSR</span> Rendered on the server at {new Date().toISOString()}.</p>
      <section className="card">
        <h2>Tasks ({tasks.length})</h2>
        <table>
          <thead><tr><th>Title</th><th>Status</th><th>Project</th></tr></thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t._id}><td>{t.title}</td><td>{t.status}</td><td>{t.projectName ?? '-'}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2>Notifications ({notices?.length ?? 0})</h2>
        {(notices ?? []).map((n) => (
          <p key={n._id}>
            <span className="tag">{n.source}</span> {n.message} {!n.read && <b>(new)</b>}
          </p>
        ))}
      </section>
    </>
  );
}
