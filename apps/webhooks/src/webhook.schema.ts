import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SubscriptionDocument = HydratedDocument<Subscription>;
export type DeliveryDocument = HydratedDocument<Delivery>;
export type InboxDocument = HydratedDocument<Inbox>;

@Schema({ timestamps: true })
export class Subscription {
  @Prop({ required: true }) url!: string;
  @Prop({ required: true, type: [String] }) events!: string[];
  @Prop({ required: true }) secret!: string;
  @Prop({ required: true, default: true }) active!: boolean;
  @Prop({ required: true }) createdBy!: string;
}

@Schema({ timestamps: true })
export class Delivery {
  @Prop({ required: true }) subscriptionId!: string;
  @Prop({ required: true }) event!: string;
  @Prop({ required: true }) eventId!: string;
  @Prop({ required: true, min: 1, max: 3 }) attempt!: number;
  @Prop({ type: Number, default: null }) statusCode?: number | null;
  @Prop({ required: true }) ok!: boolean;
  @Prop({ type: String, default: null }) error?: string | null;
}

@Schema({ timestamps: false })
export class Inbox {
  @Prop({ required: true }) subscriptionId!: string;
  @Prop({ required: true }) event!: string;
  @Prop({ required: true, type: Object }) payload!: Record<string, unknown>;
  @Prop({ required: true }) signatureValid!: boolean;
  @Prop({ required: true, default: Date.now }) receivedAt!: Date;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);
export const DeliverySchema = SchemaFactory.createForClass(Delivery);
export const InboxSchema = SchemaFactory.createForClass(Inbox);
