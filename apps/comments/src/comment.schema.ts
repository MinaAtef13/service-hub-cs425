import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CommentDocument = HydratedDocument<Comment>;

@Schema({ timestamps: true, collection: 'comments' })
export class Comment {
  @Prop({ required: true }) projectId!: string;
  @Prop({ required: true }) projectName!: string;
  @Prop({ required: true }) authorId!: string;
  @Prop({ required: true, maxlength: 1000 }) body!: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export const CommentSchema = SchemaFactory.createForClass(Comment);
