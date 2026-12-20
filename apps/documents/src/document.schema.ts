import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type DocumentRecord = HydratedDocument<DocumentEntity>;

@Schema({ timestamps: true, collection: 'documents', versionKey: false })
export class DocumentEntity {
  @Prop({ required: true, trim: true, maxlength: 150 }) title!: string;
  @Prop({ required: true, type: String }) content!: string;
  @Prop({ type: String, default: null }) projectId!: string | null;
  @Prop({ type: String, default: null }) projectName!: string | null;
  @Prop({ required: true, type: String }) authorId!: string;
  @Prop({ default: 1, min: 1 }) version!: number;
}

export const DocumentSchema = SchemaFactory.createForClass(DocumentEntity);
