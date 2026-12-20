// End-to-end check of every member's services through the API Gateway.
//
//   node scripts/e2e-check.mjs                          # production
//   node scripts/e2e-check.mjs http://localhost:3000    # local gateway
//
// Logs in with the demo login from the README as two made-up users and creates a few records
// titled "[E2E check]". It prints one PASS/FAIL line per check and takes under a minute.
const base = (process.argv[2] || 'https://service-hub-cs425-one.vercel.app').replace(/\/$/, '');
const run = Date.now().toString(36);
const tag = `[E2E check] ${run}`;
const [alice, bob] = ['e2e.alice@example.com', 'e2e.bob@example.com'];
const tokens = {};
const results = [];

async function call(method, path, { as = alice, body, timeout = 30000 } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeout),
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`${method} ${path} -> HTTP ${res.status} ${text.slice(0, 160)}`), { status: res.status });
  return text ? JSON.parse(text) : null;
}

async function check(owner, name, fn) {
  const started = Date.now();
  let error = '';
  try { await fn(); } catch (e) { error = e.message; }
  results.push({ owner, name, error });
  console.log(`${error ? 'FAIL' : 'PASS'}  ${owner.padEnd(20)} ${name} (${Date.now() - started} ms)${error ? `\n      ${error}` : ''}`);
}
const expect = (ok, message) => { if (!ok) throw new Error(message); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Opens an SSE stream, runs `trigger` once it is connected, resolves with the ms until `marker` arrives. */
async function sse(path, marker, trigger, ms = 12000) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms + 10000);
  try {
    const res = await fetch(`${base}/api${path}${path.includes('?') ? '&' : '?'}access_token=${tokens[bob]}`, { signal: abort.signal });
    expect(res.ok, `stream -> HTTP ${res.status}`);
    const reader = res.body.getReader();
    let text = '';
    let sentAt = 0;
    const reading = (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) throw new Error('stream closed before the event arrived');
        text += Buffer.from(value).toString('utf8');
        if (sentAt && marker(text)) return Date.now() - sentAt;
      }
    })();
    reading.catch(() => {});
    await sleep(1500);
    sentAt = Date.now();
    await trigger();
    return await Promise.race([reading, sleep(ms).then(() => { throw new Error(`no event within ${ms} ms`); })]);
  } finally { clearTimeout(timer); abort.abort(); }
}
const notified = async (who, marker) => {
  for (let i = 0; i < 4; i++) {
    if (JSON.stringify(await call('GET', `/notifications?recipientId=${encodeURIComponent(who)}`)).includes(marker)) return;
    await sleep(1000);
  }
  throw new Error('the notification did not arrive in the Notifications Service');
};

console.log(`Checking ${base}  (run ${run})\n`);
for (const email of [alice, bob]) {
  tokens[email] = (await call('POST', '/auth/login', { as: null, body: { email, password: 'password' } })).accessToken;
}

let project;
let task;
await check('houssenii', 'create and read a project', async () => {
  project = await call('POST', '/projects', { body: { name: tag, members: [bob] } });
  await call('GET', `/projects/${project._id}`, { as: bob });
});
await check('MinaAtef13', 'create a task linked to the project (tasks -> projects)', async () => {
  task = await call('POST', '/tasks', { body: { title: tag, ownerId: alice, ...(project ? { projectId: project._id } : {}) }, timeout: 90000 });
});

await Promise.all([
  (async () => {
    await check('houssenii', 'SSE comment stream', async () => {
      expect(project, 'needs a project');
      await sse(`/comments/stream?projectId=${project._id}`, (t) => t.includes(tag), () =>
        call('POST', '/comments', { as: bob, body: { projectId: project._id, body: tag } }));
    });
    // Only the project owner is notified, and only when somebody else comments.
    await check('houssenii', 'comment notifies the project owner (comments -> notifications)', () => notified(alice, `${bob} commented on ${tag}`));
  })(),
  (async () => {
    let channel;
    await check('thelinkedlist111', 'project channel (chat -> projects)', async () => {
      expect(project, 'needs a project');
      channel = await call('POST', '/chat/channels', { body: { projectId: project._id } });
    });
    await check('thelinkedlist111', 'long polling delivers a message', async () => {
      channel ??= await call('POST', '/chat/channels', { body: { name: tag.slice(0, 80) } });
      const after = new Date().toISOString();
      const poll = call('GET', `/chat/channels/${channel._id}/messages/poll?after=${encodeURIComponent(after)}`, { as: bob, timeout: 35000 });
      poll.catch(() => {});
      await sleep(1500);
      await call('POST', `/chat/channels/${channel._id}/messages`, { body: { body: tag } });
      expect(JSON.stringify(await poll).includes(tag), 'the waiting request returned without the message');
    });
    await check('thelinkedlist111', 'presence (chat -> presence)', async () => {
      await call('POST', '/presence/heartbeat', { body: {} });
      const online = await call('GET', `/chat/channels/${channel._id}/online`);
      expect(online.presenceAvailable, 'chat cannot reach presence');
      expect(online.online.some((u) => u.email === alice), 'the user is not shown as online');
    });
  })(),
  (async () => {
    await check('AlhussienA', 'document create/update (documents -> activity)', async () => {
      const doc = await call('POST', '/documents', { body: { title: tag, content: 'first version' } });
      await call('PATCH', `/documents/${doc._id}`, { body: { content: 'second version' } });
      const feed = await call('GET', '/activity');
      for (const type of ['document.created', 'document.updated']) {
        expect(feed.some((e) => e.type === type && e.summary.includes(tag)), `${type} is not in the activity feed`);
      }
    });
    await check('AlhussienA', 'short polling with since=, task sync (activity -> tasks)', async () => {
      const since = new Date(Date.now() - 10 * 60000).toISOString();
      const sync = await call('POST', '/activity/sync/tasks', { body: {} });
      expect(!sync.unavailable, 'activity cannot read the tasks from the Tasks Service');
      const feed = await call('GET', `/activity?since=${encodeURIComponent(since)}`);
      expect(task && feed.some((e) => e.type?.startsWith('task.') && e.summary.includes(tag)), 'the new task is not in the feed');
    });
  })(),
  (async () => {
    let subscription;
    await check('AhmedTH250105', 'subscribe the demo inbox', async () => {
      subscription = await call('POST', '/webhooks/subscriptions', {
        body: { url: 'http://localhost:3018/webhooks/public/inbox/pending', events: ['meeting.scheduled'] },
      });
    });
    await check('AhmedTH250105', 'meeting notifies attendees (meetings -> notifications)', async () => {
      await call('POST', '/meetings', {
        body: { title: tag, startsAt: new Date(Date.now() + 86400000).toISOString(), durationMinutes: 30, attendees: [bob] },
      });
      await notified(bob, `Meeting '${tag}'`);
    });
    await check('AhmedTH250105', 'signed webhook is delivered (meetings -> webhooks)', async () => {
      let mine = [];
      for (let i = 0; i < 8 && !mine.some((d) => d.ok); i++) {
        mine = (await call('GET', '/webhooks/deliveries?limit=100')).filter((d) => d.subscriptionId === subscription?._id);
        await sleep(1000);
      }
      expect(mine.length, 'no delivery was attempted');
      expect(mine.some((d) => d.ok), `delivery to ${subscription.url} failed: ${mine[0].error ?? mine[0].statusCode}`);
    });
    if (subscription) await call('DELETE', `/webhooks/subscriptions/${subscription._id}`).catch(() => {});
  })(),
  (async () => {
    let poll;
    await check('Youssefff25', 'SSE live results after a vote (votes -> polls)', async () => {
      poll = await call('POST', '/polls', { body: { question: tag, options: ['Yes', 'No'] } });
      await sse(`/votes/stream/${poll._id}`, (t) => t.includes('"totalVotes":1'), () =>
        call('POST', '/votes', { as: bob, body: { pollId: poll._id, optionId: 'o1' } }));
    });
    await check('Youssefff25', 'closing a poll (polls -> votes, polls -> notifications)', async () => {
      const closed = await call('PATCH', `/polls/${poll._id}/close`);
      expect(closed.winner?.votes === 1, `wrong winner: ${JSON.stringify(closed.winner)}`);
      await notified(alice, `Poll '${tag}'`);
    });
  })(),
  (async () => {
    await check('Osama-khalil-240985', 'timer shows as active for a teammate (timelogs -> tasks)', async () => {
      expect(task, 'needs a task');
      // A timer left running by an earlier, interrupted run would make "start" answer 409.
      await call('POST', '/timelogs/stop', { body: {} }).catch(() => {});
      await call('POST', '/timelogs/start', { body: { taskId: task._id, note: tag } });
      try {
        const active = await call('GET', '/timelogs/active', { as: bob });
        expect(active.some((t) => t.userId === alice && t.taskTitle === tag), 'the running timer is not on the board');
        await sleep(1100);
      } finally { await call('POST', '/timelogs/stop', { body: {} }); }
      const active = await call('GET', '/timelogs/active', { as: bob });
      expect(!active.some((t) => t.userId === alice), 'the timer is still on the board after stop');
    });
    await check('Osama-khalil-240985', 'unknown task is refused', async () => {
      const status = await call('POST', '/timelogs/start', { as: bob, body: { taskId: '000000000000000000000000' } }).then(() => 201, (e) => e.status);
      expect(status === 400, `expected 400, got ${status}`);
    });
    await check('Osama-khalil-240985', 'report covers the whole team (reports -> timelogs)', async () => {
      await call('POST', '/timelogs/stop', { as: bob, body: {} }).catch(() => {});
      await call('POST', '/timelogs/start', { as: bob, body: { taskId: task._id, note: tag } });
      await call('POST', '/timelogs/stop', { as: bob, body: {} });
      const report = await call('POST', '/reports/generate', {
        body: { from: new Date(Date.now() - 3600000).toISOString(), to: new Date(Date.now() + 60000).toISOString() },
      });
      expect(report.byTask?.some((t) => t.taskTitle === tag), 'the tracked task is not in the report');
      const users = (report.byUser ?? []).map((u) => u.userId);
      expect(users.includes(alice) && users.includes(bob), `the report only covers: ${users.join(', ')}`);
      const own = await call('GET', '/timelogs');
      expect(own.length && own.every((e) => e.userId === alice), "a user's own list contains other people's entries");
    });
  })(),
]);

await check('team', 'protected route without a token is refused', async () => {
  const res = await fetch(`${base}/api/projects`, { signal: AbortSignal.timeout(20000) });
  expect(res.status === 401, `expected 401, got ${res.status}`);
});

const failed = results.filter((r) => r.error);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exitCode = failed.length ? 1 : 0;
