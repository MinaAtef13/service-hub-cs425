import { serverFetch } from '../../../lib/api';

// ISR: public aggregate counts can be cached and refreshed every 60 seconds.
export const revalidate = 60;

type DocumentStats = { total: number; generatedAt: string };
type ActivityStats = { total: number; byType: Record<string, number>; generatedAt: string };

export default async function DocumentsStats() {
  const [documents, activity] = await Promise.all([
    serverFetch<DocumentStats>('/documents/public/stats', { revalidate: 60 }),
    serverFetch<ActivityStats>('/activity/public/stats', { revalidate: 60 }),
  ]);

  return (
    <>
      <h1>Documents &amp; activity statistics</h1>
      <p><span className="tag">ISR</span> Public counts are cached and revalidated every 60 seconds.</p>
      <div className="grid">
        <section className="card">
          <h2>Documents</h2>
          {documents ? <p className="big">{documents.total}</p> : <p>Documents Service unavailable.</p>}
        </section>
        <section className="card">
          <h2>Activity events</h2>
          {activity ? (
            <>
              <p className="big">{activity.total}</p>
              {Object.entries(activity.byType).map(([type, count]) => <p key={type}>{type}: {count}</p>)}
            </>
          ) : <p>Activity Service unavailable.</p>}
        </section>
      </div>
    </>
  );
}
