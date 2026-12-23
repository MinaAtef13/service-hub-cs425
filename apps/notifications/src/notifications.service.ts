import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateNotificationDto, ListNotificationsQuery } from './dto';
import { Notification, NotificationDocument } from './notification.schema';

@Injectable()
export class NotificationsService {
  constructor(@InjectModel(Notification.name) private readonly notifications: Model<NotificationDocument>) {}

  list(query: ListNotificationsQuery, userEmail: string) {
    if (query.recipientId && query.recipientId !== userEmail) {
      throw new ForbiddenException('You can only read your own notifications');
    }
    const filter: Record<string, unknown> = { recipientId: userEmail };
    if (query.unread === 'true') filter.read = false;
    return this.notifications.find(filter).sort({ createdAt: -1 }).limit(100).exec();
  }

  create(dto: CreateNotificationDto) {
    return this.notifications.create(dto);
  }

  async markRead(id: string, userEmail: string) {
    const notification = await this.notifications.findOneAndUpdate({ _id: id, recipientId: userEmail }, { read: true }, { new: true }).exec();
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
