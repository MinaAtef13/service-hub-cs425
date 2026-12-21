import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** All money is in whole cents. */
@Schema({ collection: 'products' })
export class Product {
  @Prop({ required: true, unique: true }) sku!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true }) category!: string;
  @Prop({ required: true }) description!: string;
  @Prop({ required: true, min: 0 }) price!: number;
  @Prop({ required: true, min: 0 }) stock!: number;
}
export type ProductDocument = HydratedDocument<Product>;
export const ProductSchema = SchemaFactory.createForClass(Product);

@Schema({ _id: false })
export class CartItem {
  @Prop({ required: true }) productId!: string;
  @Prop({ required: true, min: 1 }) quantity!: number;
}
const CartItemSchema = SchemaFactory.createForClass(CartItem);

@Schema({ collection: 'carts', timestamps: true })
export class Cart {
  @Prop({ required: true, unique: true }) userId!: string;
  @Prop({ type: [CartItemSchema], default: [] }) items!: CartItem[];
}
export type CartDocument = HydratedDocument<Cart>;
export const CartSchema = SchemaFactory.createForClass(Cart);

export interface OrderLine { productId: string; name: string; unitPrice: number; quantity: number; lineTotal: number }

@Schema({ collection: 'orders', timestamps: true })
export class Order {
  @Prop({ required: true, index: true }) userId!: string;
  @Prop({ required: true, unique: true }) receiptNumber!: string;
  @Prop({ type: [Object], required: true }) lines!: OrderLine[];
  @Prop({ required: true }) subtotal!: number;
  @Prop({ required: true }) tax!: number;
  @Prop({ required: true }) total!: number;
  @Prop({ required: true, enum: ['paid', 'payment_failed', 'refunded'] }) status!: string;
  @Prop({ required: true }) paymentMethod!: string;
  /** Safe to show, e.g. "card ending 4242". The card number and CVC are never stored. */
  @Prop({ required: true }) paymentLabel!: string;
  @Prop({ type: String, default: null }) failureReason!: string | null;
  @Prop({ type: String, default: null }) refundReason!: string | null;
  @Prop({ type: Date, default: null }) refundedAt!: Date | null;
}
export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
