import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { FilterQuery, Model, Types } from 'mongoose';
import { checkImage } from './check-image';
import { AdminListingQuery, AdminOrderQuery, AdminPaymentQuery, CategoryDto, ListingDto, ModerationQuery, OrderStatusDto, PageQuery, UpdateListingDto } from './dto';
import { FeedbackService } from './feedback.service';
import { distinct } from './migrations';
import { NotificationsClient } from './notifications.client';
import { Cart, CartDocument, Category, CategoryDocument, ListingComment, ListingCommentDocument, ListingRow, Order, OrderDocument, Payment, PaymentDocument, Product, ProductDocument, Report, ReportDocument, Review, ReviewDocument, Wishlist, WishlistDocument } from './schemas';
import { CURRENCY, escapeRegex, ShopService } from './shop.service';

/** Allowed next states of an order. `confirmed` and `failed` are set by the payment only. */
const NEXT: Record<string, string[]> = { pending: ['cancelled'], confirmed: ['processing', 'cancelled'], processing: ['completed', 'cancelled'] };
/** Helpers below work with every model. The full Mongoose types of all models together make the compiler very slow. */
type AnyModel = Model<any>;
type Row<T> = T & { _id: Types.ObjectId };
const given = (dto: object) => Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
const contains = (text: string) => ({ $regex: escapeRegex(text.trim()), $options: 'i' });

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectModel(Category.name) private readonly categories: Model<CategoryDocument>,
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    @InjectModel(Payment.name) private readonly payments: Model<PaymentDocument>,
    @InjectModel(Review.name) private readonly reviews: Model<ReviewDocument>,
    @InjectModel(ListingComment.name) private readonly comments: Model<ListingCommentDocument>,
    @InjectModel(Report.name) private readonly reports: Model<ReportDocument>,
    @InjectModel(Cart.name) private readonly carts: Model<CartDocument>,
    @InjectModel(Wishlist.name) private readonly wishlists: Model<WishlistDocument>,
    private readonly shop: ShopService,
    private readonly feedback: FeedbackService,
    private readonly notifications: NotificationsClient,
  ) {}

  private async page<T>(model: AnyModel, filter: object, query: PageQuery, projection = {}): Promise<{ items: Row<T>[]; total: number; page: number; pages: number }> {
    const [page, limit] = [query.page ?? 1, query.limit ?? 20];
    const [items, total] = await Promise.all([
      model.find(filter, projection).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean<Row<T>[]>().exec(),
      model.countDocuments(filter).exec(),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  // ---------- dashboard ----------

  async stats() {
    const count = async (model: AnyModel, field: string) => Object.fromEntries(
      (await model.aggregate<{ _id: string; n: number }>([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }])).map((r) => [r._id, r.n]));
    const [listings, types, orderStates, paymentStates, categories, revenue, recentOrders, popular, recentReviews] = await Promise.all([
      count(this.products, 'status'), count(this.products, 'type'), count(this.orders, 'orderStatus'), count(this.payments, 'status'),
      this.categories.countDocuments().exec(),
      this.payments.aggregate<{ total: number }>([{ $match: { status: 'succeeded' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      this.orders.find({}, { receiptNumber: 1, userId: 1, total: 1, orderStatus: 1, status: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(5).lean().exec(),
      this.products.find({ sold: { $gt: 0 } }, { name: 1, type: 1, sold: 1, rating: 1 }).sort({ sold: -1 }).limit(5).lean().exec(),
      this.reviews.find({}, { productId: 1, userId: 1, rating: 1, body: 1, status: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(5).lean().exec(),
    ]);
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    return {
      currency: CURRENCY,
      listings: { total: sum(listings), published: listings.published ?? 0, draft: listings.draft ?? 0, archived: listings.archived ?? 0, products: types.product ?? 0, services: types.service ?? 0 },
      categories,
      orders: { total: sum(orderStates), ...Object.fromEntries(['pending', 'confirmed', 'processing', 'completed', 'cancelled', 'failed'].map((s) => [s, orderStates[s] ?? 0])) },
      payments: { total: sum(paymentStates), ...Object.fromEntries(['succeeded', 'pending', 'failed', 'cancelled', 'refunded'].map((s) => [s, paymentStates[s] ?? 0])) },
      revenue: revenue[0]?.total ?? 0,
      recentOrders, popular, recentReviews: await this.withListing(recentReviews), generatedAt: new Date().toISOString(),
    };
  }

  private async withListing<T extends { productId: string }>(rows: T[]) {
    const listings = await this.products.find({ _id: { $in: rows.map((r) => r.productId) } }, { name: 1 }).lean().exec();
    const names = new Map(listings.map((l) => [String(l._id), l.name]));
    return rows.map((r) => ({ ...r, listing: names.get(r.productId) ?? 'Deleted listing' }));
  }

  // ---------- listings ----------

  async listListings(query: AdminListingQuery) {
    const filter: FilterQuery<ProductDocument> = {};
    if (query.q?.trim()) filter.$or = [{ name: contains(query.q) }, { sku: contains(query.q) }];
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.type) filter.type = query.type;
    const result = await this.page<Product>(this.products, filter, query, { image: 0 });
    return { ...result, items: await this.shop.present(result.items) };
  }

  /** Rules that depend on more than one field, so they are checked on the complete listing. */
  private async check(listing: { type: string; stock: number | null; price: number; originalPrice: number | null; category: string; image: string }) {
    if (listing.type === 'product' && listing.stock === null) throw new BadRequestException('A product needs a stock quantity');
    if (listing.originalPrice !== null && listing.originalPrice <= listing.price) throw new BadRequestException('The price before the discount must be higher than the price');
    if (!(await this.categories.exists({ name: listing.category }))) throw new BadRequestException('This category does not exist');
  }

  async createListing(dto: ListingDto) {
    // Fields that were not sent exist on the DTO as undefined and would replace the defaults, for example "draft".
    const listing = { originalPrice: null, stock: null, image: '', status: 'draft', ...(given(dto) as ListingDto) };
    await this.check(listing);
    if (listing.image) checkImage(listing.image);
    const created = await this.products.create({ ...listing, sku: `L-${Date.now().toString(36)}-${randomBytes(2).toString('hex')}`.toUpperCase() });
    return this.one(String(created._id));
  }

  async updateListing(id: string, dto: UpdateListingDto) {
    const listing = await this.products.findById(id).exec();
    if (!listing) throw new NotFoundException('Listing not found');
    listing.set(given(dto));
    await this.check(listing);
    if (dto.image) checkImage(dto.image);
    await listing.save();
    return this.one(id);
  }

  private async one(id: string) {
    const [listing] = await this.shop.present(await this.products.find({ _id: id }, { image: 0 }).lean<ListingRow[]>().exec());
    return listing;
  }

  /** Listings that somebody ordered are archived instead, so old orders and reviews keep their meaning. */
  async deleteListing(id: string) {
    if (!(await this.products.exists({ _id: id }))) throw new NotFoundException('Listing not found');
    if (await this.orders.exists({ 'lines.productId': id })) throw new ConflictException('This listing was ordered before. Archive it instead.');
    await this.products.deleteOne({ _id: id }).exec();
    const texts = [...(await distinct(this.reviews, '_id', { productId: id })), ...(await distinct(this.comments, '_id', { productId: id }))];
    await Promise.all([
      this.reviews.deleteMany({ productId: id }).exec(), this.comments.deleteMany({ productId: id }).exec(), this.reports.deleteMany({ targetId: { $in: texts } }).exec(),
      this.carts.updateMany({ 'items.productId': id }, { $pull: { items: { productId: id } } }).exec(), this.wishlists.updateMany({ productIds: id }, { $pull: { productIds: id } }).exec(),
    ]);
    return { deleted: true };
  }

  // ---------- categories ----------

  private duplicate(error: unknown): never {
    if ((error as { code?: number }).code === 11000) throw new ConflictException('This category already exists');
    throw error;
  }

  async createCategory(dto: CategoryDto) {
    await this.checkCategoryName(dto.name);
    return this.categories.create(dto).catch((error) => this.duplicate(error));
  }

  /** "design" and "Design" would look like the same category to a customer. */
  private async checkCategoryName(name: string, id?: string) {
    if (await this.categories.exists({ name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' }, ...(id ? { _id: { $ne: id } } : {}) })) throw new ConflictException('This category already exists');
  }

  /** A new name is also written to the listings of the category. */
  async updateCategory(id: string, dto: CategoryDto) {
    await this.checkCategoryName(dto.name, id);
    const old = await this.categories.findByIdAndUpdate(id, dto).lean().exec();
    if (!old) throw new NotFoundException('Category not found');
    if (old.name !== dto.name) await this.products.updateMany({ category: old.name }, { category: dto.name }).exec();
    return this.categories.findById(id).lean().exec();
  }

  async deleteCategory(id: string) {
    const category = await this.categories.findById(id).lean().exec();
    if (!category) throw new NotFoundException('Category not found');
    const used = await this.products.countDocuments({ category: category.name }).exec();
    if (used) throw new ConflictException(`This category still has ${used} listings`);
    await this.categories.deleteOne({ _id: id }).exec();
    return { deleted: true };
  }

  // ---------- orders and payments ----------

  listOrders(query: AdminOrderQuery) {
    const filter: FilterQuery<OrderDocument> = {};
    if (query.orderStatus) filter.orderStatus = query.orderStatus;
    if (query.q?.trim()) filter.$or = [{ receiptNumber: contains(query.q) }, { userId: contains(query.q) }];
    return this.page<Order>(this.orders, filter, query);
  }

  async setOrderStatus(id: string, { orderStatus }: OrderStatusDto, authorization?: string) {
    const order = await this.orders.findById(id).lean().exec();
    if (!order) throw new NotFoundException('Order not found');
    if (!NEXT[order.orderStatus]?.includes(orderStatus)) throw new ConflictException(`An order that is ${order.orderStatus} cannot become ${orderStatus}`);
    if (orderStatus === 'cancelled') return this.shop.giveBack(order, 'Cancelled by the shop', authorization, 'was cancelled by the shop');
    const updated = await this.orders.findOneAndUpdate({ _id: id, orderStatus: order.orderStatus, status: order.status }, { orderStatus }, { new: true }).lean().exec();
    if (!updated) throw new ConflictException('This order was just changed. Load it again.');
    await this.notifications.notify(order.userId, `Order ${order.receiptNumber} is now ${orderStatus}`, `/orders?id=${id}`, authorization);
    return updated;
  }

  listPayments(query: AdminPaymentQuery) {
    return this.page<Payment>(this.payments, query.status ? { status: query.status } : {}, query);
  }

  // ---------- moderation ----------

  async listTexts(kind: 'reviews' | 'comments', query: ModerationQuery) {
    const model = (kind === 'reviews' ? this.reviews : this.comments) as AnyModel;
    const filter = query.reported === 'true' ? { _id: { $in: await distinct(this.reports, 'targetId', { kind: kind.slice(0, -1) }) } } : {};
    const result = await this.page<Review>(model, filter, query);
    const reports = await this.reports.find({ targetId: { $in: result.items.map((i) => String(i._id)) } }, { targetId: 1, reason: 1 }).lean().exec();
    const items = (await this.withListing(result.items)).map((item) => ({ ...item, reports: reports.filter((r) => r.targetId === String(item._id)).map((r) => r.reason) }));
    return { ...result, items };
  }

  async moderate(kind: 'reviews' | 'comments', id: string, status: 'visible' | 'hidden') {
    const model = (kind === 'reviews' ? this.reviews : this.comments) as AnyModel;
    const updated = await model.findByIdAndUpdate(id, { status }, { new: true, timestamps: false }).lean<Row<Review>>().exec();
    if (!updated) throw new NotFoundException('Not found');
    await this.reports.deleteMany({ targetId: id }).exec(); // the reports are answered with this decision
    if (kind === 'reviews') await this.feedback.refresh(updated.productId);
    return updated;
  }
}
