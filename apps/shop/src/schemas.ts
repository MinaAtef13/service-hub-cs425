import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export const LISTING_TYPES = ['service', 'product'] as const;
export const LISTING_STATUSES = ['published', 'draft', 'archived'] as const;

@Schema({ collection: 'categories', timestamps: true })
export class Category {
  @Prop({ required: true, unique: true, trim: true }) name!: string;
  @Prop({ default: '' }) description!: string;
}
export type CategoryDocument = HydratedDocument<Category>;
export const CategorySchema = SchemaFactory.createForClass(Category);

/** A listing of the catalogue: a physical product or a service. All money is in whole cents. */
@Schema({ collection: 'products', timestamps: true })
export class Product {
  @Prop({ required: true, unique: true }) sku!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true }) category!: string;
  @Prop({ required: true }) description!: string;
  @Prop({ required: true, min: 0 }) price!: number;
  /** Pieces in stock, or open booking slots of a service. `null` means no limit, which only services can have. */
  @Prop({ type: Number, default: null, min: 0 }) stock!: number | null;
  @Prop({ required: true, enum: LISTING_TYPES, default: 'product' }) type!: string;
  @Prop({ required: true, enum: LISTING_STATUSES, default: 'published' }) status!: string;
  /** Switched off by an administrator: the listing is shown but cannot be ordered. */
  @Prop({ default: true }) available!: boolean;
  @Prop({ default: false }) featured!: boolean;
  /** Price before a discount. */
  @Prop({ type: Number, default: null }) originalPrice!: number | null;
  /** Picture as a data URL, checked by checkImage(). It is sent by its own endpoint, never inside lists. */
  @Prop({ default: '' }) image!: string;
  /** Kept up to date by the service, so lists can be sorted and filtered by the database. */
  @Prop({ type: Number, default: null }) rating!: number | null;
  @Prop({ default: 0 }) reviewCount!: number;
  @Prop({ default: 0 }) sold!: number;
  @Prop({ type: [String], default: [] }) likes!: string[];
  createdAt!: Date;
  updatedAt!: Date;
}
export type ProductDocument = HydratedDocument<Product>;
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ status: 1, category: 1, price: 1 });
ProductSchema.index({ status: 1, createdAt: -1 });
ProductSchema.index({ status: 1, sold: -1 });

/** A listing as plain data. Written down here because the types that Mongoose infers for lean() are extremely long. */
export type ListingRow = Product & { _id: Types.ObjectId };
/** What customers see: a link instead of the picture, and a number instead of the people who like it. */
export type PublicListing = Omit<ListingRow, 'likes' | 'image'> & { likeCount: number; imageUrl: string | null };

@Schema({ _id: false })
export class CartItem {
  @Prop({ required: true }) productId!: string;
  @Prop({ required: true, min: 1 }) quantity!: number;
  /** Price when the item was added, only used to tell the customer that it changed. */
  @Prop({ type: Number, default: null }) priceSeen?: number | null;
}
const CartItemSchema = SchemaFactory.createForClass(CartItem);

@Schema({ collection: 'carts', timestamps: true })
export class Cart {
  @Prop({ required: true, unique: true }) userId!: string;
  @Prop({ type: [CartItemSchema], default: [] }) items!: CartItem[];
  @Prop({ type: String, default: null }) coupon!: string | null;
}
export type CartDocument = HydratedDocument<Cart>;
export const CartSchema = SchemaFactory.createForClass(Cart);

@Schema({ collection: 'wishlists' })
export class Wishlist {
  @Prop({ required: true, unique: true }) userId!: string;
  @Prop({ type: [String], default: [] }) productIds!: string[];
}
export type WishlistDocument = HydratedDocument<Wishlist>;
export const WishlistSchema = SchemaFactory.createForClass(Wishlist);

@Schema({ collection: 'reviews', timestamps: true })
export class Review {
  @Prop({ required: true, index: true }) productId!: string;
  @Prop({ required: true }) userId!: string;
  @Prop({ required: true, min: 1, max: 5 }) rating!: number;
  @Prop({ required: true, maxlength: 500 }) body!: string;
  @Prop({ default: '', maxlength: 100 }) title!: string;
  @Prop({ required: true, enum: ['visible', 'hidden'], default: 'visible' }) status!: string;
  createdAt!: Date;
}
export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);
ReviewSchema.index({ productId: 1, userId: 1 }, { unique: true });

/** A question or remark below a listing. Everybody who is logged in can write one. */
@Schema({ collection: 'listing_comments', timestamps: true })
export class ListingComment {
  @Prop({ required: true, index: true }) productId!: string;
  @Prop({ required: true, index: true }) userId!: string;
  @Prop({ required: true, maxlength: 500 }) body!: string;
  @Prop({ required: true, enum: ['visible', 'hidden'], default: 'visible' }) status!: string;
  createdAt!: Date;
}
export type ListingCommentDocument = HydratedDocument<ListingComment>;
export const ListingCommentSchema = SchemaFactory.createForClass(ListingComment);

/** One user reports one review or comment at most once. */
@Schema({ collection: 'reports', timestamps: true })
export class Report {
  @Prop({ required: true, enum: ['review', 'comment'] }) kind!: string;
  @Prop({ required: true, index: true }) targetId!: string;
  @Prop({ required: true }) reporterId!: string;
  @Prop({ required: true, maxlength: 300 }) reason!: string;
}
export type ReportDocument = HydratedDocument<Report>;
export const ReportSchema = SchemaFactory.createForClass(Report);
ReportSchema.index({ targetId: 1, reporterId: 1 }, { unique: true });

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'completed', 'cancelled', 'failed'] as const;
export const PAYMENT_STATES = ['paid', 'payment_pending', 'payment_failed', 'payment_cancelled', 'refunded'] as const;
export interface CustomerDetails { name: string; phone: string; address: string; notes: string }

export interface OrderLine { productId: string; name: string; unitPrice: number; quantity: number; lineTotal: number; type?: string }

@Schema({ collection: 'orders', timestamps: true })
export class Order {
  @Prop({ required: true, index: true }) userId!: string;
  @Prop({ required: true, unique: true }) receiptNumber!: string;
  @Prop({ type: [Object], required: true }) lines!: OrderLine[];
  @Prop({ required: true }) subtotal!: number;
  @Prop({ default: 0 }) discount!: number;
  @Prop({ type: String, default: null }) coupon!: string | null;
  @Prop({ required: true }) tax!: number;
  @Prop({ required: true }) total!: number;
  @Prop({ default: 0 }) deliveryFee!: number;
  @Prop({ default: 'USD' }) currency!: string;
  /** State of the payment. */
  @Prop({ required: true, enum: PAYMENT_STATES }) status!: string;
  /** State of the order itself. */
  @Prop({ required: true, enum: ORDER_STATUSES, default: 'confirmed', index: true }) orderStatus!: string;
  @Prop({ type: Object, default: null }) customer!: CustomerDetails | null;
  /** Chosen by the browser for one checkout, so sending it twice creates one order. */
  @Prop({ type: String }) idempotencyKey?: string;
  @Prop({ default: false }) demo!: boolean;
  @Prop({ required: true }) paymentMethod!: string;
  /** Safe to show, e.g. "card ending 4242". The card number and CVC are never stored. */
  @Prop({ required: true }) paymentLabel!: string;
  @Prop({ type: String, default: null }) failureReason!: string | null;
  @Prop({ type: String, default: null }) refundReason!: string | null;
  @Prop({ type: Date, default: null }) refundedAt!: Date | null;
  createdAt!: Date;
}
export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
OrderSchema.index({ createdAt: -1 });

/** One payment attempt of an order. It never holds a card number, a CVC or a secret. */
@Schema({ collection: 'payments', timestamps: true })
export class Payment {
  @Prop({ required: true, unique: true }) reference!: string;
  @Prop({ required: true, unique: true }) orderId!: string;
  @Prop({ required: true }) receiptNumber!: string;
  @Prop({ required: true, index: true }) userId!: string;
  @Prop({ required: true }) provider!: string;
  @Prop({ required: true }) method!: string;
  @Prop({ required: true }) label!: string;
  @Prop({ required: true }) amount!: number;
  @Prop({ default: 'USD' }) currency!: string;
  @Prop({ required: true, enum: ['succeeded', 'pending', 'failed', 'cancelled', 'refunded'], index: true }) status!: string;
  @Prop({ type: String, default: null }) reason!: string | null;
  /** Sample data, not made by a customer. */
  @Prop({ default: false }) demo!: boolean;
  createdAt!: Date;
}
export type PaymentDocument = HydratedDocument<Payment>;
export const PaymentSchema = SchemaFactory.createForClass(Payment);
