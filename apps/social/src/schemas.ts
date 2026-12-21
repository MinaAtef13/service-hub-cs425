import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class PostComment {
  _id!: Types.ObjectId;
  @Prop({ required: true }) authorId!: string;
  @Prop({ required: true, maxlength: 500 }) body!: string;
  createdAt!: Date;
}
const PostCommentSchema = SchemaFactory.createForClass(PostComment);

@Schema({ collection: 'posts', timestamps: true })
export class Post {
  @Prop({ required: true }) authorId!: string;
  @Prop({ required: true, maxlength: 2000 }) body!: string;
  /** Optional picture as a data URL, checked by checkImage(). */
  @Prop({ type: String, default: null }) image!: string | null;
  @Prop({ type: [String], default: [] }) likes!: string[];
  @Prop({ type: [PostCommentSchema], default: [] }) comments!: PostComment[];
}
export type PostDocument = HydratedDocument<Post>;
export const PostSchema = SchemaFactory.createForClass(Post);
PostSchema.index({ createdAt: -1 });

/** One document per pair of people; `pair` keeps A->B and B->A from existing together. */
@Schema({ collection: 'friendships', timestamps: true })
export class Friendship {
  @Prop({ required: true, unique: true }) pair!: string;
  @Prop({ required: true, index: true }) from!: string;
  @Prop({ required: true, index: true }) to!: string;
  @Prop({ required: true, enum: ['pending', 'accepted'], default: 'pending' }) status!: string;
}
export type FriendshipDocument = HydratedDocument<Friendship>;
export const FriendshipSchema = SchemaFactory.createForClass(Friendship);
