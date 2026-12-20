import Link from 'next/link';
import { serverFetch } from '../../../lib/api';
import type { Project } from '../api';

// SSR: rendered for every request with the token cookie, because the list is private to the team.
export const dynamic = 'force-dynamic';

export default async function ProjectsBoardPage() {
  const projects = await serverFetch<Project[]>('/projects', { auth: true, cache: 'no-store' });

  return (
    <>
      <h1>Project board</h1>
      <section className="card">
        <span className="tag">SSR</span>
        <p>The server fetches the team&apos;s projects on every request with the visitor&apos;s login, so changes are visible immediately.</p>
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
        <section className="card">Could not load projects. <Link href="/login">Log in</Link> first, then reload.</section>
      )}
    </>
  );
}
