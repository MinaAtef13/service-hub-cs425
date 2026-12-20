export const dynamic = 'force-static';

export default function ProjectsPage() {
  return (
    <>
      <h1>Projects and comments</h1>
      <section className="card">
        <span className="tag">SSG</span>
        <p>This overview is generated at build time because the product description and links rarely change.</p>
        <h2>Projects service</h2>
        <p>Owns project records, owners, members, status, and public project statistics.</p>
        <h2>Comments service</h2>
        <p>Owns project comments and streams new comments to browsers with Server-Sent Events.</p>
      </section>
      <section className="grid">
        <a className="item" href="/projects/live"><b>Live comments</b><span className="small muted">CSR</span></a>
        <a className="item" href="/projects/board"><b>My projects</b><span className="small muted">SSR</span></a>
        <a className="item" href="/projects/stats"><b>Project statistics</b><span className="small muted">ISR</span></a>
      </section>
    </>
  );
}
