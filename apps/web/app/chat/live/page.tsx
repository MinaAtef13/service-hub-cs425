'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, getToken } from '../../../lib/api';

// CSR: everything here depends on the logged-in user and changes every second
// (long polling, heartbeats), so it is rendered and updated in the browser.

type Channel = { _id: string; name: string; projectId: string | null; createdBy: string; messageCount: number };
type Message = { _id: string; channelId: string; senderId: string; body: string; createdAt: string };
type Online = { channelId: string; presenceAvailable: boolean; online: { email: string; lastSeen: string }[] };
type Project = { _id: string; name: string };

const HEARTBEAT_MS = 20_000;
const MONGO_ID = /^[a-f\d]{24}$/i;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Turns `Error: 400 : {"message":[...]}` from apiFetch into the server's readable message. */
function errorText(error: unknown) {
  const text = String(error);
  const json = text.indexOf('{');
  if (json < 0) return text;
  try {
    const message = (JSON.parse(text.slice(json)) as { message?: string | string[] }).message;
    return Array.isArray(message) ? message.join(', ') : message || text;
  } catch {
    return text;
  }
}

/** Adds new messages, skipping ones we already have (our own send + the poll can both deliver it). */
function merge(old: Message[], incoming: Message[]) {
  const seen = new Set(old.map((m) => m._id));
  const added = incoming.filter((m) => !seen.has(m._id));
  return added.length ? [...old, ...added] : old;
}

export default function LiveChat() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [online, setOnline] = useState<Online | null>(null);
  const [pollState, setPollState] = useState('idle');
  const [body, setBody] = useState('');
  const [newName, setNewName] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  // null = the Projects Service could not be reached: fall back to typing the id.
  const [projects, setProjects] = useState<Project[] | null>([]);
  const [note, setNote] = useState('');
  // Shown right under the message box (e.g. the 429 spam-limit message), cleared when typing again.
  const [sendError, setSendError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  const loadChannels = useCallback(async () => {
    const list = await apiFetch<Channel[]>('/chat/channels');
    setChannels(list);
    setActiveId((current) => current || list[0]?._id || '');
  }, []);

  // Login check + channel list.
  useEffect(() => {
    const hasToken = !!getToken();
    setLoggedIn(hasToken);
    if (!hasToken) return;
    loadChannels().catch((e) => setNote(errorText(e)));
    // Projects to link a channel to (teammate's Projects Service, through the gateway).
    apiFetch<Project[]>('/projects').then(setProjects).catch(() => setProjects(null));
  }, [loadChannels]);

  // Presence heartbeat every 20 s while this page is open, and refresh "online in this channel".
  useEffect(() => {
    if (!loggedIn) return;
    let stopped = false;
    const beat = async () => {
      await apiFetch('/presence/heartbeat', { method: 'POST', body: JSON.stringify({}) }).catch(() => undefined);
      if (activeId && !stopped) {
        apiFetch<Online>(`/chat/channels/${activeId}/online`).then((o) => !stopped && setOnline(o)).catch(() => setOnline(null));
      }
    };
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [loggedIn, activeId]);

  // History + the long-polling loop for the selected channel.
  useEffect(() => {
    if (!loggedIn || !activeId) return;
    const abort = new AbortController();
    let mounted = true;
    setMessages([]);

    (async () => {
      let after = new Date(0).toISOString();
      try {
        const history = await apiFetch<Message[]>(`/chat/channels/${activeId}/messages?limit=50`, { signal: abort.signal });
        if (!mounted) return;
        setMessages(history);
        if (history.length) after = history[history.length - 1].createdAt;
      } catch (e) {
        if (mounted) setNote(errorText(e));
      }

      // The real-time loop: each request waits on the server until there is something newer than `after`.
      while (mounted) {
        try {
          setPollState('waiting for messages (request pending)');
          const fresh = await apiFetch<Message[]>(
            `/chat/channels/${activeId}/messages/poll?after=${encodeURIComponent(after)}`,
            { signal: abort.signal },
          );
          if (!mounted) break;
          if (fresh.length) {
            setMessages((old) => merge(old, fresh));
            after = fresh[fresh.length - 1].createdAt;
            setPollState(`received ${fresh.length} message(s)`);
          } else {
            setPollState('timed out after 25 s with no messages, polling again');
          }
        } catch {
          if (!mounted) break;
          setPollState('poll failed, retrying in 2 s');
          await sleep(2000);
        }
      }
    })();

    return () => {
      mounted = false;
      abort.abort();
    };
  }, [loggedIn, activeId]);

  // Braces matter: the effect must return nothing (scrollIntoView can return a Promise in new browsers).
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    try {
      const saved = await apiFetch<Message>(`/chat/channels/${activeId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
      setMessages((old) => merge(old, [saved]));
      setBody('');
      setSendError('');
    } catch (e) {
      // The typed text is kept, so nothing is lost when the message is refused.
      setSendError(errorText(e));
    }
  }

  async function createChannel(event: React.FormEvent) {
    event.preventDefault();
    const projectId = newProjectId.trim();
    if (projectId && !MONGO_ID.test(projectId)) {
      setNote('A project id is 24 characters (0-9, a-f). Leave it empty to create a normal channel.');
      return;
    }
    try {
      const payload = projectId ? { projectId } : { name: newName.trim() };
      const created = await apiFetch<Channel>('/chat/channels', { method: 'POST', body: JSON.stringify(payload) });
      setNewName('');
      setNewProjectId('');
      setNote(`Channel "${created.name}" created.`);
      await loadChannels();
      setActiveId(created._id);
    } catch (e) {
      setNote(errorText(e));
    }
  }

  if (loggedIn === null) return <p>Loading...</p>;
  if (!loggedIn) {
    return (
      <>
        <h1>Live chat</h1>
        <p><span className="tag">CSR + long polling</span> Log in first (top right).</p>
      </>
    );
  }

  const active = channels.find((c) => c._id === activeId);

  return (
    <>
      <h1>Live chat</h1>
      <p>
        <span className="tag">CSR + long polling</span> Poll: <b>{pollState}</b>. Heartbeat every 20 s. {note && <span className="muted">{note}</span>}
      </p>

      {/* Two columns on wide screens; they wrap under each other on narrow ones. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start' }}>
        <aside style={{ flex: '1 1 240px', minWidth: 0 }}>
          <section className="card">
            <h2>Channels</h2>
            {channels.map((c) => (
              <div className="item" key={c._id}>
                <button
                  className="small"
                  style={{ width: '100%', textAlign: 'left', overflowWrap: 'anywhere', background: c._id === activeId ? '#182b49' : undefined }}
                  onClick={() => setActiveId(c._id)}
                >
                  # {c.name} {c.projectId && '(project)'}
                </button>
              </div>
            ))}
            {channels.length === 0 && <p className="muted">No channels yet.</p>}
          </section>
          <form className="card" onSubmit={createChannel}>
            <h2>New channel</h2>
            <input style={{ width: '100%', margin: '.25rem 0' }} placeholder="Name" value={newName} onChange={(e) => setNewName(e.target.value)} disabled={!!newProjectId} />
            <p className="muted" style={{ margin: '.25rem' }}>or link a project (name comes from the Projects Service):</p>
            {projects === null ? (
              // Projects Service unreachable: let the user paste an id instead.
              <input style={{ width: '100%', margin: '.25rem 0' }} placeholder="Project id (24 characters)" value={newProjectId} onChange={(e) => setNewProjectId(e.target.value)} />
            ) : (
              <select style={{ width: '100%', margin: '.25rem 0' }} value={newProjectId} onChange={(e) => setNewProjectId(e.target.value)}>
                <option value="">{projects.length ? 'No project (normal channel)' : 'No projects yet'}</option>
                {projects.map((p) => {
                  const taken = channels.some((c) => c.projectId === p._id);
                  return (
                    <option key={p._id} value={p._id} disabled={taken}>
                      {p.name}{taken ? ' (already has a channel)' : ''}
                    </option>
                  );
                })}
              </select>
            )}
            <button type="submit" disabled={!newName.trim() && !newProjectId.trim()}>Create</button>
          </form>
        </aside>

        <section className="card" style={{ flex: '3 1 360px', minWidth: 0, margin: 0 }}>
          <h2>{active ? `# ${active.name}` : 'Pick a channel'}</h2>
          <p className="muted">
            Online here:{' '}
            {online === null || !online.presenceAvailable
              ? 'presence unavailable'
              : online.online.length
                ? online.online.map((u) => <span key={u.email} className="tag" style={{ marginRight: 4 }}>{u.email}</span>)
                : 'nobody else yet'}
          </p>
          <div style={{ height: 380, overflowY: 'auto', borderTop: '1px solid #e6ecf5' }}>
            {messages.map((m) => (
              <div className="item" key={m._id}>
                <b>{m.senderId}</b> <span className="muted">{new Date(m.createdAt).toLocaleTimeString()}</span>
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
              </div>
            ))}
            {active && messages.length === 0 && <p className="muted">No messages yet. Say hello!</p>}
            <div ref={bottom} />
          </div>
          {active && (
            <form onSubmit={send} style={{ display: 'flex', gap: '.5rem', marginTop: '.5rem' }}>
              <input style={{ flex: 1 }} placeholder="Message" maxLength={1000} value={body} onChange={(e) => { setBody(e.target.value); setSendError(''); }} />
              <button type="submit">Send</button>
            </form>
          )}
          {sendError && <p role="alert" style={{ color: '#b42318', margin: '.5rem 0 0' }}>{sendError}</p>}
        </section>
      </div>
    </>
  );
}
