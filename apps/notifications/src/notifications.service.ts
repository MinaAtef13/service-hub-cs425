import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateNotificationDto, ListNotificationsQuery } from './dto';
import { Notification, NotificationDocument } from './notification.schema';

@Injectable()
export class NotificationsService {
  constructor(@InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>) {}

  list(query: ListNotificationsQuery) {
    const filter: Record<string, unknown> = {};
    if (query.recipientId) filter.recipientId = query.recipientId;
    if (query.unread === 'true') filter.read = false;
    return this.notifications.find(filter).sort({ createdAt: -1 }).limit(100).exec();
  }

  create(dto: CreateNotificationDto) {
    return this.notifications.create(dto);
  }

  async markRead(id: string) {
    const notification = await this.notifications.findByIdAndUpdate(id, { read: true }, { new: true }).exec();
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }

  async stats() {
    const [total, unread, bySource] = await Promise.all([
      this.notifications.countDocuments(),
      this.notifications.countDocuments({ read: false }),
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
