import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { ContentDocument, ContentKind, PostDocument } from './schemas';

const DAY = 86_400_000;
const EDITOR = 'editor.demo@example.com';
const [SARA, OMAR, LINA, KARIM, NOUR] = ['sara.hassan', 'omar.adel', 'lina.farouk', 'karim.nabil', 'nour.samir'].map((n) => `${n}@example.com`);

type Row = [slug: string, kind: ContentKind, title: string, summary: string, body: string, category: string, published: boolean, featured: boolean, daysAgo: number];
const CONTENT: Row[] = [
  ['welcome-to-the-new-marketplace', 'announcement', 'Welcome to the new ServiceHub marketplace', 'Services and products are now in one place.', 'ServiceHub now has a catalogue with services and products.\n\nYou can search, compare ratings, order and follow the state of your order. Your projects, chats and documents work as before.', 'Platform', true, true, 12],
  ['planned-maintenance-on-friday', 'announcement', 'Planned maintenance on Friday night', 'Short interruptions are possible between 23:00 and 24:00.', 'We update our servers on Friday between 23:00 and 24:00. Orders that you already sent are safe.', 'Platform', true, false, 1],
  ['new-support-hours', 'announcement', 'New support hours', 'Technical support is now available on Saturdays.', 'From this week on, our technical support also answers on Saturdays from 10:00 to 16:00.', 'Support', true, false, 6],
  ['reviews-are-here', 'announcement', 'You can now review what you bought', 'Share your experience with other customers.', 'Open a listing that you ordered and write a review. You can change or delete it at any time.', 'Community', true, false, 9],
  ['holiday-opening-times', 'announcement', 'Opening times during the holidays', 'Draft: dates are not confirmed yet.', 'The dates will follow.', 'Support', false, false, 0],
  ['how-to-choose-a-website-package', 'article', 'How to choose a website package', 'Five questions to answer before you order.', '1. Who visits your website?\n2. What should visitors do there?\n3. Who writes the texts?\n4. Do you need a shop?\n5. Who takes care of it after the start?\n\nWrite down your answers and add them as a note to your order.', 'Guides', true, true, 10],
  ['prepare-your-computer-for-repair', 'article', 'Prepare your computer for a repair', 'Three steps that save time and protect your data.', 'Make a backup of your files. Write down when the problem appears. Remove your passwords from notes on the device.', 'Guides', true, false, 7],
  ['better-home-network', 'article', 'A better network at home', 'Where to put your router, and when you need a second one.', 'Put the router in the middle of your home and not behind a television. Thick walls need a second access point.', 'Guides', true, false, 5],
  ['what-is-seo', 'article', 'What is SEO?', 'How search engines find your website.', 'Search engines read the text and the structure of your pages. Clear titles, fast pages and honest texts help more than tricks.', 'Marketing', true, false, 3],
  ['writing-a-good-brief', 'article', 'Writing a good design brief', 'Draft: examples are still missing.', 'A good brief names the goal, the audience and the deadline.', 'Design', false, false, 0],
  ['cloud-hosting-offer', 'promotion', 'Cloud hosting for $35', 'Save $10 on the Cloud Hosting Package this month.', 'The Cloud Hosting Package costs $35 instead of $45. This is a demonstration offer.', 'Offers', true, true, 4],
  ['ten-percent-with-save10', 'promotion', '10% off with SAVE10', 'Enter the code in your cart.', 'The coupon SAVE10 takes 10% off your whole order. This is a demonstration offer.', 'Offers', true, true, 8],
  ['logo-design-special', 'promotion', 'Logo Design special', 'Three logo ideas for $60 instead of $80.', 'Order the Logo Design service and get three ideas and two rounds of changes. This is a demonstration offer.', 'Offers', true, false, 2],
  ['welcome5-for-new-customers', 'promotion', '$5 for your first order', 'WELCOME5 works from $20.', 'Use the coupon WELCOME5 for orders of at least $20. This is a demonstration offer.', 'Offers', true, false, 11],
  ['spring-furniture-sale', 'promotion', 'Spring furniture sale', 'Draft: prices are not final.', 'The offers will follow.', 'Offers', false, false, 0],
];

const POSTS: [author: string, body: string, likes: string[], comments: [string, string][], daysAgo: number][] = [
  [SARA, 'Our new logo is ready. Thank you to everybody who gave feedback!', [OMAR, LINA, NOUR], [[OMAR, 'The colours are great.'], [LINA, 'Looks very clean.']], 4],
  [KARIM, 'Tip: label both ends of a network cable. Your future self will be thankful.', [NOUR, OMAR], [[NOUR, 'I learned this the hard way.']], 3],
  [NOUR, 'My student project is online. Which free tools do you use to watch your website?', [SARA], [[OMAR, 'Start with a simple health check every five minutes.']], 2],
  [OMAR, 'Moved all my backups to an external SSD. The whole copy took 12 minutes.', [KARIM], [], 1],
];

/** Sample news and posts. Every record has a fixed key, so running it again adds nothing twice and changes nothing. */
export async function seedSocial(content: Model<ContentDocument>, posts: Model<PostDocument>, force = false) {
  const done = content.db.collection<{ _id: string; at: Date }>('seeds');
  if (!force && (await done.findOne({ _id: 'demo-1' }))) return;
  const insert = { upsert: true, timestamps: false } as const;
  for (const [slug, kind, title, summary, body, category, published, featured, days] of CONTENT) {
    const at = new Date(Date.now() - days * DAY);
    const history = [{ at, by: EDITOR, action: 'created' }, ...(published ? [{ at, by: EDITOR, action: 'published' }] : [])];
    await content.updateOne({ slug }, { $setOnInsert: { slug, kind, title, summary, body, category, image: '', featured, status: published ? 'published' : 'draft', publishedAt: published ? at : null, authorId: EDITOR, history, createdAt: at, updatedAt: at } }, insert).exec();
  }
  for (const [i, [authorId, body, likes, comments, days]] of POSTS.entries()) {
    const at = new Date(Date.now() - days * DAY);
    const seedKey = `demo-${i}`;
    await posts.updateOne({ seedKey }, { $setOnInsert: { seedKey, authorId, body, image: null, likes, comments: comments.map(([by, text]) => ({ authorId: by, body: text, createdAt: at })), reports: [], hidden: false, createdAt: at, updatedAt: at } }, insert).exec();
  }
  await done.updateOne({ _id: 'demo-1' }, { $set: { at: new Date() } }, { upsert: true });
  new Logger('Seed').log(`${CONTENT.length} sample pages and ${POSTS.length} sample posts are ready`);
}
