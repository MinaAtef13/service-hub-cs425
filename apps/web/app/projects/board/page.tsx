export const dynamic = 'force-dynamic';

import { Project } from '../api';

async function serverFetch(path: string) {
  const base = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:3000/api';
  try {
    const response = await fetch(`${base}${path}`, { cache: 'no-store' });
    return response.ok ? await response.json() as unknown : null;
  } catch {
    return null;
  }
}

export default async function ProjectsBoardPage() {
  const projects = await serverFetch('/projects') as Project[] | null;

  return (
    <>
      <h1>Project board</h1>
      <section className="card">
        <span className="tag">SSR</span>
        <p>The server fetches the logged-in member&apos;s projects on every request so membership changes are immediate.</p>
      </section>
      {projects ? (
        <section className="grid">
          {projects.map((project) => (
            <div className="item" key={project._id}>
              <b>{project.name}</b>
              <p className="muted">{project.description || 'No description'}</p>
              <p><span className="tag">{project.status}</span> {project.members.length} member(s)</p>
            </div>
          ))}
          {!projects.length && <p className="muted">No projects found.</p>}
        </section>
      ) : (
        <section className="card">The projects service is currently unavailable.</section>
      )}
    </>
  );
}
