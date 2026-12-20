import Link from 'next/link';
import { serverFetch } from '../../../lib/api';

export const dynamic = 'force-dynamic';

type Meeting = {
  _id: string;
  title: string;
  startsAt: string;
  durationMinutes: number;
  attendees: string[];
  status: string;
};

export default async function MeetingsBoard() {
  const meetings = await serverFetch<Meeting[]>('/meetings', {
    auth: true,
    cache: 'no-store',
  });

  if (!meetings) {
    return (
      <>
        <h1>My meetings</h1>
        <p>
          <span className="tag">SSR</span> Could not load meetings.{' '}
          <Link href="/login">Log in</Link> first, then reload.
        </p>
      </>
    );
  }

  const upcoming = meetings.filter(
    (meeting) =>
      meeting.status === 'scheduled' &&
      new Date(meeting.startsAt).getTime() >= Date.now(),
  );

  return (
    <>
      <h1>My meetings</h1>
      <p>
        <span className="tag">SSR</span> Rendered on the server at{' '}
        {new Date().toISOString()}.
      </p>
      <section className="card">
        <h2>Upcoming ({upcoming.length})</h2>
        {upcoming.map((meeting) => (
          <div className="item" key={meeting._id}>
            <b>{meeting.title}</b>
            <p className="muted">
              {new Date(meeting.startsAt).toLocaleString()} ·{' '}
              {meeting.durationMinutes} minutes
            </p>
            <p className="muted">{meeting.attendees.join(', ')}</p>
          </div>
        ))}
      </section>
    </>
  );
}
