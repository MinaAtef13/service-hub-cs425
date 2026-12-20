'use client';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, getToken, sseUrl } from '../../../lib/api';
import { ResultBars } from '../ResultBars';
import type { CloseResult, Poll, PollResults } from '../types';

// CSR: everything here depends on the logged-in user and on live data (an EventSource
// connection), so the page is rendered in the browser.

type StreamState = 'connecting' | 'live' | 'reconnecting' | 'off';

/** Reads the email claim from the JWT payload (display only; the services verify the token). */
function emailFromToken(token: string): string {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.email ?? '';
  } catch {
    return '';
  }
}

export default function LivePolls() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [me, setMe] = useState('');
  const [polls, setPolls] = useState<Poll[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [results, setResults] = useState<PollResults | null>(null);
  const [stream, setStream] = useState<StreamState>('off');
  const [lastEvent, setLastEvent] = useState('');
  const [myVote, setMyVote] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [closed, setClosed] = useState<CloseResult | null>(null);

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [projectId, setProjectId] = useState('');

  const selected = polls.find((p) => p._id === selectedId) ?? null;

  const loadPolls = useCallback(async () => {
    const list = await apiFetch<Poll[]>('/polls');
    setPolls(list);
    return list;
  }, []);

  // First load: token check, poll list, ?pollId= from a notification link.
  useEffect(() => {
    const token = getToken();
    setLoggedIn(Boolean(token));
    if (!token) return;
    setMe(emailFromToken(token));
    const wanted = new URLSearchParams(window.location.search).get('pollId');
    loadPolls()
      .then((list) => setSelectedId(wanted && list.some((p) => p._id === wanted) ? wanted : list[0]?._id ?? ''))
      .catch((e) => setMessage(String(e)));
  }, [loadPolls]);

  // Real-time feature: one EventSource per selected poll, closed when the selection changes.
  useEffect(() => {
    if (!selectedId) return;
    setResults(null);
    setClosed(null);
    setStream('connecting');
    const source = new EventSource(sseUrl(`/votes/stream/${selectedId}`));
    source.onopen = () => setStream('live');
    source.onerror = () => setStream('reconnecting'); // EventSource retries by itself
    source.addEventListener('results', (event) => {
      setResults(JSON.parse((event as MessageEvent).data) as PollResults);
      setLastEvent(new Date().toLocaleTimeString());
    });
    source.addEventListener('ping', () => setLastEvent(new Date().toLocaleTimeString()));
    apiFetch<{ pollId: string; optionId: string }[]>('/votes/mine')
      .then((ballots) => setMyVote(ballots.find((b) => b.pollId === selectedId)?.optionId ?? null))
      .catch(() => setMyVote(null));
    return () => {
      source.close();
      setStream('off');
    };
  }, [selectedId]);

  async function createPoll(event: React.FormEvent) {
    event.preventDefault();
    try {
      const poll = await apiFetch<Poll>('/polls', {
        method: 'POST',
        body: JSON.stringify({ question, options: options.filter((o) => o.trim()), ...(projectId.trim() ? { projectId: projectId.trim() } : {}) }),
      });
      setQuestion('');
      setOptions(['', '']);
      setProjectId('');
      await loadPolls();
      setSelectedId(poll._id);
      setMessage('Poll created. Share this page: everyone who opens it sees the results live.');
    } catch (e) {
      setMessage(String(e));
    }
  }

  async function vote(optionId: string) {
    try {
      await apiFetch('/votes', { method: 'POST', body: JSON.stringify({ pollId: selectedId, optionId }) });
      setMyVote(optionId);
      setMessage('Vote saved. Every open window receives the new tally over SSE.');
    } catch (e) {
      setMessage(String(e));
    }
  }

  async function closePoll() {
    try {
      const result = await apiFetch<CloseResult>(`/polls/${selectedId}/close`, { method: 'PATCH' });
      setClosed(result);
      setPolls((list) => list.map((p) => (p._id === result.poll._id ? result.poll : p)));
      setMessage(
        `Closed. Winner: ${result.winner.text}. ` +
          (result.notified ? 'A notification was sent to the creator.' : 'The Notifications Service was unavailable, so no notice was sent.'),
      );
    } catch (e) {
      setMessage(String(e));
    }
  }

  if (loggedIn === false) {
    return (
      <>
        <h1>Live polls</h1>
        <p><span className="tag">CSR + SSE</span> Log in first (top right), then come back to this page.</p>
      </>
    );
  }

  return (
    <>
      <h1>Live polls</h1>
      <p>
        <span className="tag">CSR + SSE</span> Rendered in the browser because it needs your token and a live connection.
        Stream: <b>{stream}</b>{lastEvent && <span className="muted"> (last event {lastEvent})</span>}. {me && <span className="muted">You are {me}.</span>}
      </p>
      {message && <p className="card" style={{ padding: '.7rem 1rem' }}>{message}</p>}

      <div className="grid">
        <form className="card" onSubmit={createPoll}>
          <h2>New poll</h2>
          <input style={{ width: '97%' }} placeholder="Question (max 200 characters)" maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} required />
          {options.map((value, index) => (
            <div key={index} style={{ display: 'flex', alignItems: 'center' }}>
              <input
                style={{ flex: 1 }}
                placeholder={`Option ${index + 1}`}
                maxLength={100}
                value={value}
                onChange={(e) => setOptions((list) => list.map((o, i) => (i === index ? e.target.value : o)))}
                required={index < 2}
              />
              {options.length > 2 && (
                <button type="button" className="small" onClick={() => setOptions((list) => list.filter((_, i) => i !== index))}>✕</button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button type="button" className="small" onClick={() => setOptions((list) => [...list, ''])}>+ option</button>
          )}
          <input style={{ width: '97%' }} placeholder="Project id (optional)" value={projectId} onChange={(e) => setProjectId(e.target.value)} />
          <div><button type="submit">Create poll</button></div>
        </form>

        <section className="card">
          <h2>Polls ({polls.length})</h2>
          {polls.length === 0 && <p className="muted">No polls yet.</p>}
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>
            {polls.map((p) => (
              <div className="item" key={p._id} onClick={() => setSelectedId(p._id)} style={{ cursor: 'pointer', fontWeight: p._id === selectedId ? 'bold' : undefined }}>
                {p.question} <span className="tag">{p.status}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {selected && (
        <section className="card">
          <h2>{selected.question}</h2>
          <p className="muted">
            By {selected.createdBy} · {selected.status === 'open' ? 'open' : `closed ${selected.closedAt ? new Date(selected.closedAt).toLocaleString() : ''}`}
            {selected.projectId && ` · project ${selected.projectId}`} · {results?.totalVotes ?? 0} vote{results?.totalVotes === 1 ? '' : 's'}
          </p>
          <ResultBars options={selected.options} totals={results?.totals ?? {}} highlight={closed?.winner.optionIds ?? []} />

          {selected.status === 'open' && (
            <div style={{ marginTop: '1rem' }}>
              {myVote ? (
                <p>You voted for <b>{selected.options.find((o) => o.id === myVote)?.text}</b>.</p>
              ) : (
                <p>
                  Vote:{' '}
                  {selected.options.map((o) => (
                    <button key={o.id} className="small" onClick={() => vote(o.id)}>{o.text}</button>
                  ))}
                </p>
              )}
              {selected.createdBy === me && <button onClick={closePoll} style={{ background: '#c0392b' }}>Close poll</button>}
            </div>
          )}
        </section>
      )}
    </>
  );
}
