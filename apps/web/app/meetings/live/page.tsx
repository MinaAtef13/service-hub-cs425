'use client';

import { useEffect, useState } from 'react';
import { apiFetch, getToken } from '../../../lib/api';

type Meeting = {
  _id: string;
  title: string;
  startsAt: string;
  durationMinutes: number;
  attendees: string[];
  status: string;
};

type Subscription = {
  _id: string;
  url: string;
  events: string[];
  secret?: string;
};

type Delivery = {
  _id: string;
  event: string;
  attempt: number;
  statusCode?: number | null;
  ok: boolean;
  error?: string | null;
  createdAt: string;
};

type InboxEntry = {
  _id: string;
  event: string;
  payload: Record<string, unknown>;
  signatureValid: boolean;
  receivedAt: string;
};

export default function LiveMeetings() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [inbox, setInbox] = useState<InboxEntry[]>([]);
  const [message, setMessage] = useState('');
  const [hasToken, setHasToken] = useState(false);
  const [secret, setSecret] = useState('');
  const [title, setTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [attendees, setAttendees] = useState('');
  const [projectId, setProjectId] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  async function loadData() {
    const results = await Promise.allSettled([
      apiFetch<Meeting[]>('/meetings'),
      apiFetch<Subscription[]>('/webhooks/subscriptions'),
      apiFetch<Delivery[]>('/webhooks/deliveries?limit=50'),
      apiFetch<InboxEntry[]>('/webhooks/inbox'),
    ]);
    const [meetingResult, subscriptionResult, deliveryResult, inboxResult] =
      results;
    if (meetingResult.status === 'fulfilled') setMeetings(meetingResult.value);
    if (subscriptionResult.status === 'fulfilled') {
      setSubscriptions(subscriptionResult.value);
    }
    if (deliveryResult.status === 'fulfilled') {
      setDeliveries(deliveryResult.value);
    }
    if (inboxResult.status === 'fulfilled') setInbox(inboxResult.value);

    const failures = results.filter(
      (result): result is PromiseRejectedResult =>
        result.status === 'rejected',
    );
    if (failures.length) {
      setMessage(
        `Could not refresh ${failures.length} section(s): ${String(failures[0].reason)}`,
      );
    } else {
      setMessage('Data refreshed.');
    }
  }

  useEffect(() => {
    const token = getToken();
    setHasToken(Boolean(token));
    if (!token) {
      setMessage('Log in first (top right).');
      return;
    }
    loadData();
  }, []);

  async function schedule(event: React.FormEvent) {
    event.preventDefault();
    try {
      await apiFetch('/meetings', {
        method: 'POST',
        body: JSON.stringify({
          title,
          startsAt: new Date(startsAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          attendees: attendees
            .split(',')
            .map((email) => email.trim())
            .filter(Boolean),
          ...(projectId ? { projectId } : {}),
        }),
      });
      setTitle('');
      setStartsAt('');
      setAttendees('');
      setMessage('Meeting scheduled. Webhook and notification attempts are complete.');
      await loadData();
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function cancel(id: string) {
    try {
      await apiFetch(`/meetings/${id}/cancel`, { method: 'PATCH' });
      setMessage('Meeting cancelled.');
      await loadData();
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function subscribe(url: string) {
    try {
      const result = await apiFetch<Subscription>('/webhooks/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          url,
          events: ['meeting.scheduled', 'meeting.cancelled'],
        }),
      });
      setSecret(result.secret ?? '');
      setMessage('Subscription created. Save the secret once.');
      await loadData();
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function unsubscribe(id: string) {
    try {
      await apiFetch(`/webhooks/subscriptions/${id}`, { method: 'DELETE' });
      setMessage('Subscription removed.');
      await loadData();
    } catch (error) {
      setMessage(String(error));
    }
  }

  return (
    <>
      <h1>Live meetings &amp; webhooks</h1>
      <p>
        <span className="tag">CSR + Webhooks</span> {message}
      </p>
      {!hasToken ? (
        <section className="card">
          <h2>Log in first</h2>
          <p>Saved login data is required to call the protected APIs.</p>
        </section>
      ) : (
        <>
          <form className="card" onSubmit={schedule}>
            <h2>Schedule a meeting</h2>
            <input
              placeholder="Meeting title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              required
            />
            <input
              type="number"
              min="5"
              max="480"
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
              required
            />
            <input
              placeholder="Attendee emails, comma separated"
              value={attendees}
              onChange={(event) => setAttendees(event.target.value)}
              required
            />
            <input
              placeholder="Project id (optional)"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
            />
            <button type="submit">Schedule</button>
          </form>

          <section className="card">
            <h2>Subscriptions</h2>
            <button
              type="button"
              onClick={() =>
                subscribe(
                  'http://localhost:3018/webhooks/public/inbox/pending',
                )
              }
            >
              Subscribe built-in inbox
            </button>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                subscribe(customUrl);
              }}
            >
              <input
                placeholder="Custom webhook URL"
                value={customUrl}
                onChange={(event) => setCustomUrl(event.target.value)}
                required
              />
              <button type="submit">Subscribe URL</button>
            </form>
            {secret && (
              <p>
                Secret (shown once): <code>{secret}</code>
              </p>
            )}
            {subscriptions.map((subscription) => (
              <div className="item" key={subscription._id}>
                <b>{subscription.url}</b>
                <p className="muted">{subscription.events.join(', ')}</p>
                <button
                  type="button"
                  className="small"
                  onClick={() => unsubscribe(subscription._id)}
                >
                  Remove
                </button>
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Meetings</h2>
            {meetings.map((meeting) => (
              <div className="item" key={meeting._id}>
                <b>{meeting.title}</b>
                <p className="muted">
                  {new Date(meeting.startsAt).toLocaleString()} ·{' '}
                  {meeting.durationMinutes} minutes · {meeting.status}
                </p>
                {meeting.status === 'scheduled' && (
                  <button
                    type="button"
                    className="small"
                    onClick={() => cancel(meeting._id)}
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Delivery log</h2>
            <button type="button" onClick={loadData}>Refresh now</button>
            {deliveries.map((delivery) => (
              <div className="item" key={delivery._id}>
                <b>{delivery.event}</b> · attempt {delivery.attempt} ·{' '}
                {delivery.ok ? 'ok' : 'failed'} · status{' '}
                {delivery.statusCode ?? 'timeout'}
                {delivery.error && <p className="muted">{delivery.error}</p>}
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Built-in inbox</h2>
            {inbox.map((entry) => (
              <div className="item" key={entry._id}>
                <b>{entry.event}</b>{' '}
                <span className="muted">
                  signature {entry.signatureValid ? 'valid' : 'invalid'}
                </span>
                <pre>{JSON.stringify(entry.payload, null, 2)}</pre>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
