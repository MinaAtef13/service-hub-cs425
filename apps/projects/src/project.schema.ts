import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProjectDocument = HydratedDocument<Project>;

@Schema({ timestamps: true, collection: 'projects' })
export class Project {
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ default: '' }) description!: string;
  @Prop({ required: true }) ownerId!: string;
  @Prop({ type: [String], default: [] }) members!: string[];
  @Prop({ enum: ['active', 'archived'], default: 'active' }) status!: 'active' | 'archived';
  createdAt?: Date;
  updatedAt?: Date;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
