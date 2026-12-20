import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MeetingDocument = HydratedDocument<Meeting>;

@Schema({ timestamps: true })
export class Meeting {
  @Prop({ required: true, trim: true }) title!: string;
  @Prop({ required: true, type: Date }) startsAt!: Date;
  @Prop({ required: true, min: 5, max: 480 }) durationMinutes!: number;
  @Prop({ required: true, type: [String] }) attendees!: string[];
  @Prop({ required: true }) organizerId!: string;
  @Prop({ type: String, default: null }) projectId?: string | null;
  @Prop({ required: true, enum: ['scheduled', 'cancelled'], default: 'scheduled' }) status!: string;
}

export const MeetingSchema = SchemaFactory.createForClass(Meeting);
