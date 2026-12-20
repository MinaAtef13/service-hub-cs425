import { IsMongoId, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

/** POST /votes body. */
export class CastVoteDto {
  @IsMongoId()
  pollId!: string;

  @IsString() @IsNotEmpty() @MaxLength(16) @Matches(/^o\d+$/, { message: 'optionId must look like "o1"' })
  optionId!: string;
}

/** Shape of a tally, returned by GET /votes/results/:pollId and pushed over SSE. */
export type PollResults = { pollId: string; totals: Record<string, number>; totalVotes: number };
