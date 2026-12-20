import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Presence, PresenceDocument } from './presence.schema';

/** A user counts as online if a heartbeat arrived in the last 60 s (the browser sends one every 20 s). */
export const ONLINE_WINDOW_MS = 60_000;

@Injectable()
export class PresenceService {
  constructor(@InjectModel(Presence.name) private readonly presences: Model<PresenceDocument>) {}

  private onlineSince() {
    return new Date(Date.now() - ONLINE_WINDOW_MS);
  }

  /** Marks the user online now (upsert: the first heartbeat creates the row). */
  async heartbeat(email: string, userAgent: string) {
    const doc = await this.presences
      .findOneAndUpdate(
        { email },
        { $set: { lastSeen: new Date(), userAgent: userAgent.slice(0, 300) } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )
      .lean()
      .exec();
    return { email: doc.email, online: true, lastSeen: doc.lastSeen };
  }

  online() {
    return this.presences
      .find({ lastSeen: { $gte: this.onlineSince() } }, { _id: 0, email: 1, lastSeen: 1 })
      .sort({ lastSeen: -1 })
      .lean()
      .exec();
  }

  /** Never 404s: a user we have never heard from is simply offline with lastSeen null. */
  async user(email: string) {
    const doc = await this.presences.findOne({ email }).lean().exec();
    const lastSeen = doc?.lastSeen ?? null;
    return { email, online: !!lastSeen && lastSeen >= this.onlineSince(), lastSeen };
  }

  async stats() {
    const [online, knownUsers] = await Promise.all([
      this.presences.countDocuments({ lastSeen: { $gte: this.onlineSince() } }),
      this.presences.countDocuments(),
    ]);
    return { online, knownUsers, onlineWindowSeconds: ONLINE_WINDOW_MS / 1000, generatedAt: new Date().toISOString() };
  }
}
