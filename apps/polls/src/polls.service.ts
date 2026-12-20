import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreatePollDto, ListPollsQuery } from './dto';
import { Poll, PollDocument } from './poll.schema';

@Injectable()
export class PollsService {
  constructor(@InjectModel(Poll.name) private readonly polls: Model<PollDocument>) {}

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

  /** Marks the poll closed. Only its creator may close it, and only once. */
  async close(id: string, userEmail: string) {
    const poll = await this.get(id);
    if (poll.createdBy !== userEmail) throw new ForbiddenException('Only the creator of the poll can close it');
    if (poll.status === 'closed') throw new ConflictException('Poll is already closed');
    poll.status = 'closed';
    poll.closedAt = new Date();
    return poll.save();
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
