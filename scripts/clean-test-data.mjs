// Finds the records that the automatic checks left in the production databases.
//
//   node scripts/clean-test-data.mjs            # only lists what would be deleted
//   node scripts/clean-test-data.mjs --delete   # saves a backup, then deletes exactly those records
//
// Connects to the Atlas cluster of AUTH_DATABASE_URL in the local .env (never printed); every service
// has its own database there. Only records that match the test markers below are selected.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const reallyDelete = process.argv.includes('--delete');

const TAG = /^\[E2E check\]/;                       // title of everything created by e2e-check.mjs
const TAG_INSIDE = /\[E2E check\]/;
const TEST_USER = /^e2e\.[a-z.]+@example\.com$/;    // its made-up users
const OLD_TASKS = ['t', 'smoke test', 'E2E check (safe to delete)']; // early manual tests

const line = readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/).find((l) => /^\s*AUTH_DATABASE_URL\s*=/.test(l));
if (!line) throw new Error('AUTH_DATABASE_URL is missing in .env');
const client = new MongoClient(line.slice(line.indexOf('=') + 1).trim().replace(/^"|"$/g, ''), { serverSelectionTimeoutMS: 15000 });

const selected = []; // { db, collection, docs, kept, show }
async function select(db, collection, filter, show) {
  const col = client.db(db).collection(collection);
  const docs = await col.find(filter).toArray();
  const kept = await col.find({ _id: { $nin: docs.map((d) => d._id) } }).toArray();
  selected.push({ db, collection, docs, kept, show });
  return docs;
}
const ids = (docs) => docs.map((d) => String(d._id));

try {
  await client.connect();
  const oldTaskEvents = OLD_TASKS.flatMap((t) => ['todo', 'doing', 'done'].map((s) => `${t} is now ${s}`));

  await select('tasks', 'tasks', { $or: [{ title: TAG }, { title: { $in: OLD_TASKS } }] }, (d) => d.title);
  await select('notifications', 'notifications', { $or: [{ message: TAG_INSIDE }, { recipientId: TEST_USER }, { message: 'hi' }] }, (d) => d.message);
  const projects = await select('projects', 'projects', { name: TAG }, (d) => d.name);
  await select('comments', 'comments', { $or: [{ body: TAG }, { projectId: { $in: ids(projects) } }] }, (d) => `${d.authorId}: ${d.body}`);
  const channels = await select('chat', 'channels', { name: TAG }, (d) => d.name);
  await select('chat', 'messages', { $or: [{ body: TAG }, { channelId: { $in: channels.map((c) => c._id) } }] }, (d) => `${d.senderId}: ${d.body}`);
  await select('presence', 'presences', { email: TEST_USER }, (d) => d.email);
  await select('documents', 'documents', { title: TAG }, (d) => d.title);
  await select('activity', 'events', { $or: [{ summary: TAG }, { summary: { $in: oldTaskEvents } }] }, (d) => d.summary);
  await select('meetings', 'meetings', { title: TAG }, (d) => d.title);
  await select('webhooks', 'subscriptions', { createdBy: TEST_USER }, (d) => `${d.createdBy} -> ${d.url}`);
  await select('webhooks', 'inboxes', { 'payload.payload.title': TAG }, (d) => `${d.event}: ${d.payload?.payload?.title}`);
  // Deliveries hold no title. The checks delete their own subscription, so theirs are the ones without a subscription.
  const alive = ids(selected.find((s) => s.collection === 'subscriptions').kept);
  await select('webhooks', 'deliveries', { subscriptionId: { $nin: alive } }, (d) => `${d.event} ok=${d.ok} ${d.error ?? ''}`);
  const polls = await select('polls', 'polls', { question: TAG }, (d) => d.question);
  await select('votes', 'ballots', { pollId: { $in: ids(polls) } }, (d) => `${d.voterId} -> ${d.optionId}`);
  await select('timelogs', 'timelogs', { $or: [{ taskTitle: TAG }, { userId: TEST_USER }] }, (d) => `${d.userId}: ${d.taskTitle}`);
  await select('reports', 'reports', { $or: [{ generatedBy: TEST_USER }, { 'byTask.taskTitle': TAG }] }, (d) => `by ${d.generatedBy}, ${d.createdAt?.toISOString?.()}`);

  const list = (docs, show) => {
    const rows = docs.map(show).map((t) => `      ${String(t).slice(0, 110)}`);
    return [...rows.slice(0, 12), ...(rows.length > 12 ? [`      ... and ${rows.length - 12} more`] : [])].join('\n');
  };
  for (const s of selected) {
    if (!s.docs.length && !s.kept.length) continue;
    console.log(`\n${s.db}.${s.collection}`);
    if (s.docs.length) console.log(`   DELETE ${s.docs.length}\n${list(s.docs, s.show)}`);
    if (s.kept.length) console.log(`   keep ${s.kept.length}\n${list(s.kept, s.show)}`);
  }
  const total = selected.reduce((n, s) => n + s.docs.length, 0);

  if (!reallyDelete) {
    console.log(`\n${total} record(s) would be deleted. Nothing was changed. Add --delete to delete them.`);
  } else if (total) {
    const folder = resolve(root, '..', 'backups'); // outside the repository
    mkdirSync(folder, { recursive: true });
    const file = join(folder, `test-data-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    writeFileSync(file, JSON.stringify(selected.filter((s) => s.docs.length).map(({ db, collection, docs }) => ({ db, collection, docs })), null, 2));
    console.log(`\nBackup saved: ${file}`);
    for (const s of selected.filter((x) => x.docs.length)) {
      const { deletedCount } = await client.db(s.db).collection(s.collection).deleteMany({ _id: { $in: s.docs.map((d) => d._id) } });
      console.log(`deleted ${deletedCount} from ${s.db}.${s.collection}`);
    }
  } else console.log('\nNothing to delete.');
} catch (error) {
  console.error(`FAILED: ${error.message.replace(/mongodb(\+srv)?:\/\/\S+/g, '<url>')}`);
  process.exitCode = 1;
} finally {
  await client.close();
}
