import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationDocument = HydratedDocument<Notification>;

@Schema({ timestamps: true })
export class Notification {
  @Prop({ required: true, index: true }) recipientId!: string;
  @Prop({ required: true }) message!: string;
  @Prop({ default: 'system' }) source!: string;
  @Prop({ type: String, default: null }) link?: string | null;
  @Prop({ default: false }) read!: boolean;
  /** Only for broadcasts (recipientId "*"): the users who read it. */
  @Prop({ type: [String], default: undefined }) readBy?: string[];
  /** Sample data uses it to be inserted only once. */
  @Prop({ type: String }) seedKey?: string;
}

/** Recipient of a notification for every user. */
export const EVERYONE = '*';

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ recipientId: 1, createdAt: -1 });
