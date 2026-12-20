import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type BallotDocument = HydratedDocument<Ballot>;

/** Collection "ballots" in the votes database: one document per vote. */
@Schema({ collection: 'ballots', timestamps: { createdAt: true, updatedAt: false } })
export class Ballot {
  @Prop({ required: true, index: true }) pollId!: string;
  @Prop({ required: true }) optionId!: string;
  /** Email of the voter (the JWT "email" claim). */
  @Prop({ required: true }) voterId!: string;
  createdAt?: Date;
}

export const BallotSchema = SchemaFactory.createForClass(Ballot);
/** One vote per person per poll: a second insert fails with a duplicate-key error (-> 409). */
BallotSchema.index({ pollId: 1, voterId: 1 }, { unique: true });
