import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type ChannelDocument = HydratedDocument<Channel>;

/** One muted user in a channel; the mute ends by itself when `until` has passed. */
export interface Mute {
  email: string;
  until: Date;
}
const MuteSchema = new MongooseSchema<Mute>({ email: { type: String, required: true }, until: { type: Date, required: true } }, { _id: false });

/** A chat channel: either linked to one project (projectId) or free-standing (projectId null). */
@Schema({ collection: 'channels', timestamps: { createdAt: true, updatedAt: false } })
export class Channel {
  @Prop({ required: true, trim: true, maxlength: 80 }) name!: string;
  @Prop({ type: String, default: null }) projectId!: string | null;
  @Prop({ required: true }) createdBy!: string;
  /** Set by a chat admin: these users can read but not send here until their mute ends. */
  @Prop({ type: [MuteSchema], default: [] }) muted!: Mute[];
  /** Set by a chat admin: lower-cased emails that can no longer see, read or send in this channel. */
  @Prop({ type: [String], default: [] }) kicked!: string[];
  createdAt!: Date;
}

export const ChannelSchema = SchemaFactory.createForClass(Channel);
// One channel per project: unique only among channels that actually have a projectId.
ChannelSchema.index({ projectId: 1 }, { unique: true, partialFilterExpression: { projectId: { $type: 'string' } } });
