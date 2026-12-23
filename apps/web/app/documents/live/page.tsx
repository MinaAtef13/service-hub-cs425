'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getToken, errorText } from '../../../lib/api';

type DocumentSummary = { _id: string; title: string; projectId?: string | null; version: number };
type ActivityItem = { _id: string; type: string; actorId: string; summary: string; link?: string | null; createdAt: string };

export default function LiveDocuments() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [ready, setReady] = useState(false);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [events, setEvents] = useState<ActivityItem[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [projectId, setProjectId] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState('');
  const [editingVersion, setEditingVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [feedError, setFeedError] = useState('');

  useEffect(() => {
    const token = getToken();
    setLoggedIn(Boolean(token));
    setReady(true);
    if (!token) return;

    let active = true;
    let newest = new Date(Date.now() - 1000).toISOString();
    let timer: ReturnType<typeof setInterval> | undefined;
    let polling = false;

    const mergeEvents = (incoming: ActivityItem[]) => {
      setEvents((current) => {
        const unique = new Map(current.map((event) => [event._id, event]));
        for (const event of incoming) unique.set(event._id, event);
        return Array.from(unique.values())
          .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
          .slice(0, 50);
      });
    };

    const refreshDocuments = async () => {
      try {
        const result = await apiFetch<DocumentSummary[]>('/documents');
        if (active) setDocuments(result);
      } catch (error) {
        if (active) setMessage(errorText(error));
      }
    };

    const poll = async () => {
      if (!active || polling || document.visibilityState !== 'visible') return;
      polling = true;
      try {
        const since = new Date(Date.parse(newest) - 1000).toISOString();
        const result = await apiFetch<ActivityItem[]>(`/activity?since=${encodeURIComponent(since)}`);
        if (!active) return;
        mergeEvents(result);
        if (result.some((event) => event.type.startsWith('document.'))) void refreshDocuments();
        for (const event of result) {
          if (event.createdAt > newest) newest = event.createdAt;
        }
        setCheckedAt(new Date().toLocaleTimeString());
        setFeedError('');
      } catch (error) {
        if (active) setFeedError(errorText(error));
      } finally {
        polling = false;
      }
    };

    const startPolling = () => {
      if (!active || timer || document.visibilityState !== 'visible') return;
      void poll();
      timer = setInterval(() => void poll(), 5000);
    };

    const stopPolling = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stopPolling();
      else startPolling();
    };

    const loadEvents = async () => {
      const startedAt = new Date().toISOString();
      try {
        const result = await apiFetch<ActivityItem[]>('/activity');
        if (!active) return;
        mergeEvents(result);
        newest = result.reduce((latest, event) => event.createdAt > latest ? event.createdAt : latest, startedAt);
        setCheckedAt(new Date().toLocaleTimeString());
      } catch (error) {
        if (active) setMessage(errorText(error));
      } finally {
        startPolling();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    void refreshDocuments();
    void loadEvents();

    return () => {
      active = false;
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (editingId) {
        await apiFetch(`/documents/${editingId}`, { method: 'PATCH', body: JSON.stringify({ title, content, version: editingVersion }) });
      } else {
        await apiFetch('/documents', {
          method: 'POST',
          body: JSON.stringify({ title, content, ...(projectId ? { projectId } : {}) }),
        });
      }
      setTitle('');
      setContent('');
      setProjectId('');
      setEditingId(null);
      setMessage('Document saved. Its activity event will appear in the live feed.');
      const refreshed = await apiFetch<DocumentSummary[]>('/documents');
      setDocuments(refreshed);
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/documents/${id}`, { method: 'DELETE' });
      setDocuments((current) => current.filter((document) => document._id !== id));
      if (editingId === id) {
        setEditingId(null);
        setTitle('');
        setContent('');
      }
      setMessage('Document deleted.');
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  if (!ready) return <p>Checking login...</p>;
  if (!loggedIn) {
    return <><h1>Live documents</h1><p><span className="tag">CSR</span> Log in first to create documents and view the protected activity feed.</p></>;
  }

  return (
    <>
      <h1>Live documents</h1>
      <p><span className="tag">CSR</span> Browser-rendered editing with HTTP short polling every 5 s. Last checked: {checkedAt || 'not yet'}.</p>
      <form className="card" onSubmit={save}>
        <h2>{editingId ? 'Edit document' : 'Create document'}</h2>
        <input placeholder="Document title" maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} required />
        {!editingId && <input placeholder="Project id (optional)" value={projectId} onChange={(event) => setProjectId(event.target.value)} />}
        <textarea
          placeholder="Markdown content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          required
          rows={6}
          style={{ display: 'block', width: '100%', maxWidth: 700, padding: '.6rem', margin: '.5rem 0', border: '1px solid #abb8ca', borderRadius: 6 }}
        />
        <button type="submit">{editingId ? 'Save changes' : 'Create document'}</button>
        {editingId && <button type="button" className="small" onClick={() => { setEditingId(null); setTitle(''); setContent(''); }}>Cancel edit</button>}
      </form>

      <section className="card">
        <h2>Documents ({documents.length})</h2>
        {documents.map((item) => (
          <div className="item" key={item._id}>
            <b>{item.title}</b> <span className="muted">v{item.version}</span>
            <button className="small" onClick={async () => {
              try {
                const full = await apiFetch<DocumentSummary & { content: string }>(`/documents/${item._id}`);
                setEditingId(item._id);
                setEditingVersion(full.version);
                setTitle(full.title);
                setContent(full.content);
              } catch (error) {
                setMessage(errorText(error));
              }
            }}>Edit</button>
            <button className="small" onClick={() => void remove(item._id)}>Delete</button>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Activity feed <span className="tag">polling every 5 s</span></h2>
        <p className="muted">Polling pauses while this tab is hidden and resumes when it becomes visible.</p>
        {events.map((item) => (
          <div className="item" key={item._id}>
            <span className="tag">{item.type}</span> {item.summary}
            <p className="small muted">{item.actorId} · {new Date(item.createdAt).toLocaleTimeString()}</p>
            {item.link?.startsWith('/') && !item.link.startsWith('//') && <a href={item.link}>Open related page</a>}
          </div>
        ))}
        {!events.length && <p className="muted">No activity yet. Create or edit a document to add an event.</p>}
      </section>
      {message && <p role="status">{message}</p>}
      {feedError && <p role="alert">{feedError}</p>}
    </>
  );
}
