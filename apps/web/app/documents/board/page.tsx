import Link from 'next/link';
import { serverFetch } from '../../../lib/api';

// SSR: request-time rendering uses the user's token and avoids caching private documents.
export const dynamic = 'force-dynamic';

type DocumentRow = {
  _id: string;
  title: string;
  projectId?: string | null;
  authorId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export default async function DocumentsBoard() {
  const documents = await serverFetch<DocumentRow[]>('/documents', { auth: true, cache: 'no-store' });

  if (!documents) {
    return (
      <>
        <h1>Document board</h1>
        <p><span className="tag">SSR</span> Could not load documents. <Link href="/login">Log in</Link> first, then reload.</p>
      </>
    );
  }

  return (
    <>
      <h1>Document board</h1>
      <p><span className="tag">SSR</span> Rendered per request so it can use your token and current document versions.</p>
      <section className="card">
        <h2>Documents ({documents.length})</h2>
        {documents.length ? (
          <table>
            <thead><tr><th>Title</th><th>Version</th><th>Project</th><th>Author</th><th>Updated</th></tr></thead>
            <tbody>
              {documents.map((document) => (
                <tr key={document._id}>
                  <td>{document.title}</td>
                  <td>{document.version}</td>
                  <td>{document.projectId ?? '-'}</td>
                  <td>{document.authorId}</td>
                  <td>{new Date(document.updatedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">No documents yet. Create one on the <Link href="/documents/live">live workspace</Link>.</p>}
      </section>
    </>
  );
}
