import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { CategoryDocument, OrderDocument, PaymentDocument, ProductDocument, ReviewDocument } from './schemas';

export interface ShopModels {
  products: Model<ProductDocument>; categories: Model<CategoryDocument>; orders: Model<OrderDocument>;
  payments: Model<PaymentDocument>; reviews: Model<ReviewDocument>;
}

/** All different values of a field. Mongoose's own types for distinct() make the compiler extremely slow. */
export const distinct = (model: Model<any>, field: string, filter: object = {}): Promise<string[]> =>
  model.distinct(field, filter).exec().then((values: unknown[]) => values.map(String));

/** Average and number of the visible reviews, saved on the listing. */
export async function refreshRating({ products, reviews }: Pick<ShopModels, 'products' | 'reviews'>, productId: string) {
  const [row] = await reviews.aggregate<{ rating: number; count: number }>([
    { $match: { productId, status: { $ne: 'hidden' } } }, { $group: { _id: null, rating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await products.updateOne({ _id: productId }, { rating: row ? Math.round(row.rating * 10) / 10 : null, reviewCount: row?.count ?? 0 }, { timestamps: false }).exec();
}

const PAYMENT_OF: Record<string, string> = { paid: 'succeeded', payment_failed: 'failed', refunded: 'refunded' };
const ORDER_OF: Record<string, string> = { paid: 'confirmed', payment_failed: 'failed', refunded: 'cancelled' };

/**
 * Brings data of older versions to the current schema. Every step only touches records that miss
 * the new fields, so it is safe on every start, and nothing is removed: older code still reads the data.
 */
export async function migrate(models: ShopModels) {
  const { products, categories, orders, payments, reviews } = models;
  const old = { timestamps: false };
  await products.updateMany({ type: { $exists: false }, category: 'plans' }, { type: 'service' }, old).exec();
  const listings = await products.updateMany({ status: { $exists: false } }, [{ $set: {
    type: { $ifNull: ['$type', 'product'] }, status: 'published', available: true, featured: false, originalPrice: null, image: '',
    sold: 0, likes: [], rating: null, reviewCount: 0, createdAt: { $toDate: '$_id' }, updatedAt: { $toDate: '$_id' },
  } }], old).exec();
  if (listings.modifiedCount) for (const id of await distinct(reviews, 'productId')) await refreshRating({ products, reviews }, id);
  await reviews.updateMany({ status: { $exists: false } }, { status: 'visible', title: '' }, old).exec();

  const known = new Set(await distinct(categories, 'name'));
  for (const name of (await distinct(products, 'category')).filter((c) => !known.has(c))) {
    await categories.updateOne({ name }, { $setOnInsert: { name, description: '' } }, { upsert: true }).exec();
  }

  const oldOrders = await orders.find({ orderStatus: { $exists: false } }).lean().exec();
  for (const o of oldOrders) {
    await payments.updateOne({ orderId: String(o._id) }, { $setOnInsert: {
      reference: `PAY-${o.receiptNumber}`, receiptNumber: o.receiptNumber, userId: o.userId, provider: 'sandbox', method: o.paymentMethod, label: o.paymentLabel,
      amount: o.total, currency: 'USD', status: PAYMENT_OF[o.status], reason: o.failureReason ?? null, demo: false, createdAt: o.createdAt, updatedAt: o.createdAt,
    } }, { upsert: true, timestamps: false }).exec();
    await orders.updateOne({ _id: o._id }, { orderStatus: ORDER_OF[o.status], deliveryFee: 0, currency: 'USD', customer: null, demo: false }, old).exec();
  }
  if (listings.modifiedCount || oldOrders.length) new Logger('Migration').log(`${listings.modifiedCount} listings and ${oldOrders.length} orders updated`);
}
