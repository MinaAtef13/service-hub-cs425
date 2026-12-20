import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TimelogDocument = HydratedDocument<Timelog>;

@Schema({ timestamps: true })
export class Timelog {
  @Prop({ required: true }) userId!: string;
  @Prop({ required: true }) taskId!: string;
  @Prop({ required: true }) taskTitle!: string;
  @Prop({ type: String, default: null }) note?: string | null;
  @Prop({ required: true, type: Date }) startedAt!: Date;
  @Prop({ type: Date, default: null }) endedAt?: Date | null;
  @Prop({ type: Number, default: null }) durationSeconds?: number | null;
}

export const TimelogSchema = SchemaFactory.createForClass(Timelog);
TimelogSchema.index({ userId: 1, endedAt: 1 });
