import { serverFetch } from '../../../lib/api';

export const revalidate = 60;

type MeetingStats = {
  upcoming: number;
  cancelled: number;
  generatedAt: string;
};

type WebhookStats = {
  subscriptions: number;
  deliveries: number;
  inbox: number;
  generatedAt: string;
};

export default async function MeetingsStats() {
  const [meetings, webhooks] = await Promise.all([
    serverFetch<MeetingStats>('/meetings/public/stats', {
      revalidate: 60,
    }),
    serverFetch<WebhookStats>('/webhooks/public/stats', {
      revalidate: 60,
    }),
  ]);

  return (
    <>
      <h1>Meetings statistics</h1>
      <p>
        <span className="tag">ISR</span> Page generated at{' '}
        {new Date().toISOString()}; revalidated every 60 seconds.
      </p>
      <div className="grid">
        <section className="card">
          <h2>Meetings</h2>
          {meetings ? (
            <>
              <p className="big">{meetings.upcoming}</p>
              <p>Upcoming meetings</p>
              <p>Cancelled: {meetings.cancelled}</p>
            </>
          ) : (
            <p>Meetings Service unavailable.</p>
          )}
        </section>
        <section className="card">
          <h2>Webhooks</h2>
          {webhooks ? (
            <>
              <p className="big">{webhooks.subscriptions}</p>
              <p>Active subscriptions</p>
              <p>Deliveries: {webhooks.deliveries}</p>
              <p>Inbox events: {webhooks.inbox}</p>
            </>
          ) : (
            <p>Webhooks Service unavailable.</p>
          )}
        </section>
      </div>
    </>
  );
}
