import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreatePollDto, ListPollsQuery } from './dto';
import { NotificationsClient } from './notifications.client';
import { Poll, PollDocument } from './poll.schema';
import { PollResults, VotesClient } from './votes.client';

@Injectable()
export class PollsService {
  constructor(
    @InjectModel(Poll.name) private readonly polls: Model<PollDocument>,
    private readonly votes: VotesClient,
    private readonly notifications: NotificationsClient,
  ) {}

  list(query: ListPollsQuery, userEmail: string) {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.projectId) filter.projectId = query.projectId;
    if (query.mine === 'true') filter.createdBy = userEmail;
    return this.polls.find(filter).sort({ createdAt: -1 }).limit(200).exec();
  }

  async get(id: string) {
    const poll = await this.polls.findById(id).exec();
    if (!poll) throw new NotFoundException(`Poll ${id} not found`);
    return poll;
  }

  create(dto: CreatePollDto, createdBy: string) {
    return this.polls.create({
      question: dto.question,
      options: dto.options.map((text, index) => ({ id: `o${index + 1}`, text })),
      projectId: dto.projectId ?? null,
      createdBy,
      status: 'open',
      closedAt: null,
    });
  }

  /**
   * Closes the poll (only its creator, only once), then:
   *   1. gets the final tally from the votes service
   *   2. picks the winner
   *   3. notifies the creator through the Notifications Service (MinaAtef13)
   * Steps 1 and 3 are best effort: if a service is down the poll is still closed.
   */
  async close(id: string, userEmail: string, authorization?: string) {
    const poll = await this.get(id);
    if (poll.createdBy !== userEmail) throw new ForbiddenException('Only the creator of the poll can close it');
    if (poll.status === 'closed') throw new ConflictException('Poll is already closed');
    poll.status = 'closed';
    poll.closedAt = new Date();
    await poll.save();

    const results = await this.votes.results(id, authorization);
    const winner = this.pickWinner(poll, results);
    const message = `Poll '${poll.question}' closed. Winner: ${winner.text} (${winner.votes} votes)`;
    const notified = await this.notifications.send(
      { recipientId: poll.createdBy, message: message.slice(0, 300), source: 'polls', link: `/polls/live?pollId=${id}` },
      authorization,
    );
    return { poll, results, winner, notified };
  }

  /** Option with the most votes. A tie lists every tied option; no votes gives "no votes". */
  private pickWinner(poll: Poll, results: PollResults | null) {
    if (!results) return { optionIds: [] as string[], text: 'unknown (votes service unavailable)', votes: 0 };
    const best = Math.max(0, ...poll.options.map((o) => results.totals[o.id] ?? 0));
    if (best === 0) return { optionIds: [] as string[], text: 'no votes', votes: 0 };
    const top = poll.options.filter((o) => (results.totals[o.id] ?? 0) === best);
    const text = top.map((o) => o.text).join(' / ') + (top.length > 1 ? ' (tie)' : '');
    return { optionIds: top.map((o) => o.id), text, votes: best };
  }

  /** Open polls with only the fields the public SSG/ISR pages need. */
  openPublic() {
    return this.polls.find({ status: 'open' }, { question: 1, options: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(50).lean().exec();
  }

  async stats() {
    const [open, closed] = await Promise.all([
      this.polls.countDocuments({ status: 'open' }).exec(),
      this.polls.countDocuments({ status: 'closed' }).exec(),
    ]);
    return { total: open + closed, open, closed, generatedAt: new Date().toISOString() };
  }
}
