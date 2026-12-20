import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type MessageDocument = HydratedDocument<Message>;

/** One chat message. senderId is the email from the sender's token. */
@Schema({ collection: 'messages', timestamps: { createdAt: true, updatedAt: false } })
export class Message {
  // Schema.Types.ObjectId (the schema type), not Types.ObjectId (the value class), so it is stored as a real ObjectId.
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true, ref: 'Channel' }) channelId!: Types.ObjectId;
  @Prop({ required: true }) senderId!: string;
  @Prop({ required: true, trim: true, maxlength: 1000 }) body!: string;
  createdAt!: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);
// History and long-poll queries are always "messages of one channel, ordered by time".
MessageSchema.index({ channelId: 1, createdAt: 1 });
// Spam limit: "how many messages did this user send in the last few seconds".
MessageSchema.index({ senderId: 1, createdAt: -1 });
