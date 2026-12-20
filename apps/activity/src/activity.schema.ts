import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ActivityRecord = HydratedDocument<ActivityEvent>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'events', versionKey: false })
export class ActivityEvent {
  @Prop({ required: true, trim: true }) type!: string;
  @Prop({ required: true, type: String }) actorId!: string;
  @Prop({ required: true, trim: true }) summary!: string;
  @Prop({ type: String, default: null }) link!: string | null;
  @Prop({ type: String, unique: true, sparse: true }) externalId?: string;
}

export const ActivitySchema = SchemaFactory.createForClass(ActivityEvent);
ActivitySchema.index({ createdAt: -1 });
