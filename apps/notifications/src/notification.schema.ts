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
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
