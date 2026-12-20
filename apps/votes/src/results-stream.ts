import { MessageEvent } from '@nestjs/common';
import { catchError, defer, EMPTY, exhaustMap, filter, from, interval, map, merge, Observable } from 'rxjs';
import { PollResults } from './dto';

export const RECHECK_MS = 3000;
export const HEARTBEAT_MS = 15000;

/**
 * Builds the SSE stream for one poll:
 *   1. the current tally once, as soon as the browser connects
 *   2. a new tally right after every vote saved by this instance (live Subject)
 *   3. a database re-check every 3 s, so votes saved by another serverless copy also arrive
 *   4. a "ping" heartbeat every 15 s, so proxies keep the connection open
 * Steps 1-3 only send an event when the totals actually changed.
 */
export function resultsStream(
  pollId: string,
  live$: Observable<PollResults>,
  tally: (pollId: string) => Promise<PollResults>,
): Observable<MessageEvent> {
  let lastSent = '';
  const safeTally = () => from(tally(pollId)).pipe(catchError(() => EMPTY)); // a DB hiccup must not end the stream

  const initial$ = defer(safeTally);
  const pushed$ = live$.pipe(filter((r) => r.pollId === pollId));
  const recheck$ = interval(RECHECK_MS).pipe(exhaustMap(safeTally));

  const results$ = merge(initial$, pushed$, recheck$).pipe(
    filter((r) => {
      const key = `${r.totalVotes}|${JSON.stringify(Object.entries(r.totals).sort())}`;
      if (key === lastSent) return false;
      lastSent = key;
      return true;
    }),
    map((r): MessageEvent => ({ type: 'results', data: r })),
  );
  const ping$ = interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'ping', data: { now: new Date().toISOString() } })));

  return merge(results$, ping$);
}
