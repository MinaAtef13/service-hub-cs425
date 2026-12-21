import { BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { EventEmitter } from 'node:events';
import { Model, Types } from 'mongoose';
import { isChatAdmin } from './admin';
import { Channel, ChannelDocument, Mute } from './channel.schema';
import { CreateChannelDto, SendMessageDto } from './dto';
import { Message, MessageDocument } from './message.schema';
import { NotificationsClient } from './notifications.client';
import { PresenceClient } from './presence.client';
import { ProjectsClient } from './projects.client';

/** How long one long-poll request may stay open, and how often it re-checks MongoDB. */
export const POLL_TIMEOUT_MS = 25_000;
const POLL_INTERVAL_MS = 1_000;

/** Spam limit: one user may send at most SEND_LIMIT messages (in all channels) per SEND_WINDOW_MS. */
export const SEND_LIMIT = 5;
export const SEND_WINDOW_MS = 10_000;

const REMOVED_MESSAGE = 'You were removed from this channel by a chat admin';
const key = (email: string) => email.trim().toLowerCase();

/** Shape returned by GET /chat/channels. */
export interface ChannelSummary {
  _id: string;
  name: string;
  projectId: string | null;
  createdBy: string;
  createdAt: Date;
  messageCount: number;
  lastMessage: { body: string; senderId: string; createdAt: Date } | null;
}

@Injectable()
export class ChatService {
  /**
   * Wakes long-poll requests waiting in THIS process as soon as a message is saved.
   * Other copies of the service (several serverless instances on Vercel) do not get
   * this event; they still see the message at their next 1-second MongoDB check.
   */
  private readonly newMessages = new EventEmitter().setMaxListeners(0);

  constructor(
    @InjectModel(Channel.name) private readonly channels: Model<ChannelDocument>,
    @InjectModel(Message.name) private readonly messages: Model<MessageDocument>,
    private readonly projects: ProjectsClient,
    private readonly presence: PresenceClient,
    private readonly notifications: NotificationsClient,
  ) {}

  // ---------- channels ----------

  /** Channels the viewer may see (kicked ones are hidden), newest first, each with its last message. */
  async listChannels(viewer: string): Promise<ChannelSummary[]> {
    const filter = isChatAdmin(viewer) ? {} : { kicked: { $ne: key(viewer) } };
    const channels = await this.channels.find(filter).sort({ createdAt: -1 }).lean().exec();
    const last = await this.messages.aggregate<{ _id: Types.ObjectId; body: string; senderId: string; createdAt: Date; count: number }>([
      { $match: { channelId: { $in: channels.map((c) => c._id) } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$channelId', body: { $first: '$body' }, senderId: { $first: '$senderId' }, createdAt: { $first: '$createdAt' }, count: { $sum: 1 } } },
    ]);
    const byChannel = new Map(last.map((m) => [String(m._id), m]));
    return channels.map((c) => {
      const m = byChannel.get(String(c._id));
      return {
        _id: String(c._id),
        name: c.name,
        projectId: c.projectId ?? null,
        createdBy: c.createdBy,
        createdAt: c.createdAt,
        messageCount: m?.count ?? 0,
        lastMessage: m ? { body: m.body, senderId: m.senderId, createdAt: m.createdAt } : null,
      };
    });
  }

  async createChannel(dto: CreateChannelDto, createdBy: string, authorization?: string) {
    let name = dto.name?.trim() ?? '';
    const projectId = dto.projectId ?? null;
    if (projectId) {
      if (await this.channels.exists({ projectId })) throw new ConflictException('This project already has a channel');
      // Teammate integration: the channel takes the project's name from the Projects Service.
      name = await this.projects.getProjectName(projectId, authorization);
    }
    try {
      return await this.channels.create({ name, projectId, createdBy });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException('This project already has a channel');
      throw error;
    }
  }

  private async requireChannel(channelId: string) {
    const channel = await this.channels.findById(channelId).lean().exec();
    if (!channel) throw new NotFoundException('Channel not found');
    return channel;
  }

  /** The channel, or 403 if a chat admin kicked this user from it. */
  private async requireAccess(channelId: string, viewer: string) {
    const channel = await this.requireChannel(channelId);
    if ((channel.kicked ?? []).includes(key(viewer))) throw new ForbiddenException(REMOVED_MESSAGE);
    return channel;
  }

  // ---------- messages ----------

  /** The newest `limit` messages, returned oldest -> newest so the UI can append. */
  async history(channelId: string, limit: number, viewer: string) {
    await this.requireAccess(channelId, viewer);
    const newest = await this.messages.find({ channelId }).sort({ createdAt: -1 }).limit(limit).lean().exec();
    return newest.reverse();
  }

  async send(channelId: string, dto: SendMessageDto, senderId: string, authorization?: string) {
    const channel = await this.requireAccess(channelId, senderId);
    const mute = (channel.muted ?? []).find((m) => m.email === key(senderId) && m.until.getTime() > Date.now());
    if (mute) {
      const minutes = Math.ceil((mute.until.getTime() - Date.now()) / 60_000);
      throw new ForbiddenException(`A chat admin muted you in this channel. You can write again in ${minutes} minute(s).`);
    }
    await this.checkSpamLimit(senderId);
    const message = await this.messages.create({ channelId, senderId, body: dto.body.trim() });
    this.newMessages.emit(channelId, message);
    void this.notifyMembers(channel, senderId, authorization);
    return message;
  }

  /** Tells the other channel members (creator + everyone who wrote in it) about a new message. */
  private async notifyMembers(channel: { _id: unknown; name: string; createdBy: string; kicked?: string[] }, senderId: string, authorization?: string) {
    const senders = await this.messages.distinct('senderId', { channelId: channel._id }).catch(() => [] as string[]);
    const members = new Set([channel.createdBy, ...senders]);
    members.delete(senderId);
    for (const email of channel.kicked ?? []) members.delete(email);
    await Promise.all([...members].map((email) =>
      this.notifications.notify(email, `${senderId} wrote in #${channel.name}`, '/chat/live', authorization)));
  }

  /**
   * Refuses with 429 when the user already sent SEND_LIMIT messages in the last SEND_WINDOW_MS.
   * Counted in MongoDB, not in memory, so it holds across every copy of the service on Vercel.
   */
  private async checkSpamLimit(senderId: string) {
    const since = new Date(Date.now() - SEND_WINDOW_MS);
    const recent = await this.messages.countDocuments({ senderId, createdAt: { $gte: since } }).exec();
    if (recent >= SEND_LIMIT) {
      throw new HttpException(
        `You are sending messages too fast: at most ${SEND_LIMIT} messages every ${SEND_WINDOW_MS / 1000} seconds. Wait a few seconds and try again.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Real-time feature: HTTP long polling.
   * Holds the request open until a message newer than `after` exists (then returns it at once)
   * or POLL_TIMEOUT_MS passes (then returns []). Stops early if the client goes away.
   */
  async poll(channelId: string, after: Date, signal: AbortSignal, viewer: string) {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (!signal.aborted) {
      // Checked every round, so a user kicked while waiting gets 403 within a second.
      await this.requireAccess(channelId, viewer);
      const fresh = await this.messages
        .find({ channelId, createdAt: { $gt: after } })
        .sort({ createdAt: 1 })
        .limit(100)
        .lean()
        .exec();
      if (fresh.length) return fresh;
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await this.waitForNewMessage(channelId, Math.min(POLL_INTERVAL_MS, remaining), signal);
    }
    return [];
  }

  /** Resolves after `ms`, or earlier when a message is sent to this channel in this process, or the client disconnects. */
  private waitForNewMessage(channelId: string, ms: number, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        this.newMessages.off(channelId, finish);
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const timer = setTimeout(finish, ms);
      this.newMessages.on(channelId, finish);
      signal.addEventListener('abort', finish, { once: true });
    });
  }

  // ---------- presence ----------

  /** Channel members (creator + everyone who wrote in it) who are online right now, according to the presence service. */
  async onlineInChannel(channelId: string, viewer: string, authorization?: string) {
    const channel = await this.requireAccess(channelId, viewer);
    const senders: string[] = await this.messages.distinct('senderId', { channelId });
    const members = new Set([channel.createdBy, ...senders]);
    const online = await this.presence.online(authorization);
    return {
      channelId,
      presenceAvailable: online !== null,
      online: (online ?? []).filter((u) => members.has(u.email)),
    };
  }

  // ---------- moderation (chat admins only; ChatAdminGuard checks that) ----------

  /** Who is muted (only mutes that have not ended) and who is kicked in one channel. */
  async moderation(channelId: string): Promise<{ channelId: string; muted: Mute[]; kicked: string[] }> {
    const channel = await this.requireChannel(channelId);
    const now = Date.now();
    return {
      channelId,
      muted: (channel.muted ?? []).filter((m) => m.until.getTime() > now).map((m) => ({ email: m.email, until: m.until })),
      kicked: channel.kicked ?? [],
    };
  }

  private target(email: string) {
    const target = key(email);
    if (isChatAdmin(target)) throw new BadRequestException('A chat admin cannot be muted or kicked');
    return target;
  }

  async mute(channelId: string, email: string, minutes: number) {
    const target = this.target(email);
    await this.requireChannel(channelId);
    const until = new Date(Date.now() + minutes * 60_000);
    // Replace any earlier mute of the same user with the new end time.
    await this.channels.updateOne({ _id: channelId }, { $pull: { muted: { email: target } } }).exec();
    await this.channels.updateOne({ _id: channelId }, { $push: { muted: { email: target, until } } }).exec();
    return this.moderation(channelId);
  }

  async unmute(channelId: string, email: string) {
    await this.requireChannel(channelId);
    await this.channels.updateOne({ _id: channelId }, { $pull: { muted: { email: key(email) } } }).exec();
    return this.moderation(channelId);
  }

  async kick(channelId: string, email: string) {
    const target = this.target(email);
    await this.requireChannel(channelId);
    await this.channels.updateOne({ _id: channelId }, { $addToSet: { kicked: target } }).exec();
    // Wake the long polls waiting on this channel, so the kicked user's poll gets its 403 at once.
    this.newMessages.emit(channelId);
    return this.moderation(channelId);
  }

  async unkick(channelId: string, email: string) {
    await this.requireChannel(channelId);
    await this.channels.updateOne({ _id: channelId }, { $pull: { kicked: key(email) } }).exec();
    return this.moderation(channelId);
  }

  // ---------- public stats (ISR page) ----------

  async stats() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [channels, projectChannels, messages, messagesLast24h, senders] = await Promise.all([
      this.channels.countDocuments(),
      this.channels.countDocuments({ projectId: { $type: 'string' } }),
      this.messages.countDocuments(),
      this.messages.countDocuments({ createdAt: { $gte: since } }),
      this.messages.distinct('senderId'),
    ]);
    return { channels, projectChannels, messages, messagesLast24h, senders: senders.length, generatedAt: new Date().toISOString() };
  }
}
