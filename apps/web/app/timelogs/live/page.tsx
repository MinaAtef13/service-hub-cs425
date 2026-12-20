'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getToken } from '../../../lib/api';

type Task = { _id: string; title: string };
type ActiveTimer = { userId: string; taskId: string; taskTitle: string; startedAt: string; elapsedSeconds: number };

export default function LiveTimelogs() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskId, setTaskId] = useState('');
  const [note, setNote] = useState('');
  const [active, setActive] = useState<ActiveTimer[]>([]);
  const [message, setMessage] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');

  useEffect(() => {
    if (!getToken()) {
      setMessage('Log in first.');
      return;
    }

    apiFetch<Task[]>('/tasks').then((items) => {
      setTasks(items);
      if (items[0]) setTaskId(items[0]._id);
    }).catch((error) => setMessage(String(error)));

    let inFlight = false;
    const poll = async () => {
      if (document.hidden || inFlight) return;
      inFlight = true;
      try {
        const timers = await apiFetch<ActiveTimer[]>('/timelogs/active');
        setActive(timers);
        setUpdatedAt(new Date().toLocaleTimeString());
      } catch (error) {
        setMessage(String(error));
      } finally {
        inFlight = false;
      }
    };
    poll();
    const pollTimer = window.setInterval(poll, 5000);
    const tickTimer = window.setInterval(() => {
      setActive((timers) => timers.map((timer) => ({ ...timer, elapsedSeconds: timer.elapsedSeconds + 1 })));
    }, 1000);
    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(tickTimer);
    };
  }, []);

  async function start() {
    try {
      await apiFetch('/timelogs/start', { method: 'POST', body: JSON.stringify({ taskId, note }) });
      setNote('');
      setMessage('Timer started.');
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function stop() {
    try {
      await apiFetch('/timelogs/stop', { method: 'POST', body: '{}' });
      setMessage('Timer stopped.');
    } catch (error) {
      setMessage(String(error));
    }
  }

  function duration(seconds: number) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;
    return `${hours}h ${minutes}m ${remainder}s`;
  }

  return (
    <>
      <h1>Live time tracking</h1>
      <p><span className="tag">CSR + short polling</span> Updates every 5 seconds while this tab is visible.</p>
      {!getToken() ? <p className="card">Log in first.</p> : (
        <>
          <section className="card">
            <h2>My timer</h2>
            <select value={taskId} onChange={(event) => setTaskId(event.target.value)}>
              {tasks.map((task) => <option key={task._id} value={task._id}>{task.title}</option>)}
            </select>
            <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional note" />
            <button onClick={start}>Start</button>
            <button onClick={stop}>Stop</button>
            {message && <p className="muted">{message}</p>}
          </section>
          <section className="card">
            <h2>Who is working now</h2>
            <p className="small">Polling every 5 s{updatedAt ? ` - last updated ${updatedAt}` : ''}</p>
            {active.length === 0 ? <p className="muted">Nobody has a running timer.</p> : active.map((timer) => (
              <div className="item" key={`${timer.userId}-${timer.taskId}`}>
                <b>{timer.userId}</b> - {timer.taskTitle} <span className="tag">{duration(timer.elapsedSeconds)}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
