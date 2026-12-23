import { ForbiddenException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { BroadcastDto, CreateNotificationDto, ListNotificationsQuery } from './dto';
import { EVERYONE, Notification, NotificationDocument } from './notification.schema';
import { seedNotifications } from './seed';

/** Personal notifications and broadcasts that this user did not read yet. */
const unreadOf = (userEmail: string): FilterQuery<NotificationDocument> => ({ $or: [{ recipientId: userEmail, read: false }, { recipientId: EVERYONE, readBy: { $ne: userEmail } }] });

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(@InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>) {}

  async onModuleInit() {
    if (process.env.SEED_DEMO === 'true') await seedNotifications(this.notifications, process.env.SEED_FORCE === 'true');
  }

  async list(query: ListNotificationsQuery, userEmail: string) {
    if (query.recipientId && query.recipientId !== userEmail) {
      throw new ForbiddenException('You can only read your own notifications');
    }
    const filter = query.unread === 'true' ? unreadOf(userEmail) : { recipientId: { $in: [userEmail, EVERYONE] } };
    const rows = await this.notifications.find(filter).sort({ createdAt: -1 }).limit(100).lean().exec();
    return rows.map((row) => this.view(row, userEmail));
  }

  /** Who else read a broadcast is private. */
  private view<T extends Notification>({ readBy, seedKey, ...row }: T, userEmail: string) {
    return row.recipientId === EVERYONE ? { ...row, read: Boolean(readBy?.includes(userEmail)) } : row;
  }

  async unreadCount(userEmail: string) {
    return { unread: await this.notifications.countDocuments(unreadOf(userEmail)).exec() };
  }

  create(dto: CreateNotificationDto) {
    if (dto.recipientId === EVERYONE) throw new ForbiddenException('Use /notifications/broadcast to reach every user');
    return this.notifications.create(dto);
  }

  async broadcast(dto: BroadcastDto) {
    const { _id, message, link } = await this.notifications.create({ ...dto, recipientId: EVERYONE, source: 'system', readBy: [] });
    return { _id, message, link };
  }

  async markRead(id: string, userEmail: string) {
    const own = await this.notifications.findOneAndUpdate({ _id: id, recipientId: userEmail }, { read: true }, { new: true }).lean().exec();
    const notification = own ?? (await this.notifications.findOneAndUpdate({ _id: id, recipientId: EVERYONE }, { $addToSet: { readBy: userEmail } }, { new: true }).lean().exec());
    if (!notification) throw new NotFoundException('Notification not found');
    return this.view(notification, userEmail);
  }

  async markAllRead(userEmail: string) {
    const [own, broadcasts] = await Promise.all([
      this.notifications.updateMany({ recipientId: userEmail, read: false }, { read: true }).exec(),
      this.notifications.updateMany({ recipientId: EVERYONE, readBy: { $ne: userEmail } }, { $addToSet: { readBy: userEmail } }).exec(),
    ]);
    return { updated: own.modifiedCount + broadcasts.modifiedCount };
  }

  async stats() {
    const [total, unread, bySource] = await Promise.all([
      this.notifications.countDocuments(),
      this.notifications.countDocuments({ read: false, recipientId: { $ne: EVERYONE } }),
      this.notifications.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$source', count: { $sum: 1 } } }]),
    ]);
    return {
      total,
      unread,
      bySource: Object.fromEntries(bySource.map((s) => [s._id, s.count])),
      generatedAt: new Date().toISOString(),
    };
  }
}
