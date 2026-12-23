'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, emailFromToken, errorText, getToken, readAsDataUrl } from '../../lib/api';

type Post = { _id: string; authorId: string; body: string; image: string | null; likes: string[]; comments: { _id: string; authorId: string; body: string }[] };
type Person = { id: string; email: string };
type Friends = { friends: Person[]; incoming: Person[]; outgoing: Person[] };

export default function CommunityPage() {
  const [me, setMe] = useState('');
  const [posts, setPosts] = useState<Post[]>([]);
  const [people, setPeople] = useState<Friends>({ friends: [], incoming: [], outgoing: [] });
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [fileKey, setFileKey] = useState(0);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [friendEmail, setFriendEmail] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async (text = '') => {
    const [newPosts, newPeople] = await Promise.all([apiFetch<Post[]>(`/social/posts?q=${encodeURIComponent(text)}`), apiFetch<Friends>('/social/friends')]);
    setPosts(newPosts);
    setPeople(newPeople);
  }, []);
  useEffect(() => {
    if (!getToken()) return setMessage('Log in first.');
    setMe(emailFromToken(getToken()));
    load().catch((e) => setMessage(errorText(e)));
  }, [load]);

  /** Sends one change, then reloads the page data. Returns whether it worked. */
  async function act(path: string, method: string, payload?: object, done = '') {
    try {
      await apiFetch(`/social${path}`, { method, body: payload && JSON.stringify(payload) });
      setMessage(done);
      await load(q);
      return true;
    } catch (e) {
      setMessage(errorText(e));
      return false;
    }
  }

  async function showAuthor(email: string) {
    try {
      setPosts(await apiFetch<Post[]>(`/social/posts?author=${encodeURIComponent(email)}`));
      setMessage(`Posts of ${email}. Press "Search posts" to see all posts again.`);
    } catch (e) { setMessage(errorText(e)); }
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!(await act('/posts', 'POST', { body, ...(image ? { image } : {}) }, 'Post published.'))) return;
    setBody('');
    setImage('');
    setFileKey((k) => k + 1); // clears the file input
  }

  return (
    <>
      <h1>Community</h1>
      {message && <p role="status">{message}</p>}
      {me && (
        <>
          <section className="card">
            <h2>Friends</h2>
            <form onSubmit={async (e) => { e.preventDefault(); if (await act('/friends', 'POST', { email: friendEmail }, 'Friend request sent.')) setFriendEmail(''); }}>
              <input type="email" placeholder="Friend's email" value={friendEmail} onChange={(e) => setFriendEmail(e.target.value)} required />
              <button type="submit">Send request</button>
            </form>
            {people.incoming.map((p) => (
              <div className="item" key={p.id} data-testid="incoming">{p.email} wants to connect{' '}
                <button className="small" onClick={() => void act(`/friends/${p.id}/accept`, 'POST')}>Accept</button>
                <button className="small" onClick={() => void act(`/friends/${p.id}`, 'DELETE')}>Reject</button>
              </div>
            ))}
            {people.outgoing.map((p) => <div className="item" key={p.id} data-testid="outgoing">{p.email} <span className="muted">pending</span></div>)}
            {people.friends.map((p) => <div className="item" key={p.id} data-testid="friend">{p.email} <span className="tag">friend</span>{' '}
              <button className="small" onClick={() => void act(`/friends/${p.id}`, 'DELETE', undefined, 'Friend removed.')}>Remove friend</button></div>)}
          </section>
          <form className="card" onSubmit={publish}>
            <h2>New post</h2>
            <input placeholder="What is new?" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} required />
            <input key={fileKey} type="file" data-testid="post-file" accept="image/png,image/jpeg,image/gif"
              onChange={async (e) => { const file = e.target.files?.[0]; setImage(file ? await readAsDataUrl(file) : ''); }} />
            <button type="submit">Publish</button>
          </form>
          <form className="card" onSubmit={(e) => { e.preventDefault(); load(q).catch((error) => setMessage(errorText(error))); }}>
            <input placeholder="Search posts" maxLength={100} value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit">Search posts</button>
          </form>
          {posts.map((p) => (
            <section className="card" key={p._id} data-testid="post">
              <button type="button" className="link" title="Show all posts of this user" onClick={() => void showAuthor(p.authorId)}><b>{p.authorId}</b></button>
              {editing?.id === p._id ? (
                <form onSubmit={async (e) => { e.preventDefault(); if (await act(`/posts/${p._id}`, 'PATCH', { body: editing.body }, 'Post updated.')) setEditing(null); }}>
                  <input aria-label="Edit post" maxLength={2000} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} required />
                  <button type="submit" className="small">Save post</button>
                  <button type="button" className="small" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.body}</p>}
              {p.image && <p><img src={p.image} alt="Attached to the post" style={{ maxWidth: '100%', maxHeight: 320 }} /></p>}
              <button className="small" data-testid="like" onClick={() => void act(`/posts/${p._id}/like`, 'POST')}>{p.likes.includes(me) ? 'Unlike' : 'Like'} ({p.likes.length})</button>
              {p.authorId === me && <button className="small" onClick={() => setEditing({ id: p._id, body: p.body })}>Edit</button>}
              {p.authorId === me && <button className="small" onClick={() => void act(`/posts/${p._id}`, 'DELETE', undefined, 'Post deleted.')}>Delete</button>}
              {p.authorId !== me && <button className="small secondary" onClick={() => { const reason = window.prompt('Why should our team look at this post?'); if (reason?.trim()) void act(`/posts/${p._id}/report`, 'POST', { reason }, 'Thank you. Our team will look at it.'); }}>Report</button>}
              {p.comments.map((c) => <div className="item" key={c._id} data-testid="comment"><b>{c.authorId}</b> {c.body}{' '}
                {(c.authorId === me || p.authorId === me) && <button className="small" onClick={() => void act(`/posts/${p._id}/comments/${c._id}`, 'DELETE')}>Delete comment</button>}</div>)}
              <form onSubmit={async (e) => { e.preventDefault(); if (await act(`/posts/${p._id}/comments`, 'POST', { body: comments[p._id] })) setComments({ ...comments, [p._id]: '' }); }}>
                <input placeholder="Write a comment" maxLength={500} value={comments[p._id] || ''} onChange={(e) => setComments({ ...comments, [p._id]: e.target.value })} required />
                <button type="submit" className="small">Comment</button>
              </form>
            </section>
          ))}
        </>
      )}
    </>
  );
}
