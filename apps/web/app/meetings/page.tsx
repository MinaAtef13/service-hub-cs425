import Link from 'next/link';

export const dynamic = 'force-static';

export default function MeetingsOverview() {
  return (
    <>
      <h1>Meetings &amp; Webhooks</h1>
      <p>
        <span className="tag">SSG</span> This overview is pre-rendered once at
        build time.
      </p>
      <section className="card">
        <h2>Meetings Service</h2>
        <p>
          Schedules team meetings with a title, start time, duration, attendee
          emails, and optional project. Meeting creation and cancellation also
          notify each attendee through the Notifications Service.
        </p>
      </section>
      <section className="card">
        <h2>Webhooks Service</h2>
        <p>
          Subscribers receive meeting events as signed POST requests. Each
          delivery body is JSON-stringified once, then signed with HMAC-SHA256
          using the subscription secret. The signature header is
          <code> X-ServiceHub-Signature: sha256=&lt;hex&gt;</code>.
        </p>
        <p>
          Failed deliveries retry two more times after 1 second and 3 seconds.
          Every attempt is saved in the delivery log.
        </p>
      </section>
      <section className="card">
        <h2>Pages</h2>
        <ul>
          <li><Link href="/meetings/live">Live meetings</Link>: CSR, schedule, subscribe, and inspect webhook deliveries.</li>
          <li><Link href="/meetings/board">My meetings</Link>: SSR, rendered for the logged-in user.</li>
          <li><Link href="/meetings/stats">Statistics</Link>: ISR, regenerated every 60 seconds.</li>
        </ul>
      </section>
    </>
  );
}
