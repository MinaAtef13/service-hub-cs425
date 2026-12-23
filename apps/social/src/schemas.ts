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
  /** Users who reported the post, each with a reason. */
  @Prop({ type: [Object], default: [], select: false }) reports!: { by: string; reason: string }[];
  @Prop({ default: false }) hidden!: boolean;
  @Prop({ type: String }) seedKey?: string;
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

export const CONTENT_KINDS = ['announcement', 'article', 'promotion'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];
export interface ContentChange { at: Date; by: string; action: string }

/** An announcement, a guide or a promotion, written by a content manager. */
@Schema({ collection: 'content', timestamps: true })
export class Content {
  @Prop({ required: true, unique: true }) slug!: string;
  @Prop({ type: String, required: true, enum: CONTENT_KINDS }) kind!: ContentKind;
  @Prop({ required: true, maxlength: 150 }) title!: string;
  @Prop({ required: true, maxlength: 300 }) summary!: string;
  @Prop({ required: true, maxlength: 10_000 }) body!: string;
  @Prop({ default: '', maxlength: 50 }) category!: string;
  /** Picture as a data URL, checked by checkImage(). It is sent by its own endpoint, never inside lists. */
  @Prop({ default: '' }) image!: string;
  @Prop({ default: false }) featured!: boolean;
  /** Only published content is public. */
  @Prop({ required: true, enum: ['draft', 'published'], default: 'draft' }) status!: string;
  @Prop({ type: Date, default: null }) publishedAt!: Date | null;
  @Prop({ required: true }) authorId!: string;
  /** Who changed what, newest last. */
  @Prop({ type: [Object], default: [] }) history!: ContentChange[];
  createdAt!: Date;
  updatedAt!: Date;
}
export type ContentDocument = HydratedDocument<Content>;
export const ContentSchema = SchemaFactory.createForClass(Content);
ContentSchema.index({ status: 1, kind: 1, publishedAt: -1 });
