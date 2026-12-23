import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { hashPassword } from './passwords';
import { Role, UserDocument } from './user.schema';

/** Demonstration accounts. The other services use the same emails in their sample data. */
export const DEMO_USERS: { email: string; name: string; role: Role; phone?: string; bio: string }[] = [
  { email: 'admin.demo@example.com', name: 'Demo Administrator', role: 'admin', bio: 'Manages users, listings, orders and payments.' },
  { email: 'editor.demo@example.com', name: 'Demo Content Manager', role: 'content_manager', bio: 'Writes announcements, guides and promotions.' },
  { email: 'sara.hassan@example.com', name: 'Sara Hassan', role: 'member', phone: '+20 100 000 0001', bio: 'Runs a small design studio.' },
  { email: 'omar.adel@example.com', name: 'Omar Adel', role: 'member', phone: '+20 100 000 0002', bio: 'Backend developer who works from home.' },
  { email: 'lina.farouk@example.com', name: 'Lina Farouk', role: 'member', phone: '+20 100 000 0003', bio: 'Opens her first online shop.' },
  { email: 'karim.nabil@example.com', name: 'Karim Nabil', role: 'member', phone: '+20 100 000 0004', bio: 'IT support for a school.' },
  { email: 'nour.samir@example.com', name: 'Nour Samir', role: 'member', phone: '+20 100 000 0005', bio: 'Marketing student.' },
];

/** Creates missing demo accounts. Existing accounts are never changed, so running it again is safe. */
export async function seedUsers(users: Model<UserDocument>) {
  const logger = new Logger('Seed');
  // The local password is documented and public, so a production server must bring its own.
  const password = process.env.SEED_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'ServiceHub2026');
  if (!password) return logger.warn('SEED_PASSWORD is not set: no demo accounts were created');
  const existing = new Set((await users.find({ email: { $in: DEMO_USERS.map((u) => u.email) } }, { email: 1 }).lean().exec()).map((u) => u.email));
  for (const user of DEMO_USERS.filter((u) => !existing.has(u.email))) {
    await users.updateOne({ email: user.email }, { $setOnInsert: { ...user, status: 'active', passwordHash: await hashPassword(password) } }, { upsert: true, setDefaultsOnInsert: true }).exec();
  }
  logger.log(`Demo accounts: ${DEMO_USERS.length - existing.size} created, ${existing.size} already there`);
}
