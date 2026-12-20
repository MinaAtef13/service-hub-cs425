import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChannelDocument = HydratedDocument<Channel>;

/** A chat channel: either linked to one project (projectId) or free-standing (projectId null). */
@Schema({ collection: 'channels', timestamps: { createdAt: true, updatedAt: false } })
export class Channel {
  @Prop({ required: true, trim: true, maxlength: 80 }) name!: string;
  @Prop({ type: String, default: null }) projectId!: string | null;
  @Prop({ required: true }) createdBy!: string;
  createdAt!: Date;
}

export const ChannelSchema = SchemaFactory.createForClass(Channel);
// One channel per project: unique only among channels that actually have a projectId.
ChannelSchema.index({ projectId: 1 }, { unique: true, partialFilterExpression: { projectId: { $type: 'string' } } });
