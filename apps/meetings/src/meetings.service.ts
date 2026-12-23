import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateMeetingDto, ListMeetingsQuery } from './dto';
import { IntegrationsClient } from './integrations.client';
import { Meeting, MeetingDocument } from './meeting.schema';

type AuthenticatedUser = {
  id: string;
  email: string;
  role: string;
};

@Injectable()
export class MeetingsService {
  constructor(
    @InjectModel(Meeting.name)
    private readonly meetings: Model<MeetingDocument>,
    private readonly integrations: IntegrationsClient,
  ) {}

  list(userEmail: string, query: ListMeetingsQuery) {
    const filter: Record<string, unknown> = {
      $or: [{ organizerId: userEmail }, { attendees: userEmail }],
    };
    if (query.from || query.to) {
      const range: Record<string, Date> = {};
      if (query.from) range.$gte = new Date(query.from);
      if (query.to) range.$lte = new Date(query.to);
      filter.startsAt = range;
    }
    return this.meetings.find(filter).sort({ startsAt: 1 }).exec();
  }

  async get(id: string) {
    const meeting = await this.meetings.findById(id).exec();
    if (!meeting) throw new NotFoundException('Meeting not found');
    return meeting;
  }

  async create(
    dto: CreateMeetingDto,
    user: AuthenticatedUser,
    authorization?: string,
  ) {
    // One minute of tolerance: the form has no seconds, so "now" is already a little in the past.
    if (Date.parse(dto.startsAt) < Date.now() - 60_000) {
      throw new BadRequestException('The meeting must start in the future');
    }
    const meeting = await this.meetings.create({
      ...dto,
      startsAt: new Date(dto.startsAt),
      organizerId: user.email,
      status: 'scheduled',
    });
    const payload = meeting.toObject();
    await this.integrations.dispatchMeetingEvent(
      'meeting.scheduled',
      payload,
      authorization,
    );
    await this.integrations.notifyAttendees(
      dto.attendees,
      dto.title,
      meeting.startsAt,
      'scheduled',
      authorization,
    );
    return meeting;
  }

  async cancel(id: string, userEmail: string, authorization?: string) {
    const { organizerId } = await this.get(id);
    if (organizerId !== userEmail) throw new ForbiddenException('Only the organizer can cancel this meeting');
    const meeting = await this.meetings.findByIdAndUpdate(
      id,
      { status: 'cancelled' },
      { new: true },
    ).exec();
    if (!meeting) throw new NotFoundException('Meeting not found');

    const payload = meeting.toObject();
    await this.integrations.dispatchMeetingEvent(
      'meeting.cancelled',
      payload,
      authorization,
    );
    await this.integrations.notifyAttendees(
      meeting.attendees,
      meeting.title,
      meeting.startsAt,
      'cancelled',
      authorization,
    );
    return meeting;
  }

  async stats() {
    const [upcoming, cancelled] = await Promise.all([
      this.meetings.countDocuments({
        status: 'scheduled',
        startsAt: { $gte: new Date() },
      }),
      this.meetings.countDocuments({ status: 'cancelled' }),
    ]);
    return { upcoming, cancelled, generatedAt: new Date().toISOString() };
  }
}
