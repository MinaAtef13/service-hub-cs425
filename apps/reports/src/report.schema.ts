import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ReportDocument = HydratedDocument<Report>;

@Schema({ timestamps: false })
export class Report {
  @Prop({ required: true, type: Date }) from!: Date;
  @Prop({ required: true, type: Date }) to!: Date;
  @Prop({ required: true }) generatedBy!: string;
  @Prop({ required: true, type: Number }) totalHours!: number;
  @Prop({ type: [Object], default: [] }) byUser!: { userId: string; hours: number }[];
  @Prop({ type: [Object], default: [] }) byTask!: { taskId: string; taskTitle: string; hours: number }[];
  @Prop({ required: true, type: Date, default: Date.now }) createdAt!: Date;
}

export const ReportSchema = SchemaFactory.createForClass(Report);
