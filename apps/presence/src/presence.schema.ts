import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PresenceDocument = HydratedDocument<Presence>;

/** One row per user: when we last heard a heartbeat from them, and from which browser. */
@Schema({ collection: 'presences' })
export class Presence {
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email!: string;
  @Prop({ required: true, index: true }) lastSeen!: Date;
  @Prop({ type: String, default: '' }) userAgent!: string;
}

export const PresenceSchema = SchemaFactory.createForClass(Presence);
