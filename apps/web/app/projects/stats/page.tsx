import { serverFetch } from '../../../lib/api';

export const revalidate = 60;

type ProjectStats = { total: number; active: number; archived: number };
type CommentStats = { total: number };

export default async function ProjectsStatsPage() {
  const [projectStats, commentStats] = await Promise.all([
    serverFetch<ProjectStats>('/projects/public/stats', { revalidate: 60 }),
    serverFetch<CommentStats>('/comments/public/stats', { revalidate: 60 }),
  ]);

  return (
    <>
      <h1>Projects and comments statistics</h1>
      <section className="card">
        <span className="tag">ISR</span>
        <p>Public counts are revalidated every 60 seconds because they are useful but do not need to change on every request.</p>
      </section>
      <section className="columns">
        <div className="card"><span className="big">{projectStats?.total ?? '-'}</span><p className="muted">Projects</p></div>
        <div className="card"><span className="big">{projectStats?.active ?? '-'}</span><p className="muted">Active</p></div>
        <div className="card"><span className="big">{commentStats?.total ?? '-'}</span><p className="muted">Comments</p></div>
      </section>
      {!projectStats && <p className="muted">Project statistics are unavailable.</p>}
      {!commentStats && <p className="muted">Comment statistics are unavailable.</p>}
    </>
  );
}
