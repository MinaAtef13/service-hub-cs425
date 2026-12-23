'use client';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { apiFetch, getToken } from '../../../lib/api';

// CSR: rendered in the browser, needs the user's token and a live WebSocket connection.
type Task = { _id: string; title: string; status: string; ownerId: string; projectName?: string | null };
const STATUSES = ['todo', 'doing', 'done'];

export default function LiveTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [message, setMessage] = useState('');
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setMessage('Log in first (top right).');
      return;
    }
    apiFetch<Task[]>('/tasks').then(setTasks).catch((e) => setMessage(String(e)));

    const socketUrl = process.env.NEXT_PUBLIC_TASKS_SOCKET_URL || 'http://localhost:3002';
    const socket = io(socketUrl, { transports: ['websocket', 'polling'], auth: { token: getToken() } });
    socket.on('connect', () => setConnected(true));
    socket.on('connect_error', () => setConnected(false));
    socket.on('disconnect', () => setConnected(false));
    socket.on('task.created', (task: Task) => setTasks((old) => [task, ...old.filter((t) => t._id !== task._id)]));
    socket.on('task.updated', (changed: Task) => setTasks((old) => old.map((t) => (t._id === changed._id ? changed : t))));
    return () => {
      socket.disconnect();
    };
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    try {
      await apiFetch('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, ownerId: 'demo-member', ...(projectId ? { projectId } : {}) }),
      });
      setTitle('');
      setMessage('Created. Every open tab receives it over the WebSocket.');
    } catch (e) {
      setMessage(String(e));
    }
  }

  async function move(task: Task, status: string) {
    await apiFetch(`/tasks/${task._id}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch((e) => setMessage(String(e)));
  }

  return (
    <>
      <h1>Live task board</h1>
      <p>
        <span className="tag">CSR + WebSockets</span> Socket: <b>{connected ? 'connected' : 'disconnected'}</b>. {message}
      </p>
      <form className="card" onSubmit={create}>
        <input placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <input placeholder="Project id (optional)" value={projectId} onChange={(e) => setProjectId(e.target.value)} />
        <button type="submit">Create task</button>
      </form>
      <div className="columns">
        {STATUSES.map((status) => (
          <section className="card" key={status}>
            <h2>{status}</h2>
            {tasks.filter((t) => t.status === status).map((t) => (
              <div className="item" key={t._id}>
                <b>{t.title}</b> {t.projectName && <span className="muted">({t.projectName})</span>}
                <div>
                  {STATUSES.filter((s) => s !== status).map((s) => (
                    <button key={s} className="small" onClick={() => move(t, s)}>{s}</button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
