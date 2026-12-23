import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { EVERYONE, NotificationDocument } from './notification.schema';

/** recipient, source, message, link, read, days ago */
const ROWS: [string, string, string, string, boolean, number][] = [
  ['sara.hassan@example.com', 'shop', 'Order DEMO-1001 is now completed', '/orders', true, 22],
  ['sara.hassan@example.com', 'shop', 'Order DEMO-1006 is waiting for its payment', '/orders', false, 1],
  ['sara.hassan@example.com', 'social', 'omar.adel@example.com commented on your post', '/community', false, 3],
  ['omar.adel@example.com', 'shop', 'Order DEMO-1002 is confirmed', '/orders', true, 20],
  ['omar.adel@example.com', 'shop', 'Order DEMO-1007 was cancelled', '/orders', false, 6],
  ['lina.farouk@example.com', 'shop', 'Order DEMO-1003 is now processing', '/orders', false, 8],
  ['lina.farouk@example.com', 'shop', 'The payment of order DEMO-1008 failed', '/orders', false, 5],
  ['karim.nabil@example.com', 'shop', 'Order DEMO-1009 is now completed', '/orders', true, 10],
  ['karim.nabil@example.com', 'social', 'nour.samir@example.com liked your post', '/community', false, 2],
  ['nour.samir@example.com', 'shop', 'Order DEMO-1005 is confirmed', '/orders', false, 2],
  ['nour.samir@example.com', 'auth', 'Welcome to ServiceHub. Your account is ready.', '/profile', true, 30],
  ['admin.demo@example.com', 'shop', 'New review of "Computer Repair": 2 of 5', '/admin?tab=moderation', false, 7],
  [EVERYONE, 'system', 'Welcome to the new ServiceHub marketplace', '/news/welcome-to-the-new-marketplace', false, 12],
  [EVERYONE, 'system', 'Planned maintenance on Friday night', '/news/planned-maintenance-on-friday', false, 1],
];

/** Sample notifications. The key of a row never changes, so running it again adds nothing twice. */
export async function seedNotifications(notifications: Model<NotificationDocument>, force = false) {
  if (!force && (await notifications.exists({ seedKey: 'demo-0' }))) return;
  for (const [i, [recipientId, source, message, link, read, days]] of ROWS.entries()) {
    const at = new Date(Date.now() - days * 86_400_000);
    await notifications.updateOne({ seedKey: `demo-${i}` }, { $setOnInsert: { seedKey: `demo-${i}`, recipientId, source, message, link, read, ...(recipientId === EVERYONE ? { readBy: [] } : {}), createdAt: at, updatedAt: at } }, { upsert: true, timestamps: false }).exec();
  }
  new Logger('Seed').log(`${ROWS.length} sample notifications are ready`);
}
