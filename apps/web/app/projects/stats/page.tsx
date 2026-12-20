export const revalidate = 60;

async function serverFetch(path: string) {
  const base = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:3000/api';
  try {
    const response = await fetch(`${base}${path}`, { next: { revalidate: 60 } });
    return response.ok ? await response.json() as unknown : null;
  } catch {
    return null;
  }
}

export default async function ProjectsStatsPage() {
  const [projectStats, commentStats] = await Promise.all([
    serverFetch('/projects/public/stats'),
    serverFetch('/comments/public/stats'),
  ]) as [any, any];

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
