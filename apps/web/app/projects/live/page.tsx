'use client';

import { useEffect, useState } from 'react';
import { apiFetch, Comment, getToken, Project, sseUrl } from '../api';

export default function ProjectsLivePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!getToken()) {
      setMessage('Log in first');
      return;
    }
    apiFetch('/projects')
      .then(async (response) => response.ok ? response.json() as Promise<Project[]> : [])
      .then((items) => {
        setProjects(items);
        if (items.length) setProjectId(items[0]._id);
      })
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    if (!projectId || !getToken()) return;
    apiFetch(`/comments?projectId=${encodeURIComponent(projectId)}`)
      .then(async (response) => response.ok ? response.json() as Promise<Comment[]> : [])
      .then(setComments)
      .catch(() => setComments([]));

    const source = new EventSource(sseUrl(`/comments/stream?projectId=${encodeURIComponent(projectId)}`));
    source.addEventListener('comment.created', (event) => {
      const comment = JSON.parse((event as MessageEvent).data) as Comment;
      setComments((old) => old.some((item) => item._id === comment._id) ? old : [...old, comment]);
    });
    return () => source.close();
  }, [projectId]);

  async function postComment() {
    if (!projectId || !body.trim()) return;
    const response = await apiFetch('/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, body: body.trim() }),
    });
    if (!response.ok) {
      setMessage('Could not post comment.');
      return;
    }
    setBody('');
  }

  return (
    <>
      <h1>Live project comments</h1>
      <p><span className="tag">CSR + SSE</span> {message || 'Comments update live as they are created.'}</p>
      {!getToken() ? (
        <section className="card">Log in first</section>
      ) : (
        <section className="card">
          <label>Project&nbsp;
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
            </select>
          </label>
          <div>
            {comments.map((comment) => (
              <div className="item" key={comment._id}>
                <b>{comment.authorId}</b>
                <p>{comment.body}</p>
              </div>
            ))}
            {!comments.length && <p className="muted">No comments yet.</p>}
          </div>
          <input
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Write a comment"
            aria-label="Comment"
          />
          <button onClick={postComment}>Post comment</button>
        </section>
      )}
    </>
  );
}
