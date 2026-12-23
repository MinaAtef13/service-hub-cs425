import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { FilterQuery, Model } from 'mongoose';
import { CatalogueQuery, CheckoutDto, ProductQuery } from './dto';
import { migrate } from './migrations';
import { NotificationsClient } from './notifications.client';
import { once } from './once';
import { PaymentProvider, PaymentResult } from './payment.provider';
import { Cart, CartDocument, CartItem, Category, CategoryDocument, ListingComment, ListingCommentDocument, ListingRow, Order, OrderDocument, OrderLine, Payment, PaymentDocument, Product, ProductDocument, PublicListing, Review, ReviewDocument, Wishlist, WishlistDocument } from './schemas';
import { seedDemo } from './seed';

const TAX_PERCENT = 14;
const MAX_PER_PRODUCT = 20;
/** The catalogue every installation starts with. The larger sample catalogue is in seed.ts. */
const SEED = [
  { sku: 'SUB-TEAM', name: 'Team Plan (1 month)', category: 'plans', description: 'Unlimited projects for one team', price: 2900, stock: 1000 },
  { sku: 'SUB-PRO', name: 'Pro Plan (1 month)', category: 'plans', description: 'Reports and priority support', price: 4900, stock: 1000 },
  { sku: 'HW-KEYB', name: 'Mechanical Keyboard', category: 'hardware', description: 'Compact keyboard for the office', price: 7550, stock: 50 },
  { sku: 'HW-MOUSE', name: 'Wireless Mouse', category: 'hardware', description: 'Quiet mouse with USB receiver', price: 2499, stock: 50 },
  { sku: 'HW-CAM', name: 'Meeting Webcam', category: 'hardware', description: '1080p webcam for remote meetings', price: 5999, stock: 50 },
  { sku: 'BK-SCRUM', name: 'Scrum Handbook', category: 'books', description: 'Short guide for agile teams', price: 1500, stock: 100 },
  { sku: 'BK-TEST', name: 'Software Testing Handbook', category: 'books', description: 'Test design techniques with examples', price: 1850, stock: 100 },
  { sku: 'HW-LAST', name: 'Limited Edition Mug', category: 'merch', description: 'Only one left', price: 999, stock: 1 },
];
/** Discount codes: `percent` of the subtotal or a fixed `amount` in cents. */
const COUPONS: Record<string, { percent?: number; amount?: number; minimum?: number; expires?: string }> = {
  SAVE10: { percent: 10 },
  WELCOME5: { amount: 500, minimum: 2000 },
  SUMMER24: { percent: 20, expires: '2024-09-01' },
};
const SORT: Record<string, Record<string, 1 | -1>> = {
  name: { name: 1 }, price_asc: { price: 1, name: 1 }, price_desc: { price: -1, name: 1 }, rating: { rating: -1, reviewCount: -1, name: 1 },
  newest: { createdAt: -1, name: 1 }, bestselling: { sold: -1, name: 1 },
};
/** Fields that never leave the service in a list: the picture is large and the likes are email addresses. */
const LIST_FIELDS = { image: 0 } as const;
export const CURRENCY = process.env.CURRENCY || 'USD';
const DELIVERY_FEE = Math.max(0, Math.round(Number(process.env.DELIVERY_FEE_CENTS) || 0));
/** Orders that a customer can still cancel. */
const CANCELLABLE = ['pending', 'confirmed'];
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class ShopService implements OnModuleInit {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectModel(Cart.name) private readonly carts: Model<CartDocument>,
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    @InjectModel(Review.name) private readonly reviewModel: Model<ReviewDocument>,
    @InjectModel(Wishlist.name) private readonly wishlists: Model<WishlistDocument>,
    @InjectModel(Category.name) private readonly categories: Model<CategoryDocument>,
    @InjectModel(Payment.name) private readonly payments: Model<PaymentDocument>,
    @InjectModel(ListingComment.name) private readonly comments: Model<ListingCommentDocument>,
    private readonly provider: PaymentProvider,
    private readonly notifications: NotificationsClient,
  ) {}

  /** Adds the first catalogue once; existing products keep their price and stock. */
  async onModuleInit() {
    const models = { products: this.products, categories: this.categories, orders: this.orders, payments: this.payments, reviews: this.reviewModel, comments: this.comments };
    await once(this.products.db, 'catalogue-1', async () => {
      // The unique indexes must exist before the first insert.
      await Promise.all(Object.values(models).map((model) => (model as Model<unknown>).init()));
      await Promise.all(SEED.map((p) => this.products.updateOne({ sku: p.sku }, { $setOnInsert: { ...p, type: p.category === 'plans' ? 'service' : 'product' } }, { upsert: true }).exec()));
      await migrate(models);
    });
    await migrate(models); // cheap, and it also reaches records that an older version wrote in the meantime
    if (process.env.SEED_FORCE === 'true') await seedDemo(models, false);
    else if (process.env.SEED_DEMO === 'true') await once(this.products.db, 'demo-1', () => seedDemo(models, true));
  }

  // ---------- catalogue ----------

  private filter(query: ProductQuery): FilterQuery<ProductDocument> {
    const and: FilterQuery<ProductDocument>[] = [{ status: 'published' }];
    if (query.q?.trim()) {
      // Escaped, so the keyword is matched as plain text and cannot inject a regular expression.
      const text = { $regex: escapeRegex(query.q.trim()), $options: 'i' };
      and.push({ $or: [{ name: text }, { description: text }, { category: text }] });
    }
    if (query.category) and.push({ category: query.category });
    if (query.type) and.push({ type: query.type });
    if (query.minPrice !== undefined) and.push({ price: { $gte: query.minPrice } });
    if (query.maxPrice !== undefined) and.push({ price: { $lte: query.maxPrice } });
    if (query.minRating !== undefined) and.push({ rating: { $gte: query.minRating } });
    if (query.featured === 'true') and.push({ featured: true });
    if (query.onSale === 'true') and.push({ $expr: { $gt: ['$originalPrice', '$price'] } });
    if (query.inStock === 'true') and.push({ available: true, $or: [{ stock: null }, { stock: { $gt: 0 } }] });
    return { $and: and };
  }

  async catalogue(query: CatalogueQuery) {
    const [page, limit, filter] = [query.page ?? 1, query.limit ?? 12, this.filter(query)];
    const [items, total] = await Promise.all([
      this.products.find(filter, LIST_FIELDS).sort({ ...SORT[query.sort ?? 'name'], _id: 1 }).skip((page - 1) * limit).limit(limit).lean<ListingRow[]>().exec(),
      this.products.countDocuments(filter).exec(),
    ]);
    return { items: await this.present(items), total, page, pages: Math.max(1, Math.ceil(total / limit)), currency: CURRENCY };
  }

  /** The whole result as a plain list, for clients that do not use pages. */
  async search(query: ProductQuery) {
    return (await this.catalogue({ ...query, page: 1, limit: 200 })).items;
  }

  /** Public form of listings: a link instead of the picture, and the number of likes instead of who liked. */
  async present(listings: ListingRow[]): Promise<PublicListing[]> {
    const withImage = new Set((await this.products.find({ _id: { $in: listings.map((l) => l._id) }, image: { $gt: '' } }, { _id: 1 }).lean<{ _id: unknown }[]>().exec()).map((l) => String(l._id)));
    return listings.map(({ likes, image, ...listing }) => ({
      ...listing, likeCount: likes?.length ?? 0,
      imageUrl: withImage.has(String(listing._id)) ? `/shop/public/products/${listing._id}/image?v=${listing.updatedAt?.getTime() ?? 0}` : null,
    }));
  }

  async publicCategories() {
    const [all, counts] = await Promise.all([
      this.categories.find().sort({ name: 1 }).lean().exec(),
      this.products.aggregate<{ _id: string; count: number }>([{ $match: { status: 'published' } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
    ]);
    const byName = new Map(counts.map((c) => [c._id, c.count]));
    return all.map(({ _id, name, description }) => ({ _id, name, description, count: byName.get(name) ?? 0 }));
  }

  /** The groups on the home page. */
  async highlights() {
    const [featured, newest, popular, discounted] = await Promise.all([
      this.catalogue({ featured: 'true', sort: 'bestselling', limit: 4 }), this.catalogue({ sort: 'newest', limit: 4 }),
      this.catalogue({ sort: 'bestselling', limit: 4 }), this.catalogue({ onSale: 'true', sort: 'bestselling', limit: 4 }),
    ]);
    return { featured: featured.items, newest: newest.items, popular: popular.items.filter((p) => p.sold), discounted: discounted.items };
  }

  async listing(id: string) {
    const listing = await this.published(id);
    const related = await this.products.find({ status: 'published', category: listing.category, _id: { $ne: listing._id } }, LIST_FIELDS).sort({ sold: -1, name: 1 }).limit(4).lean<ListingRow[]>().exec();
    const [[product], relatedItems] = await Promise.all([this.present([listing]), this.present(related)]);
    return { ...product, related: relatedItems, currency: CURRENCY };
  }

  /** A listing that customers may see. Drafts and archived listings answer 404, like listings that never existed. */
  async published(id: string) {
    const listing = await this.products.findOne({ _id: id, status: 'published' }, LIST_FIELDS).lean<ListingRow>().exec();
    if (!listing) throw new NotFoundException('Product not found');
    return listing;
  }

  async image(id: string) {
    const listing = await this.products.findById(id, { image: 1 }).lean().exec();
    const match = /^data:(image\/\w+);base64,(.+)$/.exec(listing?.image ?? '');
    if (!match) throw new NotFoundException('This listing has no picture');
    return { type: match[1], data: Buffer.from(match[2], 'base64') };
  }

  // ---------- wishlist ----------

  async wishlist(userId: string) {
    const list = await this.wishlists.findOne({ userId }).lean().exec();
    const products = await this.products.find({ _id: { $in: list?.productIds ?? [] }, status: 'published' }, LIST_FIELDS).sort({ name: 1 }).lean<ListingRow[]>().exec();
    return (await this.present(products)).map((p) => ({ ...p, orderable: p.available && p.stock !== 0 }));
  }

  async wish(userId: string, productId: string) {
    await this.published(productId);
    await this.wishlists.updateOne({ userId }, { $addToSet: { productIds: productId } }, { upsert: true }).exec();
    return this.wishlist(userId);
  }

  async unwish(userId: string, productId: string) {
    await this.wishlists.updateOne({ userId }, { $pull: { productIds: productId } }).exec();
    return this.wishlist(userId);
  }

  // ---------- cart ----------

  async cart(userId: string) {
    const cart = await this.carts.findOne({ userId }).lean().exec();
    return this.price(cart?.items ?? [], cart?.coupon);
  }

  async clearCart(userId: string) {
    await this.carts.updateOne({ userId }, { items: [], coupon: null }).exec();
    return this.cart(userId);
  }

  async applyCoupon(userId: string, rawCode: string) {
    const code = rawCode.toUpperCase();
    const coupon = Object.hasOwn(COUPONS, code) ? COUPONS[code] : undefined;
    if (!coupon) throw new BadRequestException('This coupon code does not exist');
    if (coupon.expires && Date.parse(coupon.expires) < Date.now()) throw new BadRequestException('This coupon has expired');
    const { subtotal } = await this.cart(userId);
    if (!subtotal) throw new BadRequestException('Your cart is empty');
    if (subtotal < (coupon.minimum ?? 0)) throw new BadRequestException(`This coupon needs an order of at least $${((coupon.minimum ?? 0) / 100).toFixed(2)}`);
    await this.carts.updateOne({ userId }, { coupon: code }).exec();
    return this.cart(userId);
  }

  async removeCoupon(userId: string) {
    await this.carts.updateOne({ userId }, { coupon: null }).exec();
    return this.cart(userId);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const cart = await this.carts.findOne({ userId }).lean().exec();
    const already = cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
    return this.setItem(userId, productId, already + quantity);
  }

  async setItem(userId: string, productId: string, quantity: number) {
    const product = await this.published(productId);
    if (!product.available) throw new ConflictException(`"${product.name}" is not available at the moment`);
    if (quantity > MAX_PER_PRODUCT) throw new BadRequestException(`At most ${MAX_PER_PRODUCT} of one product`);
    if (product.stock !== null && quantity > product.stock) throw new ConflictException(`Only ${product.stock} of "${product.name}" left`);
    const cart = (await this.carts.findOne({ userId }).exec()) ?? new this.carts({ userId, items: [] });
    const item = cart.items.find((i) => i.productId === productId);
    if (item) Object.assign(item, { quantity, priceSeen: product.price });
    else cart.items.push({ productId, quantity, priceSeen: product.price });
    await cart.save();
    return this.price(cart.items, cart.coupon);
  }

  async removeItem(userId: string, productId: string) {
    await this.carts.updateOne({ userId }, { $pull: { items: { productId } } }).exec();
    return this.cart(userId);
  }

  /** Prices always come from the database, never from the browser. Items that cannot be ordered any more are listed apart and cost nothing. */
  private async price(items: CartItem[], code?: string | null) {
    const products = await this.products.find({ _id: { $in: items.map((i) => i.productId) } }, LIST_FIELDS).lean<ListingRow[]>().exec();
    const byId = new Map((await this.present(products)).map((p) => [String(p._id), p]));
    const lines: (OrderLine & { imageUrl: string | null; type: string; oldPrice: number | null })[] = [];
    const unavailable: { productId: string; name: string; reason: string }[] = [];
    for (const { productId, quantity, priceSeen } of items) {
      const p = byId.get(productId);
      if (!p || p.status !== 'published' || !p.available || p.stock === 0) {
        unavailable.push({ productId, name: p?.name ?? 'Removed listing', reason: p?.stock === 0 && p.status === 'published' && p.available ? 'Out of stock' : 'Not available any more' });
        continue;
      }
      lines.push({ productId, name: p.name, unitPrice: p.price, quantity, lineTotal: p.price * quantity, type: p.type, imageUrl: p.imageUrl, oldPrice: priceSeen != null && priceSeen !== p.price ? priceSeen : null });
    }
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    // The minimum is checked again here, because items can be removed after the coupon was entered.
    const coupon = code ? COUPONS[code] : undefined;
    const valid = coupon && subtotal >= (coupon.minimum ?? 0);
    const discount = valid ? Math.min(subtotal, coupon.amount ?? Math.round((subtotal * (coupon.percent ?? 0)) / 100)) : 0;
    const tax = Math.round(((subtotal - discount) * TAX_PERCENT) / 100);
    const needsDelivery = lines.some((l) => l.type === 'product');
    const deliveryFee = needsDelivery ? DELIVERY_FEE : 0;
    return { lines, unavailable, needsDelivery, subtotal, discount, coupon: valid ? code! : null, tax, deliveryFee, total: subtotal - discount + tax + deliveryFee, currency: CURRENCY };
  }

  // ---------- checkout ----------

  async checkout(userId: string, dto: CheckoutDto, authorization?: string, idempotencyKey?: string) {
    const again = idempotencyKey ? await this.repeated(userId, idempotencyKey) : null;
    if (again) return again;
    // Checked before the cart is taken, so a missing address does not touch anything.
    const preview = await this.cart(userId);
    if (preview.unavailable.length) throw new ConflictException(`Remove what is not available: ${preview.unavailable.map((u) => u.name).join(', ')}`);
    if (preview.needsDelivery && !dto.customer?.address) throw new BadRequestException('Name, phone and delivery address are needed for products');

    // Taking the items out of the cart in one atomic step means a double click cannot order twice.
    const claimed = await this.carts.findOneAndUpdate({ userId, 'items.0': { $exists: true } }, { items: [], coupon: null }).lean().exec();
    if (!claimed) throw new BadRequestException('Your cart is empty');
    const reserved: OrderLine[] = [];
    const receiptNumber = `SH-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`.toUpperCase();
    let charged = false;
    try {
      const { lines: priced, unavailable, ...summary } = await this.price(claimed.items, claimed.coupon);
      if (unavailable.length) throw new ConflictException(`"${unavailable[0].name}" is not available any more`);
      const lines: OrderLine[] = priced.map(({ productId, name, unitPrice, quantity, lineTotal, type }) => ({ productId, name, unitPrice, quantity, lineTotal, type }));
      for (const line of lines) {
        const taken = await this.products.updateOne(
          { _id: line.productId, status: 'published', available: true, $or: [{ stock: null }, { stock: { $gte: line.quantity } }] },
          [{ $set: { stock: { $cond: [{ $eq: ['$stock', null] }, null, { $subtract: ['$stock', line.quantity] }] } } }], { timestamps: false },
        ).exec();
        if (!taken.matchedCount) throw new ConflictException(`"${line.name}" is out of stock`);
        reserved.push(line);
      }
      const payment = await this.provider.charge(dto, `PAY-${receiptNumber}`);
      charged = payment.outcome === 'succeeded';
      const order = await this.record(userId, dto, { ...summary, lines, receiptNumber }, payment, idempotencyKey);
      charged = false; // the saved order is responsible for the payment from here on
      if (payment.outcome !== 'succeeded' && payment.outcome !== 'pending') {
        const status = payment.outcome === 'timeout' ? 504 : 402;
        throw new HttpException({ statusCode: status, message: payment.reason, orderId: String(order._id) }, status);
      }
      if (payment.outcome === 'succeeded') await this.countSales(lines, 1);
      const text = payment.outcome === 'succeeded' ? `Order ${order.receiptNumber} is confirmed` : `Order ${order.receiptNumber} is waiting for its payment`;
      await this.notifications.notify(userId, text, `/orders?id=${order._id}`, authorization);
      return order;
    } catch (error) {
      // Nothing was sold: return the money, and put the stock and the cart back.
      if (charged) await this.provider.refund(`PAY-${receiptNumber}`);
      await this.restock(reserved);
      await this.carts.updateOne({ userId, items: { $size: 0 } }, { items: claimed.items, coupon: claimed.coupon ?? null }).exec();
      const twin = idempotencyKey && (error as { code?: number }).code === 11000 ? await this.repeated(userId, idempotencyKey) : null;
      if (!twin) throw error;
      await this.clearCart(userId);
      return twin;
    }
  }

  /** The order that this browser already created with the same key. A failed one may be tried again with a new key. */
  private repeated(userId: string, idempotencyKey: string) {
    return this.orders.findOne({ userId, idempotencyKey }).lean().exec();
  }

  /** Saves the order and its payment record. */
  private async record(userId: string, dto: CheckoutDto, summary: Partial<Order>, payment: PaymentResult, idempotencyKey?: string) {
    const states = { succeeded: ['paid', 'confirmed'], pending: ['payment_pending', 'pending'], failed: ['payment_failed', 'failed'], timeout: ['payment_failed', 'failed'], cancelled: ['payment_cancelled', 'cancelled'] };
    const [status, orderStatus] = states[payment.outcome];
    const { name, phone, address = '', notes = '' } = dto.customer ?? { name: '', phone: '' };
    const order = await this.orders.create({
      ...summary, userId, paymentMethod: dto.method, paymentLabel: payment.label, status, orderStatus,
      failureReason: payment.reason ?? null, customer: dto.customer ? { name, phone, address, notes } : null,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    });
    try {
      await this.payments.create({
        reference: `PAY-${order.receiptNumber}`, orderId: String(order._id), receiptNumber: order.receiptNumber, userId, provider: this.provider.name,
        method: dto.method, label: payment.label, amount: order.total, currency: order.currency, reason: payment.reason ?? null,
        status: payment.outcome === 'timeout' ? 'failed' : payment.outcome,
      });
    } catch (error) {
      // An order without its payment record would be inconsistent, so neither is kept.
      await this.orders.deleteOne({ _id: order._id }).exec();
      throw error;
    }
    return order;
  }

  /** Listings without a limit keep `null`. */
  private async restock(lines: OrderLine[]) {
    await Promise.all(lines.map((l) => this.products.updateOne({ _id: l.productId, stock: { $ne: null } }, { $inc: { stock: l.quantity } }, { timestamps: false }).exec()));
  }

  private async countSales(lines: OrderLine[], sign: 1 | -1) {
    await Promise.all(lines.map((l) => this.products.updateOne({ _id: l.productId }, { $inc: { sold: sign * l.quantity } }, { timestamps: false }).exec()));
  }

  // ---------- orders ----------

  listOrders(userId: string) {
    return this.orders.find({ userId }).sort({ createdAt: -1 }).lean().exec();
  }

  /** Another user's order answers 404, the same as an order that does not exist. */
  async order(userId: string, id: string) {
    const order = await this.orders.findOne({ _id: id, userId }).lean().exec();
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async refund(userId: string, id: string, reason: string, authorization?: string) {
    const order = await this.orders.findOne({ _id: id, userId }).lean().exec();
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'paid') throw new ConflictException(`This order cannot be refunded (status: ${order.status})`);
    return this.giveBack(order, reason, authorization, 'was refunded');
  }

  async cancel(userId: string, id: string, authorization?: string) {
    const order = await this.order(userId, id);
    if (!CANCELLABLE.includes(order.orderStatus)) throw new ConflictException(`This order cannot be cancelled (status: ${order.orderStatus})`);
    return this.giveBack(order, 'Cancelled by the customer', authorization, 'was cancelled');
  }

  /**
   * Ends an order and returns the money and the stock. The old states are part of the query, so of two
   * requests at the same moment only one succeeds. A completed order stays completed when it is refunded.
   */
  async giveBack(order: Pick<Order, 'userId' | 'status' | 'orderStatus' | 'lines' | 'receiptNumber'> & { _id: unknown }, reason: string, authorization: string | undefined, text: string) {
    const paid = order.status === 'paid';
    const changes = {
      status: paid ? 'refunded' : 'payment_cancelled', orderStatus: order.orderStatus === 'completed' ? 'completed' : 'cancelled',
      ...(paid ? { refundReason: reason, refundedAt: new Date() } : { failureReason: reason }),
    };
    const updated = await this.orders.findOneAndUpdate({ _id: order._id, status: order.status, orderStatus: order.orderStatus }, changes, { new: true }).lean().exec();
    if (!updated) throw new ConflictException('This order was just changed. Load it again.');
    if (paid) await this.provider.refund(`PAY-${order.receiptNumber}`);
    await this.payments.updateOne({ orderId: String(order._id) }, { status: paid ? 'refunded' : 'cancelled', reason }).exec();
    await this.restock(order.lines);
    if (paid) await this.countSales(order.lines, -1);
    await this.notifications.notify(order.userId, `Order ${order.receiptNumber} ${text}`, `/orders?id=${order._id}`, authorization);
    return updated;
  }

  /** Asks the payment provider what happened to a pending payment and updates the order. */
  async verifyPayment(userId: string, id: string, authorization?: string) {
    const order = await this.order(userId, id);
    if (order.status !== 'payment_pending') return order;
    const result = await this.provider.verify(`PAY-${order.receiptNumber}`);
    if (result === 'pending') return order;
    const ok = result === 'succeeded';
    const updated = await this.orders.findOneAndUpdate(
      { _id: id, status: 'payment_pending' }, ok ? { status: 'paid', orderStatus: 'confirmed' } : { status: 'payment_failed', orderStatus: 'failed', failureReason: 'The payment failed' }, { new: true },
    ).lean().exec();
    if (!updated) return this.order(userId, id);
    await this.payments.updateOne({ orderId: id }, { status: result }).exec();
    if (ok) await this.countSales(order.lines, 1);
    else await this.restock(order.lines);
    await this.notifications.notify(userId, `The payment of order ${order.receiptNumber} ${ok ? 'succeeded' : 'failed'}`, `/orders?id=${id}`, authorization);
    return updated;
  }

  listPayments(userId: string) {
    return this.payments.find({ userId }).sort({ createdAt: -1 }).limit(200).lean().exec();
  }

  async stats() {
    const [products, orders] = await Promise.all([this.products.countDocuments({ status: 'published' }), this.orders.countDocuments({ status: 'paid' })]);
    return { products, paidOrders: orders, generatedAt: new Date().toISOString() };
  }
}
