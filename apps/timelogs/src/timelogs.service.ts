import { BadRequestException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { Timelog, TimelogDocument } from './timelog.schema';

@Injectable()
export class TimelogsService {
  constructor(@InjectModel(Timelog.name) private readonly entries: Model<TimelogDocument>) {}

  async start(userId: string, taskId: string, note?: string, authorization?: string) {
    const running = await this.entries.findOne({ userId, endedAt: null }).exec();
    if (running) throw new ConflictException('This user already has a running timer');

    const tasksUrl = process.env.TASKS_URL || 'http://localhost:3002';
    let task: { title?: string };
    try {
      const response = await fetch(`${tasksUrl}/tasks/${taskId}`, {
        headers: {
          ...(authorization ? { Authorization: authorization } : {}),
          'X-Caller-Service': 'timelogs',
        },
        signal: AbortSignal.timeout(3000),
      });
      if (response.status === 404 || response.status === 400) throw new BadRequestException('Task does not exist');
      if (!response.ok) throw new ServiceUnavailableException('Tasks Service unavailable');
      task = await response.json();
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Tasks Service unavailable');
    }
    return this.entries.create({ userId, taskId, taskTitle: task.title || 'Untitled task', note: note || null, startedAt: new Date(), endedAt: null, durationSeconds: null });
  }

  async stop(userId: string) {
    const running = await this.entries.findOne({ userId, endedAt: null }).exec();
    if (!running) throw new BadRequestException('No running timer');
    const endedAt = new Date();
    running.endedAt = endedAt;
    running.durationSeconds = Math.max(0, Math.floor((endedAt.getTime() - running.startedAt.getTime()) / 1000));
    await running.save();
    return running;
  }

  list(filter: { userId?: string; from?: string; to?: string }) {
    const query: FilterQuery<TimelogDocument> = {};
    if (filter.userId) query.userId = filter.userId;
    if (filter.from || filter.to) {
      query.startedAt = {};
      if (filter.from) query.startedAt.$gte = new Date(filter.from);
      if (filter.to) query.startedAt.$lte = new Date(filter.to);
    }
    return this.entries.find(query).sort({ startedAt: -1 }).exec();
  }

  async active() {
    const entries = await this.entries.find({ endedAt: null }).sort({ startedAt: -1 }).exec();
    const now = Date.now();
    return entries.map((entry) => ({
      userId: entry.userId,
      taskId: entry.taskId,
      taskTitle: entry.taskTitle,
      startedAt: entry.startedAt,
      elapsedSeconds: Math.max(0, Math.floor((now - entry.startedAt.getTime()) / 1000)),
    }));
  }

  async stats() {
    const [entries, activeTimers] = await Promise.all([
      this.entries.countDocuments(),
      this.entries.countDocuments({ endedAt: null }),
    ]);
    const sums = await this.entries.aggregate<{ totalSeconds: number }>([
      { $match: { durationSeconds: { $ne: null } } },
      { $group: { _id: null, totalSeconds: { $sum: '$durationSeconds' } } },
    ]);
    return { totalHours: Number(((sums[0]?.totalSeconds || 0) / 3600).toFixed(2)), entries, activeTimers, generatedAt: new Date().toISOString() };
  }
}
