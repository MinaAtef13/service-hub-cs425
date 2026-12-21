import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { FilterQuery, Model } from 'mongoose';
import { CheckoutDto, ProductQuery } from './dto';
import { NotificationsClient } from './notifications.client';
import { PaymentSandbox } from './payment.sandbox';
import { Cart, CartDocument, CartItem, Order, OrderDocument, OrderLine, Product, ProductDocument } from './schemas';

const TAX_PERCENT = 14;
const MAX_PER_PRODUCT = 20;
const SEED: Product[] = [
  { sku: 'SUB-TEAM', name: 'Team Plan (1 month)', category: 'plans', description: 'Unlimited projects for one team', price: 2900, stock: 1000 },
  { sku: 'SUB-PRO', name: 'Pro Plan (1 month)', category: 'plans', description: 'Reports and priority support', price: 4900, stock: 1000 },
  { sku: 'HW-KEYB', name: 'Mechanical Keyboard', category: 'hardware', description: 'Compact keyboard for the office', price: 7550, stock: 50 },
  { sku: 'HW-MOUSE', name: 'Wireless Mouse', category: 'hardware', description: 'Quiet mouse with USB receiver', price: 2499, stock: 50 },
  { sku: 'HW-CAM', name: 'Meeting Webcam', category: 'hardware', description: '1080p webcam for remote meetings', price: 5999, stock: 50 },
  { sku: 'BK-SCRUM', name: 'Scrum Handbook', category: 'books', description: 'Short guide for agile teams', price: 1500, stock: 100 },
  { sku: 'BK-TEST', name: 'Software Testing Handbook', category: 'books', description: 'Test design techniques with examples', price: 1850, stock: 100 },
  { sku: 'HW-LAST', name: 'Limited Edition Mug', category: 'merch', description: 'Only one left', price: 999, stock: 1 },
];
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

@Injectable()
export class ShopService implements OnModuleInit {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectModel(Cart.name) private readonly carts: Model<CartDocument>,
    @InjectModel(Order.name) private readonly orders: Model<OrderDocument>,
    private readonly payments: PaymentSandbox,
    private readonly notifications: NotificationsClient,
  ) {}

  /** Adds the demo catalogue once; existing products keep their price and stock. */
  async onModuleInit() {
    await Promise.all(SEED.map((p) => this.products.updateOne({ sku: p.sku }, { $setOnInsert: p }, { upsert: true }).exec()));
  }

  // ---------- search ----------

  search(query: ProductQuery) {
    const filter: FilterQuery<ProductDocument> = {};
    if (query.q?.trim()) {
      // Escaped, so the keyword is matched as plain text and cannot inject a regular expression.
      const text = { $regex: escapeRegex(query.q.trim()), $options: 'i' };
      filter.$or = [{ name: text }, { description: text }];
    }
    if (query.category) filter.category = query.category;
    const price: Record<string, number> = {};
    if (query.minPrice !== undefined) price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) price.$lte = query.maxPrice;
    if (Object.keys(price).length) filter.price = price;
    return this.products.find(filter).sort({ name: 1 }).lean().exec();
  }

  // ---------- cart ----------

  async cart(userId: string) {
    const cart = await this.carts.findOne({ userId }).lean().exec();
    return this.price(cart?.items ?? []);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const cart = await this.carts.findOne({ userId }).lean().exec();
    const already = cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
    return this.setItem(userId, productId, already + quantity);
  }

  async setItem(userId: string, productId: string, quantity: number) {
    const product = await this.products.findById(productId).lean().exec();
    if (!product) throw new NotFoundException('Product not found');
    if (quantity > MAX_PER_PRODUCT) throw new BadRequestException(`At most ${MAX_PER_PRODUCT} of one product`);
    if (quantity > product.stock) throw new ConflictException(`Only ${product.stock} of "${product.name}" left`);
    const cart = (await this.carts.findOne({ userId }).exec()) ?? new this.carts({ userId, items: [] });
    const item = cart.items.find((i) => i.productId === productId);
    if (item) item.quantity = quantity;
    else cart.items.push({ productId, quantity });
    await cart.save();
    return this.price(cart.items);
  }

  async removeItem(userId: string, productId: string) {
    await this.carts.updateOne({ userId }, { $pull: { items: { productId } } }).exec();
    return this.cart(userId);
  }

  /** Prices always come from the database, never from the browser. */
  private async price(items: CartItem[]) {
    const products = await this.products.find({ _id: { $in: items.map((i) => i.productId) } }).lean().exec();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const lines: OrderLine[] = items.flatMap(({ productId, quantity }) => {
      const p = byId.get(productId);
      return p ? [{ productId, name: p.name, unitPrice: p.price, quantity, lineTotal: p.price * quantity }] : [];
    });
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const tax = Math.round((subtotal * TAX_PERCENT) / 100);
    return { lines, subtotal, tax, total: subtotal + tax };
  }

  // ---------- checkout ----------

  async checkout(userId: string, dto: CheckoutDto, authorization?: string) {
    // Taking the items out of the cart in one atomic step means a double click cannot order twice.
    const claimed = await this.carts.findOneAndUpdate({ userId, 'items.0': { $exists: true } }, { items: [] }).lean().exec();
    if (!claimed) throw new BadRequestException('Your cart is empty');
    const reserved: OrderLine[] = [];
    try {
      const summary = await this.price(claimed.items);
      for (const line of summary.lines) {
        const taken = await this.products.updateOne({ _id: line.productId, stock: { $gte: line.quantity } }, { $inc: { stock: -line.quantity } }).exec();
        if (!taken.modifiedCount) throw new ConflictException(`"${line.name}" is out of stock`);
        reserved.push(line);
      }
      const payment = this.payments.charge(dto);
      const order = await this.orders.create({
        ...summary, userId, paymentMethod: dto.method, paymentLabel: payment.label,
        receiptNumber: `SH-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`.toUpperCase(),
        status: payment.ok ? 'paid' : 'payment_failed', failureReason: payment.reason ?? null,
      });
      if (!payment.ok) throw new HttpException({ statusCode: 402, message: payment.reason, orderId: String(order._id) }, 402);
      await this.notifications.notify(userId, `Order ${order.receiptNumber} is confirmed`, `/orders?id=${order._id}`, authorization);
      return order;
    } catch (error) {
      // Nothing was sold: put the stock and the cart back.
      await this.restock(reserved);
      await this.carts.updateOne({ userId, items: { $size: 0 } }, { items: claimed.items }).exec();
      throw error;
    }
  }

  private async restock(lines: OrderLine[]) {
    await Promise.all(lines.map((l) => this.products.updateOne({ _id: l.productId }, { $inc: { stock: l.quantity } }).exec()));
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
    const order = await this.orders.findOneAndUpdate(
      { _id: id, userId, status: 'paid' }, { status: 'refunded', refundReason: reason, refundedAt: new Date() }, { new: true },
    ).lean().exec();
    if (!order) throw new ConflictException(`This order cannot be refunded (status: ${(await this.order(userId, id)).status})`);
    await this.restock(order.lines);
    await this.notifications.notify(userId, `Order ${order.receiptNumber} was refunded`, `/orders?id=${id}`, authorization);
    return order;
  }

  async stats() {
    const [products, orders] = await Promise.all([this.products.countDocuments(), this.orders.countDocuments({ status: 'paid' })]);
    return { products, paidOrders: orders, generatedAt: new Date().toISOString() };
  }
}
