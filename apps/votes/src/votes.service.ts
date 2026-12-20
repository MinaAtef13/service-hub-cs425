import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Observable, Subject } from 'rxjs';
import { Ballot, BallotDocument } from './ballot.schema';
import { CastVoteDto, PollResults } from './dto';
import { PollsClient } from './polls.client';

@Injectable()
export class VotesService {
  /** Every new tally is pushed here after a vote; SSE streams subscribe and filter by pollId. */
  private readonly results = new Subject<PollResults>();
  readonly results$: Observable<PollResults> = this.results.asObservable();

  constructor(
    @InjectModel(Ballot.name) private readonly ballots: Model<BallotDocument>,
    private readonly polls: PollsClient,
  ) {}

  /** Validates the poll and option with the polls service, then stores one ballot per voter. */
  async cast(dto: CastVoteDto, voterId: string, authorization?: string) {
    const poll = await this.polls.getPoll(dto.pollId, authorization);
    if (poll.status !== 'open') throw new BadRequestException('This poll is closed');
    if (!poll.options.some((o) => o.id === dto.optionId)) throw new BadRequestException(`Option ${dto.optionId} is not part of this poll`);

    if (await this.ballots.exists({ pollId: dto.pollId, voterId })) throw new ConflictException('You already voted in this poll');
    try {
      const ballot = await this.ballots.create({ pollId: dto.pollId, optionId: dto.optionId, voterId });
      const results = await this.tally(dto.pollId);
      this.results.next(results); // live push to every open SSE stream of this poll (same instance)
      return { ballot, results };
    } catch (error) {
      // Two requests at the same time: the unique index still guarantees one vote.
      if ((error as { code?: number }).code === 11000) throw new ConflictException('You already voted in this poll');
      throw error;
    }
  }

  /** Counts ballots per option for one poll. */
  async tally(pollId: string): Promise<PollResults> {
    const rows = await this.ballots.aggregate<{ _id: string; count: number }>([
      { $match: { pollId } },
      { $group: { _id: '$optionId', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    const totals = Object.fromEntries(rows.map((r) => [r._id, r.count]));
    return { pollId, totals, totalVotes: rows.reduce((sum, r) => sum + r.count, 0) };
  }

  /** The ballots cast by one user (for the SSR board). */
  mine(voterId: string) {
    return this.ballots.find({ voterId }).sort({ createdAt: -1 }).limit(200).lean().exec();
  }

  async stats() {
    const [totalBallots, polls, voters] = await Promise.all([
      this.ballots.estimatedDocumentCount().exec(),
      this.ballots.distinct('pollId').exec(),
      this.ballots.distinct('voterId').exec(),
    ]);
    return { totalBallots, pollsWithVotes: polls.length, distinctVoters: voters.length, generatedAt: new Date().toISOString() };
  }
}
