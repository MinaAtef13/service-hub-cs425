import { Connection } from 'mongoose';

const STALE_MS = 120_000;
const WAIT_MS = 50_000;

/**
 * Runs `work` once for a database, also when several instances start at the same moment: serverless
 * platforms do that. MongoDB keeps `_id` unique even in a new collection, so only one instance can
 * insert the lock. The others wait until the work is done. If the instance disappears, the next one takes over.
 */
export async function once(db: Connection, key: string, work: () => Promise<void>) {
  const locks = db.collection<{ _id: string; done: boolean; at: Date }>('setup');
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    const lock = await locks.findOne({ _id: key });
    if (lock?.done) return;
    const at = new Date();
    let mine = false;
    if (!lock) {
      mine = await locks.insertOne({ _id: key, done: false, at }).then(() => true, (error) => {
        if (error.code === 11000) return false;
        throw error;
      });
    } else if (lock.at.getTime() < Date.now() - STALE_MS) {
      mine = (await locks.updateOne({ _id: key, done: false, at: lock.at }, { $set: { at } })).modifiedCount === 1;
    }
    if (mine) {
      try {
        await work();
      } catch (error) {
        await locks.deleteOne({ _id: key, at });
        throw error;
      }
      await locks.updateOne({ _id: key }, { $set: { done: true } });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
