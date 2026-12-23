import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { distinct, refreshRating, ShopModels } from './migrations';
import { ListingCommentDocument } from './schemas';

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

const CATEGORIES: Record<string, string> = {
  'IT Services': 'Development and administration by specialists', 'Technical Support': 'Help with computers and networks', 'Cloud Services': 'Hosting and online infrastructure',
  Design: 'Interfaces, logos and brands', Marketing: 'Reach more customers', Electronics: 'Devices for work and home', Accessories: 'Small things for your desk', Furniture: 'Comfortable places to work',
};

type Row = [sku: string, name: string, category: string, type: 'service' | 'product', dollars: number, stock: number | null, description: string, extra?: object];
/** Demonstration records, not real offers. A service with a number has that many free booking slots. */
const LISTINGS: Row[] = [
  ['DM-WEB', 'Website Development', 'IT Services', 'service', 500, 5, 'A responsive website with up to 8 pages, contact form and basic search optimization.', { featured: true }],
  ['DM-APP', 'Mobile App Development', 'IT Services', 'service', 800, 3, 'One mobile app for Android and iOS, from the first sketch to the store release.', { featured: true }],
  ['DM-REPAIR', 'Computer Repair', 'Technical Support', 'service', 45, 12, 'Diagnosis and repair of laptops and desktop computers, usually within two days.'],
  ['DM-NET', 'Network Installation', 'Technical Support', 'service', 120, 6, 'Planning and installation of a wired and wireless network for a home or a small office.'],
  ['DM-CLOUD', 'Cloud Hosting Package', 'Cloud Services', 'service', 35, null, 'One month of managed hosting with daily backups and 50 GB of storage.', { originalPrice: 45_00, featured: true }],
  ['DM-DBA', 'Database Administration', 'IT Services', 'service', 150, 4, 'Health check, backup plan and performance tuning of one database.'],
  ['DM-UX', 'UI/UX Design', 'Design', 'service', 200, 5, 'User research, wireframes and a clickable prototype for one product.'],
  ['DM-LOGO', 'Logo Design', 'Design', 'service', 60, null, 'Three logo ideas, two rounds of changes, and all file formats.', { originalPrice: 80_00 }],
  ['DM-SEO', 'SEO Optimization', 'Marketing', 'service', 100, 8, 'Technical check of your website and a list of keywords that your customers use.'],
  ['DM-SOCIAL', 'Social Media Management', 'Marketing', 'service', 180, 0, 'Twelve posts a month with pictures, and answers to comments. Fully booked at the moment.'],
  ['DM-ROUTER', 'Wireless Router', 'Electronics', 'product', 75, 30, 'Dual-band router for up to 40 devices, with guest network.'],
  ['DM-MONITOR', 'Full HD Monitor', 'Electronics', 'product', 180, 15, '24 inch monitor with a matt screen, HDMI and DisplayPort.', { originalPrice: 210_00, featured: true }],
  ['DM-SSD', 'External SSD 1TB', 'Electronics', 'product', 95, 40, 'Small and shock-resistant drive with a USB-C cable.'],
  ['DM-STAND', 'Laptop Stand', 'Accessories', 'product', 30, 60, 'Aluminium stand that brings the screen to eye level.'],
  ['DM-HUB', 'USB-C Hub', 'Accessories', 'product', 40, 45, 'Seven ports: HDMI, USB, network, card reader and charging.', { originalPrice: 52_00 }],
  ['DM-CAM', 'Webcam', 'Electronics', 'product', 65, 25, 'Full HD webcam with a microphone and a privacy cover.'],
  ['DM-CHAIR', 'Office Chair', 'Furniture', 'product', 160, 10, 'Adjustable chair with back support and soft wheels.'],
  ['DM-LAMP', 'Desk Lamp', 'Furniture', 'product', 35, 0, 'LED lamp with three light colours. Sold out until the next delivery.'],
  ['DM-DESK', 'Standing Desk', 'Furniture', 'product', 320, 8, 'Electric desk with two motors. This listing is a draft and not visible to customers.', { status: 'draft' }],
  ['DM-VPN', 'VPN Setup', 'Technical Support', 'service', 70, null, 'Secure access to your office network. The service is paused at the moment.', { available: false }],
];
/** These two already belong to the first catalogue; the sample data gives them their category and price. */
const CHANGED = [{ sku: 'HW-KEYB', category: 'Electronics', price: 55_00 }, { sku: 'HW-MOUSE', category: 'Electronics', price: 25_00 }];

const [SARA, OMAR, LINA, KARIM, NOUR] = ['sara.hassan', 'omar.adel', 'lina.farouk', 'karim.nabil', 'nour.samir'].map((n) => `${n}@example.com`);
const NAMES: Record<string, string> = { [SARA]: 'Sara Hassan', [OMAR]: 'Omar Adel', [LINA]: 'Lina Farouk', [KARIM]: 'Karim Nabil', [NOUR]: 'Nour Samir' };

/** number, customer, listings, order state, payment state, days ago */
const ORDERS: [number, string, [sku: string, quantity: number][], string, string, number][] = [
  [1001, SARA, [['DM-LOGO', 1], ['DM-MONITOR', 1]], 'completed', 'succeeded', 24],
  [1002, OMAR, [['DM-SSD', 2], ['DM-HUB', 1]], 'completed', 'succeeded', 20],
  [1003, LINA, [['DM-WEB', 1]], 'processing', 'succeeded', 9],
  [1004, KARIM, [['DM-ROUTER', 3], ['DM-NET', 1]], 'completed', 'succeeded', 15],
  [1005, NOUR, [['DM-SEO', 1]], 'confirmed', 'succeeded', 2],
  [1006, SARA, [['DM-CHAIR', 1]], 'pending', 'pending', 1],
  [1007, OMAR, [['DM-CLOUD', 1]], 'cancelled', 'cancelled', 6],
  [1008, LINA, [['DM-CAM', 1]], 'failed', 'failed', 5],
  [1009, KARIM, [['DM-REPAIR', 2]], 'completed', 'succeeded', 12],
  [1010, NOUR, [['DM-STAND', 1], ['DM-CLOUD', 1]], 'completed', 'succeeded', 11],
  [1011, LINA, [['DM-LOGO', 1]], 'completed', 'succeeded', 18],
];
const REVIEWS: [string, string, number, string, string, number][] = [
  [SARA, 'DM-LOGO', 5, 'Exactly our style', 'The second idea was perfect. Fast answers and clean files.', 20], [LINA, 'DM-LOGO', 4, 'Good value', 'Nice result. One more round of changes would be great.', 14],
  [SARA, 'DM-MONITOR', 4, 'Sharp and simple', 'Good picture for the price. The stand is a bit low.', 19], [OMAR, 'DM-SSD', 5, 'Very fast', 'Copies my backups in minutes.', 16],
  [OMAR, 'DM-HUB', 3, 'Works, but gets warm', 'All ports work. It gets warm with two screens.', 15], [KARIM, 'DM-ROUTER', 5, 'Stable for a whole school floor', 'Three routers, no complaints since we installed them.', 10],
  [KARIM, 'DM-NET', 4, 'Clean work', 'The cables are hidden and everything is labelled.', 10], [KARIM, 'DM-REPAIR', 2, 'Took longer than promised', 'The repair is fine, but it took five days instead of two.', 7],
  [NOUR, 'DM-CLOUD', 5, 'Easy start', 'My student project was online in one hour.', 8], [NOUR, 'DM-STAND', 4, 'Solid', 'My neck says thank you.', 8],
];
const COMMENTS: [string, string, string, number][] = [
  [NOUR, 'DM-WEB', 'Is a blog included in the 8 pages?', 6], [LINA, 'DM-WEB', 'We are in the middle of our project. The planning was very clear.', 4], [OMAR, 'DM-APP', 'Do you also publish updates after the release?', 5],
  [SARA, 'DM-CHAIR', 'Does it work on a wooden floor?', 3], [KARIM, 'DM-ROUTER', 'The guest network is easy to set up.', 9], [LINA, 'DM-UX', 'Can I see an example of a prototype?', 2],
];
const LIKES: Record<string, string[]> = { 'DM-WEB': [SARA, NOUR, KARIM], 'DM-LOGO': [SARA, LINA, OMAR, NOUR], 'DM-MONITOR': [SARA, OMAR], 'DM-SSD': [OMAR], 'DM-CLOUD': [NOUR, LINA], 'DM-ROUTER': [KARIM] };

const STATE: Record<string, string> = { succeeded: 'paid', pending: 'payment_pending', failed: 'payment_failed', cancelled: 'payment_cancelled' };

/**
 * Sample data for demonstrations and tests. Every record has a fixed key and is only inserted when it is
 * missing, so running it again creates no duplicates and never changes what an administrator edited.
 */
export async function seedDemo(models: ShopModels & { comments: Model<ListingCommentDocument> }, first: boolean) {
  const { products, categories, orders, payments, reviews, comments } = models;
  const insert = { upsert: true, timestamps: false } as const;

  // Records of one kind do not depend on each other, so they are written together: a distant database answers slowly.
  await Promise.all(Object.entries(CATEGORIES).map(([name, description]) => categories.updateOne({ name }, { $setOnInsert: { name, description, createdAt: new Date(), updatedAt: new Date() } }, insert).exec()));
  await Promise.all(LISTINGS.map(async ([sku, name, category, type, dollars, stock, description, extra], i) => {
    const at = daysAgo(60 - i * 2);
    await products.updateOne({ sku }, { $setOnInsert: {
      sku, name, category, type, price: dollars * 100, stock, description, status: 'published', available: true, featured: false, originalPrice: null,
      image: '', rating: null, reviewCount: 0, sold: 0, likes: LIKES[sku] ?? [], createdAt: at, updatedAt: at, ...extra,
    } }, insert).exec();
  }));
  // Only the first time, so later changes of an administrator stay.
  if (first) for (const { sku, ...change } of CHANGED) await products.updateOne({ sku }, change).exec();

  const bySku = new Map((await products.find({}, { sku: 1, name: 1, price: 1, type: 1 }).lean().exec()).map((p) => [p.sku, p]));
  await Promise.all(ORDERS.map(async ([number, userId, items, orderStatus, paymentStatus, days]) => {
    const receiptNumber = `DEMO-${number}`;
    const lines = items.flatMap(([sku, quantity]) => {
      const p = bySku.get(sku);
      return p ? [{ productId: String(p._id), name: p.name, unitPrice: p.price, quantity, lineTotal: p.price * quantity, type: p.type }] : [];
    });
    if (lines.length !== items.length) return; // an administrator deleted one of these listings
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const tax = Math.round(subtotal * 0.14);
    const [at, label] = [daysAgo(days), 'card ending 4242'];
    const reason = paymentStatus === 'failed' ? 'Your card was declined' : paymentStatus === 'cancelled' ? 'The payment was cancelled' : null;
    const { upsertedId } = await orders.updateOne({ receiptNumber }, { $setOnInsert: {
      receiptNumber, userId, lines, subtotal, discount: 0, coupon: null, tax, deliveryFee: 0, total: subtotal + tax, currency: 'USD', status: STATE[paymentStatus], orderStatus,
      paymentMethod: 'card', paymentLabel: label, failureReason: reason, refundReason: null, refundedAt: null, demo: true,
      customer: { name: NAMES[userId], phone: '+20 100 000 0000', address: '12 Example Street, Cairo', notes: 'Sample order' }, createdAt: at, updatedAt: at,
    } }, insert).exec();
    if (!upsertedId) return;
    await payments.updateOne({ orderId: String(upsertedId) }, { $setOnInsert: {
      reference: `PAY-${receiptNumber}`, orderId: String(upsertedId), receiptNumber, userId, provider: 'sandbox', method: 'card', label, amount: subtotal + tax, currency: 'USD', status: paymentStatus, reason, demo: true, createdAt: at, updatedAt: at,
    } }, insert).exec();
    if (paymentStatus === 'succeeded') for (const l of lines) await products.updateOne({ _id: l.productId }, { $inc: { sold: l.quantity } }, { timestamps: false }).exec();
  }));

  await Promise.all(REVIEWS.map(async ([userId, sku, rating, title, body, days]) => {
    const productId = String(bySku.get(sku)?._id ?? '');
    if (productId) await reviews.updateOne({ userId, productId }, { $setOnInsert: { userId, productId, rating, title, body, status: 'visible', createdAt: daysAgo(days), updatedAt: daysAgo(days) } }, insert).exec();
  }));
  await Promise.all((await distinct(reviews, 'productId')).map((productId) => refreshRating({ products, reviews }, productId)));
  await Promise.all(COMMENTS.map(async ([userId, sku, body, days]) => {
    const productId = String(bySku.get(sku)?._id ?? '');
    if (productId) await comments.updateOne({ userId, productId, body }, { $setOnInsert: { userId, productId, body, status: 'visible', createdAt: daysAgo(days), updatedAt: daysAgo(days) } }, insert).exec();
  }));
  new Logger('Seed').log(`Sample data is ready: ${await products.countDocuments()} listings, ${await orders.countDocuments({ demo: true })} sample orders`);
}
