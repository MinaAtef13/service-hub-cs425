// SSG: this overview is static and only needs links to the interactive time-tracking pages.
export const dynamic = 'force-static';

export default function TimelogsOverview() {
  return (
    <>
      <h1>Time Tracking &amp; Reports</h1>
      <p><span className="tag">SSG</span> A static overview of the timelogs feature.</p>
      <div className="grid">
        <a className="card" href="/timelogs/live"><h2>Live timers</h2><p>Start and stop timers and see who is working now.</p></a>
        <a className="card" href="/timelogs/board"><h2>My board</h2><p>Review this week's entries and total time.</p></a>
        <a className="card" href="/timelogs/stats"><h2>Statistics</h2><p>View public timelog and report summaries.</p></a>
      </div>
    </>
  );
}
