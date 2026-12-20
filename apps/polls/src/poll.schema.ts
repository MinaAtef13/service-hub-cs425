import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PollDocument = HydratedDocument<Poll>;

/** One answer a voter can pick. The id is short and stable, e.g. "o1". */
@Schema({ _id: false })
export class PollOption {
  @Prop({ required: true }) id!: string;
  @Prop({ required: true, trim: true, maxlength: 100 }) text!: string;
}
export const PollOptionSchema = SchemaFactory.createForClass(PollOption);

/** Collection "polls" in the polls database. */
@Schema({ timestamps: true, collection: 'polls' })
export class Poll {
  @Prop({ required: true, trim: true, maxlength: 200 }) question!: string;
  @Prop({ type: [PollOptionSchema], required: true }) options!: PollOption[];
  /** Email of the user who created the poll (the JWT "email" claim). */
  @Prop({ required: true, index: true }) createdBy!: string;
  @Prop({ type: String, default: null }) projectId!: string | null;
  @Prop({ type: String, enum: ['open', 'closed'], default: 'open', index: true }) status!: 'open' | 'closed';
  @Prop({ type: Date, default: null }) closedAt!: Date | null;
}

export const PollSchema = SchemaFactory.createForClass(Poll);
